import { describe, expect, it } from 'vitest';
import { runAgent } from '../src/agent';
import type { AgentEvent } from '../src/events';
import { DEMO_SCRIPT, StubLlm } from '../src/stub';
import { SYSTEM_PROMPT } from '../src/prompt';

async function collect(prompt: string): Promise<AgentEvent[]> {
  const events: AgentEvent[] = [];
  await runAgent({
    llm: new StubLlm({ delayMs: 0, chunkSize: 64 }),
    prompt,
    onEvent: (event) => events.push(event),
  });
  return events;
}

describe('runAgent', () => {
  it('streams the demo script end-to-end', async () => {
    const events = await collect('Build a Pomodoro timer');

    expect(events[0]?.type).toBe('message');
    const opening: string[] = [];
    for (const event of events) {
      if (event.type !== 'message') break;
      opening.push(event.delta);
    }
    expect(opening.join('')).toBe(
      "I'll build a polished Pomodoro timer with task tracking and session stats.",
    );
    expect(events.some((e) => e.type === 'plan')).toBe(true);
    expect(events.filter((e) => e.type === 'step')).toHaveLength(6);
    expect(events.filter((e) => e.type === 'command')).toHaveLength(2);
    expect(events[events.length - 1]).toEqual({ type: 'done' });
  });

  it('produces a valid package.json from the demo script', async () => {
    const events = await collect('Build a Pomodoro timer');
    const pkg = events.find(
      (e) => e.type === 'file' && e.action === 'end' && e.path === 'package.json',
    );
    expect(pkg).toBeDefined();
    if (pkg?.type !== 'file' || pkg.action !== 'end') throw new Error('unreachable');
    const parsed = JSON.parse(pkg.content) as { scripts: Record<string, string> };
    expect(parsed.scripts.dev).toBe('vite');
  });

  it('writes every demo file exactly as scripted', async () => {
    const events = await collect('Build a Pomodoro timer');
    const ends = events.filter(
      (e): e is Extract<AgentEvent, { type: 'file'; action: 'end' }> =>
        e.type === 'file' && e.action === 'end',
    );
    const paths = ends.map((e) => e.path);
    expect(paths).toEqual([
      'package.json',
      'vite.config.ts',
      'index.html',
      'tsconfig.json',
      'src/index.css',
      'src/main.tsx',
      'src/App.tsx',
    ]);
    const app = ends.find((e) => e.path === 'src/App.tsx');
    expect(app?.content).toContain('export default function App()');
    expect(DEMO_SCRIPT).toContain('<done/>');
  });

  it('emits done even when the model forgets the closing tag', async () => {
    const events: AgentEvent[] = [];
    await runAgent({
      llm: {
        async *stream() {
          yield '<message>hi</message>';
        },
      },
      prompt: 'x',
      onEvent: (event) => events.push(event),
    });
    expect(events[events.length - 1]).toEqual({ type: 'done' });
  });

  it('continues the response when the stream ends before <done/>', async () => {
    const calls: string[][] = [];
    const events: AgentEvent[] = [];
    await runAgent({
      llm: {
        async *stream(request) {
          calls.push(request.messages.map((m) => `${m.role}:${m.content}`));
          if (calls.length === 1) {
            yield '<message>Building</message><file path="a.txt" action="write">part one ';
          } else {
            yield 'part two</file><message>Finished.</message><done/>';
          }
        },
      },
      prompt: 'build it',
      onEvent: (event) => events.push(event),
    });

    expect(calls).toHaveLength(2);
    // The continuation includes what was already emitted, then asks to resume.
    const second = calls[1] ?? [];
    expect(second[second.length - 2]).toBe(
      'assistant:<message>Building</message><file path="a.txt" action="write">part one ',
    );
    expect(second[second.length - 1]).toContain('Continue exactly where you stopped');
    expect(events.some((e) => e.type === 'error')).toBe(false);
    const fileEnd = events.find(
      (e): e is Extract<AgentEvent, { type: 'file'; action: 'end' }> =>
        e.type === 'file' && e.action === 'end',
    );
    expect(fileEnd?.content).toBe('part one part two');
    expect(events[events.length - 1]).toEqual({ type: 'done' });
  });

  it('reports an error instead of silently finishing when the model never completes', async () => {
    const events: AgentEvent[] = [];
    await runAgent({
      llm: {
        async *stream() {
          yield '<message>partial</message>';
        },
      },
      prompt: 'x',
      onEvent: (event) => events.push(event),
    });
    expect(events.some((e) => e.type === 'error')).toBe(true);
    expect(events[events.length - 1]).toEqual({ type: 'done' });
  });

  it('keeps trying when a continuation turn produces no visible output', async () => {
    let calls = 0;
    const events: AgentEvent[] = [];
    await runAgent({
      llm: {
        async *stream() {
          calls += 1;
          if (calls === 1) yield '<message>Building</message><file path="a.txt" action="write">part one ';
          else if (calls === 2) return; // reasoning-only / empty turn
          else yield 'part two</file><done/>';
        },
      },
      prompt: 'build it',
      onEvent: (event) => events.push(event),
    });

    expect(calls).toBe(3);
    expect(events.some((e) => e.type === 'error')).toBe(false);
    const fileEnd = events.find(
      (e): e is Extract<AgentEvent, { type: 'file'; action: 'end' }> =>
        e.type === 'file' && e.action === 'end',
    );
    expect(fileEnd?.content).toBe('part one part two');
    expect(events[events.length - 1]).toEqual({ type: 'done' });
  });

  it('turns an LLM failure into an error event', async () => {
    const events: AgentEvent[] = [];
    await runAgent({
      llm: {
        async *stream() {
          throw new Error('boom');
        },
      },
      prompt: 'x',
      onEvent: (event) => events.push(event),
    });
    expect(events).toEqual([{ type: 'error', message: 'boom' }]);
  });

  it('sends prior history to the LLM', async () => {
    const seen: string[] = [];
    await runAgent({
      llm: {
        async *stream(req) {
          seen.push(...req.messages.map((m) => `${m.role}:${m.content}`));
          yield '<done/>';
        },
      },
      prompt: 'second request',
      history: [
        { role: 'user', content: 'first request' },
        { role: 'assistant', content: 'done earlier' },
      ],
      onEvent: () => {},
    });
    expect(seen).toEqual([
      'user:first request',
      'assistant:done earlier',
      'user:second request',
    ]);
  });
});

describe('SYSTEM_PROMPT', () => {
  it('documents every protocol tag the parser supports', () => {
    for (const tag of [
      '<message>',
      '<plan>',
      '<step',
      '<file',
      '<edit',
      '<old>',
      '<new>',
      '<command>',
      '<done/>',
    ]) {
      expect(SYSTEM_PROMPT).toContain(tag);
    }
  });

  it('defines the default stack and the </file> safety rule', () => {
    expect(SYSTEM_PROMPT).toContain('Vite + React 19');
    expect(SYSTEM_PROMPT).toContain('Tailwind CSS v4');
    expect(SYSTEM_PROMPT).toContain('WebContainers');
    expect(SYSTEM_PROMPT).toContain('NEVER write the literal string </file>');
  });
});
