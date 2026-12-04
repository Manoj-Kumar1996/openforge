import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../src/events';
import { StreamingXmlParser } from '../src/parser';

function parse(chunks: string[], flush = true): AgentEvent[] {
  const parser = new StreamingXmlParser();
  const events: AgentEvent[] = [];
  for (const chunk of chunks) {
    events.push(...parser.push(chunk));
  }
  if (flush) {
    events.push(...parser.flush());
  }
  return events;
}

function splitEvery(text: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

function normalize(events: AgentEvent[]): unknown[] {
  const out: unknown[] = [];
  let msg: string | null = null;
  const flushMsg = () => {
    if (msg !== null) {
      out.push({ type: 'message', delta: msg });
      msg = null;
    }
  };
  for (const event of events) {
    if (event.type === 'message') {
      msg = (msg ?? '') + event.delta;
      continue;
    }
    if (event.type === 'file' && event.action === 'chunk') continue;
    flushMsg();
    out.push(event);
  }
  flushMsg();
  return out;
}

const SAMPLE = `<message>Building your app.</message>
<plan>
  <step>Create files</step>
  <step>Install packages</step>
</plan>
<step index="0" status="active"/>
<file path="src/App.tsx" action="write">
import React from 'react';
export function App() {
  return <div className="p-4">{count < 3 ? 'a' : 'b'}</div>;
}
</file>
<step index="0" status="done">4 files</step>
<file path="src/old.ts" action="delete"/>
<edit path="src/App.tsx">
<old>return <div>old</div>;</old>
<new>return <div>new</div>;</new>
</edit>
<command>npm install lucide-react</command>
<done/>
`;

describe('StreamingXmlParser', () => {
  it('parses a complete document delivered in one chunk', () => {
    const events = parse([SAMPLE]);
    expect(events[0]).toEqual({ type: 'message', delta: 'Building your app.' });
    expect(events).toContainEqual({
      type: 'plan',
      steps: ['Create files', 'Install packages'],
    });
    expect(events).toContainEqual({ type: 'step', index: 0, status: 'active' });
    expect(events).toContainEqual({
      type: 'step',
      index: 0,
      status: 'done',
      text: '4 files',
    });
    expect(events).toContainEqual({
      type: 'file',
      action: 'delete',
      path: 'src/old.ts',
    });
    expect(events).toContainEqual({
      type: 'edit',
      path: 'src/App.tsx',
      old: 'return <div>old</div>;',
      new: 'return <div>new</div>;',
    });
    expect(events).toContainEqual({
      type: 'command',
      command: 'npm install lucide-react',
    });
    expect(events[events.length - 1]).toEqual({ type: 'done' });
  });

  it('produces identical normalized events char-by-char and in one shot', () => {
    const oneShot = normalize(parse([SAMPLE]));
    const charByChar = normalize(parse([...SAMPLE]));
    expect(charByChar).toEqual(oneShot);
  });

  it('produces identical normalized events for every chunk size from 1 to 31', () => {
    const oneShot = normalize(parse([SAMPLE]));
    for (let size = 1; size <= 31; size++) {
      expect(normalize(parse(splitEvery(SAMPLE, size))), `chunk size ${size}`).toEqual(oneShot);
    }
  });

  it('streams file content in order and reconstructs it exactly', () => {
    const events = parse(splitEvery(SAMPLE, 7));
    const starts = events.filter(
      (e) => e.type === 'file' && e.action === 'start',
    );
    const chunks = events.filter(
      (e) => e.type === 'file' && e.action === 'chunk',
    );
    const ends = events.filter((e) => e.type === 'file' && e.action === 'end');

    expect(starts).toHaveLength(1);
    expect(ends).toHaveLength(1);

    const appEnd = ends[0];
    if (appEnd.type !== 'file' || appEnd.action !== 'end') throw new Error('unreachable');
    expect(appEnd.path).toBe('src/App.tsx');

    const rebuilt = chunks
      .filter((c) => c.type === 'file' && c.action === 'chunk' && c.path === 'src/App.tsx')
      .map((c) => (c.type === 'file' && c.action === 'chunk' ? c.content : ''))
      .join('');
    expect(rebuilt).toBe(appEnd.content);
    expect(appEnd.content).toContain('export function App()');
    expect(appEnd.content).toContain("className=\"p-4\"");
  });

  it('handles the closing </file> split across chunks', () => {
    const xml = '<file path="a.ts" action="write">const a = 1;</file><done/>';
    const splitAt = xml.indexOf('</file>') + 3;
    const events = parse([xml.slice(0, splitAt), xml.slice(splitAt)]);
    expect(events).toContainEqual({
      type: 'file',
      action: 'end',
      path: 'a.ts',
      content: 'const a = 1;',
    });
    expect(events[events.length - 1]).toEqual({ type: 'done' });
  });

  it('handles file content containing JSX and braces', () => {
    const xml =
      '<file path="X.tsx" action="write">const x = arr.map((n) => <li key={n}>{n}</li>);</file>';
    const events = parse(splitEvery(xml, 3));
    const end = events.find((e) => e.type === 'file' && e.action === 'end');
    expect(end).toBeDefined();
    if (end?.type !== 'file' || end.action !== 'end') throw new Error('unreachable');
    expect(end.content).toBe('const x = arr.map((n) => <li key={n}>{n}</li>);');
  });

  it('supports self-closing done and unknown tags', () => {
    const events = parse(['<foo>ignored</foo><done/>']);
    expect(events).toEqual([{ type: 'done' }]);
  });

  it('ignores prose outside tags', () => {
    const events = parse(['sorry here is the code <message>hi</message> done! <done/>']);
    expect(events).toEqual([
      { type: 'message', delta: 'hi' },
      { type: 'done' },
    ]);
  });

  it('ignores comments without treating them as tags', () => {
    const events = parse(['<!-- <file path="x" action="write">nope</file> --><done/>']);
    expect(events).toEqual([{ type: 'done' }]);
  });

  it('emits an error for an unclosed file tag at flush', () => {
    const events = parse(['<file path="a.ts" action="write">partial content']);
    const end = events.find((e) => e.type === 'file' && e.action === 'end');
    expect(end).toBeDefined();
    if (end?.type !== 'file' || end.action !== 'end') throw new Error('unreachable');
    expect(end.content).toBe('partial content');
    expect(events.some((e) => e.type === 'error')).toBe(true);
  });

  it('gracefully closes an unclosed step tag at flush without error', () => {
    const events = parse(['<step index="1" status="done">4 files created']);
    expect(events).toEqual([{ type: 'step', index: 1, status: 'done', text: '4 files created' }]);
  });

  it('gracefully closes an unclosed step tag with no body at flush', () => {
    const events = parse(['<step index="0" status="active">']);
    expect(events).toEqual([{ type: 'step', index: 0, status: 'active' }]);
  });

  it('gracefully flushes partial message content at flush', () => {
    const events = parse(['<message>Building your app']);
    const text = events
      .filter((e): e is Extract<AgentEvent, { type: 'message' }> => e.type === 'message')
      .map((e) => e.delta)
      .join('');
    expect(text).toBe('Building your app');
    expect(events.some((e) => e.type === 'error')).toBe(false);
  });

  it('gracefully flushes an unclosed command at flush', () => {
    const events = parse(['<command>npm install']);
    expect(events).toEqual([{ type: 'command', command: 'npm install' }]);
  });

  it('gracefully flushes a partial plan at flush', () => {
    const events = parse(['<plan>\n  <step>Create files</step>\n  <step>Install pack']);
    expect(events).toEqual([
      { type: 'plan', steps: ['Create files', 'Install pack'] },
    ]);
  });

  it('silently ignores an incomplete tag at flush', () => {
    const events = parse(['<step index="0" status=']);
    expect(events).toEqual([]);
  });

  it('silently ignores an unclosed edit without both old and new at flush', () => {
    const events = parse(['<edit path="a.ts"><old>partial']);
    expect(events).toEqual([]);
  });

  it('emits an error for a step with a bad status', () => {
    const events = parse(['<step index="0" status="weird"/>']);
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe('error');
  });

  it('emits an error for a malformed edit', () => {
    const events = parse(['<edit path="a.ts"><old>x</old></edit>']);
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe('error');
  });

  it('parses attributes with dots, dashes and slashes in paths', () => {
    const events = parse([
      '<file path="src/components/my-widget.v2.tsx" action="write">x</file>',
    ]);
    expect(events).toContainEqual({
      type: 'file',
      action: 'start',
      path: 'src/components/my-widget.v2.tsx',
    });
    expect(events).toContainEqual({
      type: 'file',
      action: 'end',
      path: 'src/components/my-widget.v2.tsx',
      content: 'x',
    });
  });

  it('supports both self-closing and paired step updates', () => {
    const events = parse([
      '<step index="1" status="active"/><step index="1" status="done">ok</step>',
    ]);
    expect(events[0]).toEqual({ type: 'step', index: 1, status: 'active' });
    expect(events[1]).toEqual({ type: 'step', index: 1, status: 'done', text: 'ok' });
  });
});
