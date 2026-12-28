import type { AgentEvent } from './events';
import { StreamTruncatedError, type LlmClient, type LlmMessage } from './llm';
import { StreamingXmlParser } from './parser';
import { SYSTEM_PROMPT } from './prompt';

export interface RunAgentOptions {
  llm: LlmClient;
  prompt: string;
  history?: LlmMessage[];
  onEvent: (event: AgentEvent) => void;
  signal?: AbortSignal;
}

/** Total turns: the first attempt plus up to 2 continuations. */
const MAX_TURNS = 3;

const CONTINUE_PROMPT = `Your previous response ended before the closing <done/> tag — it was cut off mid-stream. Continue exactly where you stopped and emit only the remaining protocol events. Do not repeat, restate, or rewrite anything you already output. If everything you were asked to do is already complete, output <done/> now.`;

export async function runAgent(options: RunAgentOptions): Promise<void> {
  const parser = new StreamingXmlParser();
  const messages: LlmMessage[] = [
    ...(options.history ?? []),
    { role: 'user', content: options.prompt },
  ];
  const aborted = (): boolean => options.signal?.aborted === true;

  try {
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      let raw = '';
      try {
        const stream = options.llm.stream({
          system: SYSTEM_PROMPT,
          messages,
          signal: options.signal,
        });
        for await (const chunk of stream) {
          if (aborted()) return;
          raw += chunk;
          for (const event of parser.push(chunk)) {
            options.onEvent(event);
          }
        }
      } catch (error) {
        if (aborted()) return;
        // Cut off mid-response: ask the model to pick up where it stopped.
        if (!(error instanceof StreamTruncatedError) || turn >= MAX_TURNS - 1) throw error;
      }

      if (aborted()) return;
      if (parser.sawDone || turn >= MAX_TURNS - 1) break;
      if (raw) {
        messages.push({ role: 'assistant', content: raw });
        messages.push({ role: 'user', content: CONTINUE_PROMPT });
      } else {
        // A turn with no visible output still gets another chance — nudge again
        // without inserting an empty assistant message.
        const last = messages[messages.length - 1];
        if (last?.role === 'user') {
          messages[messages.length - 1] = {
            role: 'user',
            content: `${last.content}\n\n${CONTINUE_PROMPT}`,
          };
        } else {
          messages.push({ role: 'user', content: CONTINUE_PROMPT });
        }
      }
    }

    for (const event of parser.flush()) {
      options.onEvent(event);
    }
    if (!parser.sawDone) {
      options.onEvent({
        type: 'error',
        message: 'The model stopped before finishing — the response may be incomplete.',
      });
      options.onEvent({ type: 'done' });
    }
  } catch (error) {
    if (aborted()) return;
    options.onEvent({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
