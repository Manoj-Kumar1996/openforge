import { describe, expect, it } from 'vitest';
import { runAgent } from '../src/agent';
import type { AgentEvent } from '../src/events';
import { BROKEN_SCRIPT, DEMO_SCRIPT, FIX_SCRIPT, StubLlm } from '../src/stub';

const FIX_PROMPT = `The previous build failed. Diagnose the root cause, fix it with minimal edits, and re-run any commands needed.

Command: npm run dev
Output:
Failed to resolve import "./missing-module" from "src/App.tsx". Does the file exist?`;

async function collectScript(llm: StubLlm, prompt: string): Promise<string> {
  let out = '';
  for await (const chunk of llm.stream({ system: 'sys', messages: [{ role: 'user', content: prompt }] })) {
    out += chunk;
  }
  return out;
}

async function collectEvents(prompt: string, llm: StubLlm): Promise<AgentEvent[]> {
  const events: AgentEvent[] = [];
  await runAgent({ llm, prompt, onEvent: (event) => events.push(event) });
  return events;
}

function appContent(events: AgentEvent[]): string {
  const end = events.find(
    (e): e is Extract<AgentEvent, { type: 'file'; action: 'end' }> =>
      e.type === 'file' && e.action === 'end' && e.path === 'src/App.tsx',
  );
  if (!end) throw new Error('src/App.tsx end event missing');
  return end.content;
}

describe('StubLlm scenario scripts', () => {
  it('streams the default demo script for a normal request', async () => {
    const llm = new StubLlm({ delayMs: 0, chunkSize: 4096 });
    const out = await collectScript(llm, 'Build a Pomodoro timer');
    expect(out).toBe(DEMO_SCRIPT);
  });

  it('streams the fix script when the prompt reports a build failure', async () => {
    const llm = new StubLlm({
      script: BROKEN_SCRIPT,
      fixScript: FIX_SCRIPT,
      delayMs: 0,
      chunkSize: 4096,
    });
    const out = await collectScript(llm, FIX_PROMPT);
    expect(out).toBe(FIX_SCRIPT);
  });

  it('keeps streaming the broken script for regular requests in broken mode', async () => {
    const llm = new StubLlm({
      script: BROKEN_SCRIPT,
      fixScript: FIX_SCRIPT,
      delayMs: 0,
      chunkSize: 4096,
    });
    const out = await collectScript(llm, 'Build a Pomodoro timer');
    expect(out).toBe(BROKEN_SCRIPT);
  });
});

describe('broken/fix scripts', () => {
  it('BROKEN_SCRIPT writes an App.tsx with a used unresolvable import', async () => {
    const events = await collectEvents(
      'Build a Pomodoro timer',
      new StubLlm({ script: BROKEN_SCRIPT, delayMs: 0, chunkSize: 4096 }),
    );
    const app = appContent(events);
    expect(app).toContain("from './missing-module'");
    expect(app).toContain('void tick;');
    expect(BROKEN_SCRIPT).toContain('<done/>');
  });

  it('FIX_SCRIPT repairs the file back to the demo App.tsx via <edit>', async () => {
    const brokenEvents = await collectEvents(
      'Build a Pomodoro timer',
      new StubLlm({ script: BROKEN_SCRIPT, delayMs: 0, chunkSize: 4096 }),
    );
    const brokenApp = appContent(brokenEvents);

    const fixEvents = await collectEvents(
      FIX_PROMPT,
      new StubLlm({ script: BROKEN_SCRIPT, fixScript: FIX_SCRIPT, delayMs: 0, chunkSize: 4096 }),
    );
    const edits = fixEvents.filter((e) => e.type === 'edit');
    expect(edits).toHaveLength(2);

    let repaired = brokenApp;
    for (const edit of edits) {
      if (edit?.type !== 'edit') throw new Error('unreachable');
      expect(edit.path).toBe('src/App.tsx');
      expect(repaired.includes(edit.old)).toBe(true);
      repaired = repaired.replace(edit.old, edit.new);
    }

    expect(repaired).not.toContain('missing-module');
    expect(repaired).not.toContain('void tick;');
    expect(repaired).toContain('export default function App()');
    expect(repaired).toBe(
      appContent(
        await collectEvents(
          'Build a Pomodoro timer',
          new StubLlm({ delayMs: 0, chunkSize: 4096 }),
        ),
      ),
    );
    expect(fixEvents[fixEvents.length - 1]).toEqual({ type: 'done' });
  });
});
