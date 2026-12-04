import {
  AnthropicLlm,
  BROKEN_SCRIPT,
  FIX_SCRIPT,
  OpenRouterLlm,
  StubLlm,
  runAgent,
  type AgentEvent,
  type LlmMessage,
} from '@openforge/agent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RequestBody {
  message?: unknown;
  history?: unknown;
  files?: unknown;
}

function parseHistory(raw: unknown): LlmMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is LlmMessage => {
      if (!item || typeof item !== 'object') return false;
      const { role, content } = item as { role?: unknown; content?: unknown };
      return (role === 'user' || role === 'assistant') && typeof content === 'string';
    })
    .slice(-20);
}

function parseFiles(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const files: Record<string, string> = {};
  for (const [path, content] of Object.entries(raw as Record<string, unknown>)) {
    if (path && typeof content === 'string') files[path] = content;
  }
  return files;
}

function buildPrompt(message: string, files: Record<string, string>): string {
  const entries = Object.entries(files);
  if (entries.length === 0) return message;
  const dump = entries
    .map(([path, content]) => `--- ${path} ---\n${content.slice(0, 80000)}`)
    .join('\n\n');
  return `${message}\n\n# Current project files\n${dump}`;
}

function jsonResponse(data: unknown, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function POST(request: Request): Promise<Response> {
  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return jsonResponse({ error: 'message is required' }, 400);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const apinexKey = process.env.APINEX_API_KEY;
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const llm = apiKey
    ? new AnthropicLlm({ apiKey })
    : openaiKey
      ? new OpenRouterLlm({
          apiKey: openaiKey,
          baseUrl: process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
          model: process.env.OPENAI_MODEL ?? 'gpt-5.4-mini',
        })
      : apinexKey
        ? new OpenRouterLlm({
            apiKey: apinexKey,
            baseUrl: process.env.APINEX_BASE_URL ?? 'https://api.apinex.bond/v1',
            model: process.env.APINEX_MODEL ?? 'free/gpt-6-luna',
          })
        : openRouterKey
          ? new OpenRouterLlm({ apiKey: openRouterKey })
          : new StubLlm(
              process.env.OPENFORGE_DEMO === 'broken'
                ? { script: BROKEN_SCRIPT, fixScript: FIX_SCRIPT }
                : {},
            );
  const provider = apiKey
    ? 'anthropic'
    : openaiKey
      ? 'openai'
      : apinexKey
        ? 'apinex'
        : openRouterKey
          ? 'openrouter'
          : 'stub';
  const history = parseHistory(body.history);
  const prompt = buildPrompt(message, parseFiles(body.files));
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: AgentEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      };

      try {
        await runAgent({
          llm,
          prompt,
          history,
          onEvent: send,
          signal: request.signal,
        });
      } catch (error) {
        send({
          type: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }

      if (!closed) {
        try {
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch {
          closed = true;
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-OpenForge-LLM': provider,
    },
  });
}
