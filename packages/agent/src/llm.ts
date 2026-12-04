import Anthropic from '@anthropic-ai/sdk';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  system: string;
  messages: LlmMessage[];
  signal?: AbortSignal;
}

export interface LlmClient {
  stream(request: LlmRequest): AsyncIterable<string>;
}

export const DEFAULT_MODEL = 'claude-sonnet-5-5';
export const DEFAULT_MAX_TOKENS = 64000;

export class AnthropicLlm implements LlmClient {
  private client: Anthropic;
  private model: string;
  private maxTokens: number;

  constructor(options: { apiKey?: string; model?: string; maxTokens?: number } = {}) {
    const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
    this.client = new Anthropic({ apiKey });
    this.model = options.model ?? process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL;
    this.maxTokens = options.maxTokens ?? DEFAULT_MAX_TOKENS;
  }

  async *stream(request: LlmRequest): AsyncIterable<string> {
    const params: Anthropic.MessageStreamParams = {
      model: this.model,
      max_tokens: this.maxTokens,
      system: request.system,
      messages: request.messages,
    };
    const stream = request.signal
      ? this.client.messages.stream(params, { signal: request.signal })
      : this.client.messages.stream(params);

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield event.delta.text;
      }
    }
  }
}
