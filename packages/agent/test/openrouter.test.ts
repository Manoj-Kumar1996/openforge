import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OpenRouterLlm,
  DEFAULT_OPENROUTER_MODEL,
  OPENROUTER_FALLBACK_MODELS,
} from '../src/openrouter';
import { StreamTruncatedError, type LlmRequest } from '../src/llm';

const REQUEST: LlmRequest = {
  system: 'You are a helpful assistant.',
  messages: [
    { role: 'user', content: 'Build a Pomodoro timer' },
    { role: 'assistant', content: 'Starting…' },
    { role: 'user', content: 'Continue' },
  ],
};

function sseResponse(events: string[]): Response {
  const body = events.map((e) => `data: ${e}\n\n`).join('');
  return new Response(body, { status: 200 });
}

async function collect(llm: OpenRouterLlm, request: LlmRequest = REQUEST): Promise<string> {
  let out = '';
  for await (const chunk of llm.stream(request)) out += chunk;
  return out;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OpenRouterLlm', () => {
  it('throws when no API key is configured', () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    expect(() => new OpenRouterLlm({})).toThrow('OPENROUTER_API_KEY is not set');
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });

  it('sends an OpenAI-style chat completion request with system message first', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }),
        '[DONE]',
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    const llm = new OpenRouterLlm({ apiKey: 'sk-test', model: 'test/model:free' });
    const out = await collect(llm);

    expect(out).toBe('hi');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(String(init.body)) as {
      model: string;
      stream: boolean;
      max_tokens: number;
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.model).toBe('test/model:free');
    expect(body.stream).toBe(true);
    expect(body.max_tokens).toBeGreaterThan(0);
    expect(body.messages).toEqual([
      { role: 'system', content: 'You are a helpful assistant.' },
      ...REQUEST.messages,
    ]);
  });

  it('extracts content deltas across chunk boundaries and ignores non-content fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        JSON.stringify({ choices: [{ delta: { content: '<mes' } }] }),
        JSON.stringify({ choices: [{ delta: { reasoning: 'thinking…' } }] }),
        JSON.stringify({ choices: [{ delta: { content: 'sage>ok</message>' } }] }),
        JSON.stringify({ choices: [{ delta: {} }] }),
        '[DONE]',
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    expect(await collect(llm)).toBe('<message>ok</message>');
  });

  it('throws with status detail on HTTP errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('model unavailable', { status: 503 })),
    );
    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    await expect(collect(llm)).rejects.toThrow('OpenRouter request failed (503)');
  });

  it('falls back to the next free model when the provider returns 404', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('{"error":{"code":404}}', { status: 404 }),
      )
      .mockResolvedValueOnce(
        sseResponse([
          JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }),
          '[DONE]',
        ]),
      );
    vi.stubGlobal('fetch', fetchMock);

    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    expect(await collect(llm)).toBe('hi');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, first] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [, second] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(first.body)).model).toBe(DEFAULT_OPENROUTER_MODEL);
    expect(JSON.parse(String(second.body)).model).toBe(OPENROUTER_FALLBACK_MODELS[0]);
  });

  it('does not fall back on non-retryable errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('invalid key', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    await expect(collect(llm)).rejects.toThrow('OpenRouter request failed (401)');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not fall back for non-OpenRouter base URLs', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('not found', { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    const llm = new OpenRouterLlm({
      apiKey: 'sk-test',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-5.4-mini',
    });
    await expect(collect(llm)).rejects.toThrow('OpenRouter request failed (404)');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws with the provider message on permanent stream errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([JSON.stringify({ error: { message: 'invalid api key' } })]),
      ),
    );
    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    await expect(collect(llm)).rejects.toThrow('invalid api key');
  });

  it('treats transient mid-stream provider errors as truncation so the agent can resume', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([JSON.stringify({ error: { message: 'Internal server error' } })]),
      ),
    );
    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    const error = await collect(llm).then(
      () => null,
      (err: unknown) => err,
    );
    expect(error).toBeInstanceOf(StreamTruncatedError);
    expect((error as Error).message).toContain('Internal server error');
  });

  it('lowers max_tokens and retries when the provider rejects the budget', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('max_tokens is too large for this model', { status: 400 }),
      )
      .mockResolvedValueOnce(
        sseResponse([
          JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }),
          '[DONE]',
        ]),
      );
    vi.stubGlobal('fetch', fetchMock);

    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    expect(await collect(llm)).toBe('hi');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, first] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [, second] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(first.body)).max_tokens).toBeGreaterThan(
      JSON.parse(String(second.body)).max_tokens,
    );
  });

  it('uses the free Nemotron model by default', () => {
    const prev = process.env.OPENROUTER_MODEL;
    delete process.env.OPENROUTER_MODEL;
    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    expect(llm.modelName).toBe(DEFAULT_OPENROUTER_MODEL);
    expect(DEFAULT_OPENROUTER_MODEL).toContain(':free');
    if (prev !== undefined) process.env.OPENROUTER_MODEL = prev;
  });

  it('treats a stream that ends without finish_reason or [DONE] as truncated', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([JSON.stringify({ choices: [{ delta: { content: 'partial' } }] })]),
      ),
    );
    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    const error = await collect(llm).then(
      () => null,
      (err: unknown) => err,
    );
    expect(error).toBeInstanceOf(StreamTruncatedError);
    expect((error as Error).message).toContain('ended unexpectedly');
  });

  it('treats finish_reason=length as truncated even when [DONE] arrives', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          JSON.stringify({ choices: [{ delta: { content: 'cut off' } }] }),
          JSON.stringify({ choices: [{ delta: {}, finish_reason: 'length' }] }),
          '[DONE]',
        ]),
      ),
    );
    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    const error = await collect(llm).then(
      () => null,
      (err: unknown) => err,
    );
    expect(error).toBeInstanceOf(StreamTruncatedError);
    expect((error as Error).message).toContain('token limit');
  });

  it('accepts finish_reason=stop without a [DONE] frame', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }),
          JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
        ]),
      ),
    );
    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    expect(await collect(llm)).toBe('hi');
  });

  it('retries once on 429 before moving to the next model', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('rate limited', {
          status: 429,
          headers: { 'Retry-After': '0' },
        }),
      )
      .mockResolvedValueOnce(
        sseResponse([
          JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }),
          '[DONE]',
        ]),
      );
    vi.stubGlobal('fetch', fetchMock);

    const llm = new OpenRouterLlm({ apiKey: 'sk-test' });
    expect(await collect(llm)).toBe('hi');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, first] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [, second] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(first.body)).model).toBe(JSON.parse(String(second.body)).model);
  });
});
