import type { WebContainer, WebContainerProcess } from '@webcontainer/api';

export type ContainerState = 'idle' | 'booting' | 'ready' | 'unavailable';

export interface CommandResult {
  exitCode: number;
  skipped: boolean;
}

export interface BridgeEvents {
  onOutput?: (text: string) => void;
  onCommandStart?: (command: string) => void;
  onCommandExit?: (command: string, exitCode: number) => void;
  onServerReady?: (port: number, url: string) => void;
  onRuntimeError?: (detail: string) => void;
  onStateChange?: (state: ContainerState, detail?: string) => void;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function dirnameOf(path: string): string | null {
  const i = path.lastIndexOf('/');
  return i > 0 ? path.slice(0, i) : null;
}

const NPM_NEEDS_PACKAGE_JSON =
  /^npm\s+(?:install|ci|i|run|start|stop|restart|test|update|remove|uninstall|add)\b/;

export class ContainerBridge {
  events: BridgeEvents = {};

  private wc: WebContainer | null = null;
  private bootPromise: Promise<WebContainer | null> | null = null;
  private state: ContainerState = 'idle';
  private staged = new Map<string, string | null>();
  private flushChain: Promise<void> = Promise.resolve();
  private cmdChain: Promise<unknown> = Promise.resolve();
  private devProc: WebContainerProcess | null = null;
  private killedProcs = new Set<WebContainerProcess>();

  getState(): ContainerState {
    return this.state;
  }

  private setState(state: ContainerState, detail?: string): void {
    if (this.state === state) return;
    this.state = state;
    this.events.onStateChange?.(state, detail);
  }

  preboot(): void {
    void this.boot();
  }

  boot(): Promise<WebContainer | null> {
    if (this.wc) return Promise.resolve(this.wc);
    if (!this.bootPromise) {
      this.setState('booting');
      this.bootPromise = (async () => {
        if (typeof window !== 'undefined' && !window.crossOriginIsolated) {
          throw new Error(
            'Page is not cross-origin isolated — COOP/COEP headers are missing, WebContainer cannot start.',
          );
        }
        const { WebContainer, PreviewMessageType } = await import('@webcontainer/api');
        const wc = await WebContainer.boot();
        wc.on('server-ready', (port, url) => {
          this.events.onServerReady?.(port, url);
        });
        wc.on('error', (error) => {
          this.events.onOutput?.(`\n[webcontainer] ${String(error)}\n`);
        });
        wc.on('preview-message', (message) => {
          if (
            message.type === PreviewMessageType.UncaughtException ||
            message.type === PreviewMessageType.UnhandledRejection
          ) {
            const detail = `${message.message}${message.stack ? `\n${message.stack}` : ''}`;
            this.events.onOutput?.(`\n[preview] ${detail}\n`);
            this.events.onRuntimeError?.(detail);
          }
        });
        this.wc = wc;
        this.setState('ready');
        return wc;
      })().catch((error: unknown) => {
        const detail = error instanceof Error ? error.message : String(error);
        this.setState('unavailable', detail);
        this.events.onOutput?.(`\n[openforge] ${detail}\n`);
        return null;
      });
    }
    return this.bootPromise;
  }

  stage(path: string, content: string | null): void {
    this.staged.set(path, content);
    this.flushChain = this.flushChain.then(() => this.doFlush()).catch(() => {});
  }

  flush(): Promise<void> {
    this.flushChain = this.flushChain.then(() => this.doFlush()).catch(() => {});
    return this.flushChain;
  }

  private async doFlush(): Promise<void> {
    while (this.staged.size > 0) {
      const batch = [...this.staged.entries()];
      this.staged.clear();
      const wc = await this.boot();
      if (!wc) {
        this.staged.clear();
        return;
      }
      for (const [path, content] of batch) {
        try {
          if (content === null) {
            await wc.fs.rm(path, { force: true });
          } else {
            const dir = dirnameOf(path);
            if (dir) await wc.fs.mkdir(dir, { recursive: true });
            await wc.fs.writeFile(path, content);
          }
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          this.events.onOutput?.(`\n[fs] ${path}: ${detail}\n`);
        }
      }
    }
  }

  runCommand(command: string): Promise<CommandResult> {
    const run = () => this.execCommand(command);
    const result = this.cmdChain.then(run, run);
    this.cmdChain = result.catch(() => {});
    return result;
  }

  private async execCommand(command: string): Promise<CommandResult> {
    const trimmed = command.trim();
    this.events.onCommandStart?.(trimmed);

    const wc = await this.boot();
    if (!wc) {
      this.events.onOutput?.('[openforge] container unavailable — command skipped\n');
      this.events.onCommandExit?.(trimmed, -1);
      return { exitCode: -1, skipped: true };
    }

    await this.flush();

    const parts = trimmed.split(/\s+/);
    const bin = parts[0];
    const args = parts.slice(1);
    if (!bin) {
      this.events.onCommandExit?.(trimmed, -1);
      return { exitCode: -1, skipped: true };
    }

    if (NPM_NEEDS_PACKAGE_JSON.test(trimmed)) {
      try {
        await wc.fs.readFile('package.json');
      } catch {
        this.events.onOutput?.(
          '[openforge] package.json not found in project root — write <file path="package.json" action="write"> before running npm commands\n',
        );
        this.events.onCommandExit?.(trimmed, 1);
        return { exitCode: 1, skipped: false };
      }
    }

    const isServer = /\brun (dev|start|preview|serve)\b/.test(trimmed);
    if (isServer && this.devProc) {
      this.killedProcs.add(this.devProc);
      try {
        this.devProc.kill();
      } catch {
        // ignore
      }
      this.devProc = null;
      this.events.onOutput?.('[openforge] restarting dev server…\n');
      await delay(400);
    }

    try {
      const proc = await wc.spawn(bin, args);
      if (isServer) this.devProc = proc;
      void proc.output
        .pipeTo(
          new WritableStream<string>({
            write: (chunk) => this.events.onOutput?.(chunk),
          }),
        )
        .catch(() => {});

      const exitCode = await proc.exit;

      if (this.killedProcs.has(proc)) {
        this.killedProcs.delete(proc);
        return { exitCode, skipped: false };
      }
      if (this.devProc === proc) this.devProc = null;
      this.events.onCommandExit?.(trimmed, exitCode);
      return { exitCode, skipped: false };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.events.onOutput?.(`\n[spawn] ${detail}\n`);
      this.events.onCommandExit?.(trimmed, -1);
      return { exitCode: -1, skipped: false };
    }
  }
}
