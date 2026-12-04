import type { AgentEvent } from './events';
import type { LlmClient, LlmMessage } from './llm';
import { StreamingXmlParser } from './parser';
import { SYSTEM_PROMPT } from './prompt';

export interface RunAgentOptions {
  llm: LlmClient;
  prompt: string;
  history?: LlmMessage[];
  onEvent: (event: AgentEvent) => void;
  signal?: AbortSignal;
}

export async function runAgent(options: RunAgentOptions): Promise<void> {
  const parser = new StreamingXmlParser();
  const messages: LlmMessage[] = [
    ...(options.history ?? []),
    { role: 'user', content: options.prompt },
  ];

  try {
    const stream = options.llm.stream({
      system: SYSTEM_PROMPT,
      messages,
      signal: options.signal,
    });
    for await (const chunk of stream) {
      if (options.signal?.aborted) break;
      for (const event of parser.push(chunk)) {
        options.onEvent(event);
      }
    }
    for (const event of parser.flush()) {
      options.onEvent(event);
    }
    if (!parser.sawDone) {
      options.onEvent({ type: 'done' });
    }
  } catch (error) {
    if (options.signal?.aborted) return;
    options.onEvent({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
