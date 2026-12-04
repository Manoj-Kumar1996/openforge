import type { LlmClient, LlmRequest } from './llm';
import { BROKEN_SCRIPT, DEMO_SCRIPT, FIX_SCRIPT } from './demo-script';

export { BROKEN_SCRIPT, DEMO_SCRIPT, FIX_SCRIPT };

export interface StubOptions {
  script?: string;
  fixScript?: string;
  chunkSize?: number;
  delayMs?: number;
}

const FIX_MARKER = 'The previous build failed';

export class StubLlm implements LlmClient {
  private script: string;
  private fixScript: string | undefined;
  private chunkSize: number;
  private delayMs: number;

  constructor(options: StubOptions = {}) {
    this.script = options.script ?? DEMO_SCRIPT;
    this.fixScript = options.fixScript;
    this.chunkSize = options.chunkSize ?? 48;
    this.delayMs = options.delayMs ?? 12;
  }

  async *stream(request: LlmRequest): AsyncIterable<string> {
    const useFix =
      this.fixScript !== undefined &&
      request.messages.some((m) => m.content.includes(FIX_MARKER));
    const script =
      useFix && this.fixScript !== undefined ? this.fixScript : this.script;
    for (let i = 0; i < script.length; i += this.chunkSize) {
      if (this.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.delayMs));
      }
      yield script.slice(i, i + this.chunkSize);
    }
  }
}
