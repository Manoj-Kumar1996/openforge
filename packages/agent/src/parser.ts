import type { AgentEvent, StepStatus } from './events';

const MAX_TAG_LEN = 8192;

interface OpenTag {
  name: string;
  attrs: Record<string, string>;
  selfClosing: boolean;
}

function parseTag(raw: string): OpenTag | null {
  let s = raw.trim();
  let selfClosing = false;
  if (s.endsWith('/')) {
    selfClosing = true;
    s = s.slice(0, -1).trim();
  }
  const m = /^([a-zA-Z][\w-]*)/.exec(s);
  if (!m) return null;
  const name = m[1];
  const attrs: Record<string, string> = {};
  const rest = s.slice(name.length);
  const attrRe = /([\w-]+)\s*=\s*"([^"]*)"/g;
  let am: RegExpExecArray | null;
  while ((am = attrRe.exec(rest)) !== null) {
    attrs[am[1]] = am[2];
  }
  return { name, attrs, selfClosing };
}

function isValidStatus(s: string): s is StepStatus {
  return s === 'active' || s === 'done' || s === 'error';
}

export class StreamingXmlParser {
  private buf = '';
  private mode: 'text' | 'tag' | 'content' = 'text';
  private tagBuf = '';
  private contentTag: OpenTag | null = null;
  private content = '';
  private emitted = 0;
  private _sawDone = false;

  get sawDone(): boolean {
    return this._sawDone;
  }

  push(chunk: string): AgentEvent[] {
    const events: AgentEvent[] = [];
    this.buf += chunk;
    this.drain(events);
    return events;
  }

  flush(): AgentEvent[] {
    const events: AgentEvent[] = [];
    if (this.mode === 'content' && this.contentTag) {
      const tag = this.contentTag;
      const name = tag.name;
      const body = this.content;

      if (name === 'file' && tag.attrs['action'] === 'write') {
        if (body) {
          events.push({
            type: 'file',
            action: 'end',
            path: tag.attrs['path'] ?? '',
            content: body,
          });
        }
        events.push({ type: 'error', message: `Stream ended inside <${name}> tag` });
      } else if (name === 'step') {
        if (tag.attrs['index'] !== undefined) {
          this.emitStepUpdate(tag, body.trim(), events);
        }
      } else if (name === 'message') {
        if (this.emitted < body.length) {
          events.push({ type: 'message', delta: body.slice(this.emitted) });
        }
      } else if (name === 'command') {
        const command = body.trim();
        if (command) events.push({ type: 'command', command });
      } else if (name === 'plan') {
        const steps: string[] = [];
        const stepRe = /<step>([\s\S]*?)(?:<\/step>|$)/g;
        let sm: RegExpExecArray | null;
        while ((sm = stepRe.exec(body)) !== null) {
          const text = sm[1].trim();
          if (text) steps.push(text);
        }
        if (steps.length > 0) events.push({ type: 'plan', steps });
      } else if (name === 'edit') {
        const path = tag.attrs['path'] ?? '';
        const oldM = /<old>([\s\S]*?)(?:<\/old>|$)/.exec(body);
        const newM = /<new>([\s\S]*?)(?:<\/new>|$)/.exec(body);
        if (path && oldM?.[1] && newM?.[1]) {
          events.push({ type: 'edit', path, old: oldM[1], new: newM[1] });
        }
      }
    }
    this.reset();
    return events;
  }

  private reset(): void {
    this.buf = '';
    this.mode = 'text';
    this.tagBuf = '';
    this.contentTag = null;
    this.content = '';
    this.emitted = 0;
  }

  private drain(out: AgentEvent[]): void {
    for (;;) {
      if (this.mode === 'text') {
        const i = this.buf.indexOf('<');
        if (i === -1) {
          this.buf = '';
          return;
        }
        if (i > 0) this.buf = this.buf.slice(i);
        if (this.buf.length < 2) return;
        const c = this.buf[1];
        if (c === '!') {
          if (this.buf.length < 5) return;
          if (this.buf.startsWith('<!--')) {
            const end = this.buf.indexOf('-->', 4);
            if (end === -1) {
              if (this.buf.length > MAX_TAG_LEN) {
                this.buf = this.buf.slice(1);
                continue;
              }
              return;
            }
            this.buf = this.buf.slice(end + 3);
            continue;
          }
          this.buf = this.buf.slice(1);
          continue;
        }
        if (c === '?') {
          this.buf = this.buf.slice(1);
          continue;
        }
        const isNameStart =
          c === '/' || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z');
        if (!isNameStart) {
          this.buf = this.buf.slice(1);
          continue;
        }
        this.tagBuf = this.buf.slice(1);
        this.buf = '';
        this.mode = 'tag';
      }

      if (this.mode === 'tag') {
        this.tagBuf += this.buf;
        this.buf = '';
        const gt = this.tagBuf.indexOf('>');
        if (gt === -1) {
          if (this.tagBuf.length > MAX_TAG_LEN) {
            out.push({ type: 'error', message: 'Malformed tag (too long), skipping' });
            this.tagBuf = '';
            this.mode = 'text';
            continue;
          }
          return;
        }
        const raw = this.tagBuf.slice(0, gt);
        this.buf = this.tagBuf.slice(gt + 1) + this.buf;
        this.tagBuf = '';
        this.mode = 'text';
        this.handleTag(raw, out);
        continue;
      }

      if (this.mode === 'content') {
        const tag = this.contentTag;
        if (!tag) {
          this.mode = 'text';
          continue;
        }
        const closeSeq = `</${tag.name}>`;
        this.content += this.buf;
        this.buf = '';
        const idx = this.content.indexOf(closeSeq);
        if (idx !== -1) {
          const body = this.content.slice(0, idx);
          if (this.emitted < idx) {
            this.emitChunk(tag, this.content.slice(this.emitted, idx), out);
          }
          this.buf = this.content.slice(idx + closeSeq.length);
          this.content = '';
          this.emitted = 0;
          this.contentTag = null;
          this.mode = 'text';
          this.handleClose(tag, body, out);
          continue;
        }
        const hold = Math.min(closeSeq.length - 1, this.content.length);
        const safeLen = this.content.length - hold;
        if (safeLen > this.emitted) {
          this.emitChunk(tag, this.content.slice(this.emitted, safeLen), out);
          this.emitted = safeLen;
        }
        return;
      }
    }
  }

  private emitChunk(tag: OpenTag, chunk: string, out: AgentEvent[]): void {
    if (!chunk) return;
    if (tag.name === 'message') {
      out.push({ type: 'message', delta: chunk });
    } else if (tag.name === 'file' && tag.attrs['action'] === 'write') {
      out.push({ type: 'file', action: 'chunk', path: tag.attrs['path'] ?? '', content: chunk });
    }
  }

  private handleTag(raw: string, out: AgentEvent[]): void {
    const tag = parseTag(raw);
    if (!tag) return;

    if (tag.selfClosing) {
      if (tag.name === 'done') {
        this._sawDone = true;
        out.push({ type: 'done' });
      } else if (tag.name === 'file' && tag.attrs['action'] === 'delete' && tag.attrs['path']) {
        out.push({ type: 'file', action: 'delete', path: tag.attrs['path'] });
      } else if (tag.name === 'step' && tag.attrs['index'] !== undefined) {
        this.emitStepUpdate(tag, '', out);
      }
      return;
    }

    if (tag.name === 'file' && tag.attrs['action'] === 'write') {
      out.push({ type: 'file', action: 'start', path: tag.attrs['path'] ?? '' });
    }

    this.contentTag = tag;
    this.content = '';
    this.emitted = 0;
    this.mode = 'content';
  }

  private handleClose(tag: OpenTag, body: string, out: AgentEvent[]): void {
    switch (tag.name) {
      case 'done': {
        this._sawDone = true;
        out.push({ type: 'done' });
        break;
      }
      case 'plan': {
        const steps: string[] = [];
        const stepRe = /<step>([\s\S]*?)<\/step>/g;
        let sm: RegExpExecArray | null;
        while ((sm = stepRe.exec(body)) !== null) {
          steps.push(sm[1].trim());
        }
        out.push({ type: 'plan', steps });
        break;
      }
      case 'step': {
        if (tag.attrs['index'] !== undefined) {
          this.emitStepUpdate(tag, body.trim(), out);
        }
        break;
      }
      case 'file': {
        if (tag.attrs['action'] === 'write') {
          out.push({ type: 'file', action: 'end', path: tag.attrs['path'] ?? '', content: body });
        }
        break;
      }
      case 'edit': {
        const path = tag.attrs['path'] ?? '';
        const oldM = /<old>([\s\S]*?)<\/old>/.exec(body);
        const newM = /<new>([\s\S]*?)<\/new>/.exec(body);
        if (path && oldM && newM) {
          out.push({ type: 'edit', path, old: oldM[1], new: newM[1] });
        } else {
          out.push({ type: 'error', message: 'Malformed <edit>: requires <old> and <new>' });
        }
        break;
      }
      case 'command': {
        const command = body.trim();
        if (command) out.push({ type: 'command', command });
        break;
      }
      case 'message':
        break;
      default:
        break;
    }
  }

  private emitStepUpdate(tag: OpenTag, text: string, out: AgentEvent[]): void {
    const index = Number.parseInt(tag.attrs['index'] ?? '', 10);
    const status = tag.attrs['status'] ?? '';
    if (!Number.isInteger(index) || index < 0 || !isValidStatus(status)) {
      out.push({ type: 'error', message: 'Malformed <step>: needs integer index and valid status' });
      return;
    }
    out.push({ type: 'step', index, status, ...(text ? { text } : {}) });
  }
}
