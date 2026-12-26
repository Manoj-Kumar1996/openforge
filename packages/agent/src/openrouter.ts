import type { LlmClient, LlmRequest } from './llm';

export const DEFAULT_OPENROUTER_MODEL = 'nvidia/nemotron-3.5-lightning:free';
export const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const DEFAULT_OPENROUTER_MAX_TOKENS = 32768;

/** Tried in order when the primary model's provider fails (free models are single-provider and flaky). */
export const OPENROUTER_FALLBACK_MODELS: readonly string[] = [
  'z-ai/glm-5.3:free',
  'google/gemma-4-31b-it:free',
  'prime-intellect/intellect-4:free',
];

export interface OpenRouterOptions {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  maxTokens?: number;
  /** OpenAI's newer models require `max_completion_tokens` instead of `max_tokens`. */
  maxTokensParam?: 'max_tokens' | 'max_completion_tokens';
}

interface StreamChunk {
  error?: string | { message?: string };
  choices?: Array<{ delta?: { content?: unknown } }>;
}

function isRetryableStatus(status: number): boolean {
  return status === 404 || status === 429 || (status >= 500 && status <= 599);
}

export class OpenRouterLlm implements LlmClient {
  private apiKey: string;
  private model: string;
  private baseUrl: string;
  private maxTokens: number;
  private maxTokensParam: 'max_tokens' | 'max_completion_tokens';

  constructor(options: OpenRouterOptions = {}) {
    const apiKey = options.apiKey ?? process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set');
    this.apiKey = apiKey;
    this.model = options.model ?? process.env.OPENROUTER_MODEL ?? DEFAULT_OPENROUTER_MODEL;
    this.baseUrl = (
      options.baseUrl ??
      process.env.OPENROUTER_BASE_URL ??
      DEFAULT_OPENROUTER_BASE_URL
    ).replace(/\/+$/, '');
    this.maxTokens =
      options.maxTokens ??
      (process.env.OPENROUTER_MAX_TOKENS
        ? Number(process.env.OPENROUTER_MAX_TOKENS)
        : DEFAULT_OPENROUTER_MAX_TOKENS);
    this.maxTokensParam =
      options.maxTokensParam ??
      (/api\.openai\.com/.test(this.baseUrl) ? 'max_completion_tokens' : 'max_tokens');
  }

  get modelName(): string {
    return this.model;
  }

  private get canFallback(): boolean {
    return /openrouter\.ai/.test(this.baseUrl);
  }

  private candidateModels(): string[] {
    if (!this.canFallback) return [this.model];
    return [
      this.model,
      ...OPENROUTER_FALLBACK_MODELS.filter((model) => model !== this.model),
    ];
  }

  async *stream(request: LlmRequest): AsyncIterable<string> {
    let lastError: Error | undefined;
    for (const model of this.candidateModels()) {
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'X-Title': 'OpenForge',
          },
          body: JSON.stringify({
            model,
            [this.maxTokensParam]: this.maxTokens,
            stream: true,
            messages: [{ role: 'system', content: request.system }, ...request.messages],
          }),
          signal: request.signal,
        });
      } catch (cause) {
        if (request.signal?.aborted) throw cause;
        lastError = cause instanceof Error ? cause : new Error(String(cause));
        continue;
      }

      if (response.ok && response.body) {
        yield* this.parse(response);
        return;
      }

      const detail = await response.text().catch(() => '');
      const error = new Error(
        `OpenRouter request failed (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ''}`,
      );
      if (!isRetryableStatus(response.status)) throw error;
      lastError = error;
    }
    throw lastError ?? new Error('OpenRouter request failed');
  }

  private async *parse(response: Response): AsyncIterable<string> {
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        for (const line of part.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') return;
          let chunk: StreamChunk;
          try {
            chunk = JSON.parse(data) as StreamChunk;
          } catch {
            continue;
          }
          if (chunk.error) {
            throw new Error(
              typeof chunk.error === 'string'
                ? chunk.error
                : (chunk.error.message ?? 'OpenRouter stream error'),
            );
          }
          const content = chunk.choices?.[0]?.delta?.content;
          if (typeof content === 'string' && content.length > 0) {
            yield content;
          }
        }
      }
    }
  }
}
