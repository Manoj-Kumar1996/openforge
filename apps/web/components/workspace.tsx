'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AgentEvent, LlmMessage } from '@openforge/agent';
import JSZip from 'jszip';
import { Code2, Download, Loader2, MessageSquare, MonitorPlay, Moon, Sun } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { ContainerBridge, type ContainerState } from '../lib/container';
import ChatPanel from './chat-panel';
import EditorPanel from './editor-panel';
import PreviewPanel from './preview-panel';
import StudioAccount from './studio-account';

export type Phase = 'idle' | 'running' | 'done' | 'error';
export type LlmMode = 'stub' | 'anthropic' | 'openrouter' | 'apinex' | 'openai';

export interface PlanStep {
  text: string;
  status: 'pending' | 'active' | 'done' | 'error';
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface TermLine {
  text: string;
  tone: 'cmd' | 'out' | 'err' | 'info';
}

interface Failure {
  command: string;
  output: string;
}

const ERROR_RE =
  /npm ERR!|ELIFECYCLE|error TS\d+|Failed to compile|Failed to resolve import|SyntaxError:|ReferenceError:|TypeError:|Cannot find module|Module not found|ERROR in |Could not resolve/;

function stripAnsi(text: string): string {
  let out = text
    .replace(/\x1b\[2K/g, '\r')
    .replace(/\x1b\[1G/g, '\r')
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '');
  let prev = '';
  while (prev !== out) {
    prev = out;
    out = out.replace(/.\x08/g, '');
  }
  return out;
}

function capLines(lines: TermLine[]): TermLine[] {
  return lines.length > 800 ? lines.slice(lines.length - 800) : lines;
}

function pushLine(lines: TermLine[], line: TermLine): TermLine[] {
  return capLines([...lines, line]);
}

function appendOutputChunk(lines: TermLine[], chunk: string): TermLine[] {
  const clean = stripAnsi(chunk).replace(/\r\n/g, '\n');
  const segments = clean.split('\n');
  let next = [...lines];
  for (let s = 0; s < segments.length; s++) {
    let seg = segments[s] ?? '';
    const hasCR = seg.includes('\r');
    if (hasCR) seg = seg.slice(seg.lastIndexOf('\r') + 1);
    if (s > 0) {
      next = pushLine(next, { text: seg, tone: 'out' });
      continue;
    }
    const last = next[next.length - 1];
    if (last && (last.tone === 'out' || last.tone === 'err')) {
      next[next.length - 1] = { ...last, text: hasCR ? seg : last.text + seg };
    } else if (seg.length > 0) {
      next = pushLine(next, { text: seg, tone: 'out' });
    }
  }
  return next;
}

const STUDIO_STORAGE_KEY = 'openforge.studio-state.v1';

interface PersistedStudio {
  files: Record<string, string>;
  messages: ChatMessage[];
  plan: PlanStep[];
  terminal: TermLine[];
  previewRunning: boolean;
  serverCommand: string | null;
  activeFile: string | null;
  mobileTab: 'chat' | 'code' | 'preview';
  phase: Phase;
  error: string | null;
  mode: LlmMode | null;
}

const PLAN_STATUSES: ReadonlyArray<PlanStep['status']> = ['pending', 'active', 'done', 'error'];
const TERM_TONES: ReadonlyArray<TermLine['tone']> = ['cmd', 'out', 'err', 'info'];
const MOBILE_TABS: ReadonlyArray<PersistedStudio['mobileTab']> = ['chat', 'code', 'preview'];
const PHASES: ReadonlyArray<Phase> = ['idle', 'running', 'done', 'error'];
const LLM_MODES: ReadonlyArray<LlmMode> = ['stub', 'anthropic', 'openrouter', 'apinex', 'openai'];

function parsePersistedStudio(raw: string): PersistedStudio | null {
  try {
    const data = JSON.parse(raw) as Partial<PersistedStudio> | null;
    if (!data || typeof data !== 'object') return null;

    const files: Record<string, string> = {};
    if (data.files && typeof data.files === 'object') {
      for (const [path, content] of Object.entries(data.files)) {
        if (path && typeof content === 'string') files[path] = content;
      }
    }
    const messages: ChatMessage[] = Array.isArray(data.messages)
      ? data.messages.filter(
          (m): m is ChatMessage =>
            !!m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string',
        )
      : [];
    if (Object.keys(files).length === 0 && messages.length === 0) return null;

    const plan: PlanStep[] = Array.isArray(data.plan)
      ? data.plan.filter(
          (s): s is PlanStep =>
            !!s && typeof s.text === 'string' && PLAN_STATUSES.includes(s.status),
        )
      : [];
    const terminal: TermLine[] = Array.isArray(data.terminal)
      ? capLines(
          data.terminal.filter(
            (l): l is TermLine =>
              !!l && typeof l.text === 'string' && TERM_TONES.includes(l.tone),
          ),
        )
      : [];

    const previewRunning =
      data.previewRunning === true ||
      typeof (data as { previewUrl?: unknown }).previewUrl === 'string';
    const serverCommand = typeof data.serverCommand === 'string' ? data.serverCommand : null;

    let phase: Phase = PHASES.includes(data.phase as Phase) ? (data.phase as Phase) : 'idle';
    if (phase === 'running') phase = 'done';
    if (phase === 'done' && !previewRunning) phase = 'idle';

    const sortedPaths = Object.keys(files).sort();
    const activeFile =
      typeof data.activeFile === 'string' && data.activeFile in files
        ? data.activeFile
        : (sortedPaths[0] ?? null);

    return {
      files,
      messages,
      plan,
      terminal,
      previewRunning,
      serverCommand,
      activeFile,
      mobileTab: MOBILE_TABS.includes(data.mobileTab as PersistedStudio['mobileTab'])
        ? (data.mobileTab as PersistedStudio['mobileTab'])
        : 'chat',
      phase,
      error: phase === 'error' && typeof data.error === 'string' ? data.error : null,
      mode: LLM_MODES.includes(data.mode as LlmMode) ? (data.mode as LlmMode) : null,
    };
  } catch {
    return null;
  }
}

export default function Workspace() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [plan, setPlan] = useState<PlanStep[]>([]);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [terminal, setTerminal] = useState<TermLine[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<LlmMode | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cmdActive, setCmdActive] = useState(false);
  const [isolated, setIsolated] = useState<boolean | null>(null);
  const [studioTheme, setStudioTheme] = useState<'light' | 'dark'>('dark');
  const [zipping, setZipping] = useState(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'code' | 'preview'>('chat');
  const [hydrated, setHydrated] = useState(false);
  const lastPersistRef = useRef(0);
  const serverCmdRef = useRef<string | null>(null);
  const previewPendingRef = useRef(false);
  const restoreModeRef = useRef(false);
  const restoredOnceRef = useRef(false);

  useEffect(() => {
    const saved = window.localStorage.getItem('openforge.studio-theme');
    if (saved === 'dark' || saved === 'light') setStudioTheme(saved);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const snapshot: PersistedStudio = {
      files,
      messages,
      plan,
      terminal,
      previewRunning: previewUrl !== null || previewPendingRef.current,
      serverCommand: serverCmdRef.current,
      activeFile,
      mobileTab,
      phase,
      error,
      mode,
    };
    const elapsed = Date.now() - lastPersistRef.current;
    const wait = Math.max(0, 800 - elapsed);
    const timer = window.setTimeout(() => {
      lastPersistRef.current = Date.now();
      try {
        window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        try {
          window.localStorage.setItem(
            STUDIO_STORAGE_KEY,
            JSON.stringify({ ...snapshot, terminal: [] }),
          );
        } catch {
          // storage full or unavailable — the session simply won't survive a reload
        }
      }
    }, wait);
    return () => window.clearTimeout(timer);
  }, [
    hydrated,
    files,
    messages,
    plan,
    terminal,
    previewUrl,
    activeFile,
    mobileTab,
    phase,
    error,
    mode,
  ]);

  function toggleTheme() {
    setStudioTheme((current) => {
      const next = current === 'light' ? 'dark' : 'light';
      window.localStorage.setItem('openforge.studio-theme', next);
      return next;
    });
  }

  async function downloadProject() {
    const entries = Object.entries(filesRef.current);
    if (entries.length === 0) return;

    setZipping(true);
    try {
      const zip = new JSZip();
      for (const [path, content] of entries) {
        zip.file(path.replace(/^\/+/, ''), content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'openforge-project.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } finally {
      setZipping(false);
    }
  }

  const messagesRef = useRef<ChatMessage[]>([]);
  const filesRef = useRef<Record<string, string>>({});
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const fixCountRef = useRef(0);
  const fixScheduledRef = useRef(false);
  const failuresRef = useRef<Failure[]>([]);
  const currentCmdRef = useRef<{ command: string; tail: string; detected: boolean } | null>(null);
  const pendingCrRef = useRef(false);
  const containerStateRef = useRef<ContainerState>('idle');
  const bridgeRef = useRef<ContainerBridge | null>(null);
  if (!bridgeRef.current) bridgeRef.current = new ContainerBridge();

  const maybeAutoFix = useCallback(() => {
    if (busyRef.current) return;
    if (restoreModeRef.current) {
      failuresRef.current = [];
      return;
    }
    if (containerStateRef.current === 'unavailable') {
      failuresRef.current = [];
      return;
    }
    if (failuresRef.current.length === 0 || fixCountRef.current >= 3) {
      if (fixCountRef.current >= 3) failuresRef.current = [];
      return;
    }
    if (fixScheduledRef.current) return;
    fixScheduledRef.current = true;
    fixCountRef.current += 1;
    const failures = failuresRef.current;
    failuresRef.current = [];
    const report = failures
      .map((f) => `Command: ${f.command}\nOutput:\n${f.output.slice(-1500)}`)
      .join('\n\n---\n\n');
    const prompt = `The previous build failed. Diagnose the root cause, fix it with minimal edits, and re-run any commands needed.\n\n${report}`;
    setTimeout(() => {
      fixScheduledRef.current = false;
      void sendRef.current?.(prompt, { internal: true, label: 'Auto-fixing build errors…' });
    }, 400);
  }, []);

  const applyEvent = useCallback((event: AgentEvent) => {
    const bridge = bridgeRef.current;
    switch (event.type) {
      case 'message': {
        const msgs = messagesRef.current;
        const last = msgs[msgs.length - 1];
        const next =
          last && last.role === 'assistant'
            ? [
                ...msgs.slice(0, -1),
                { ...last, content: last.content + event.delta },
              ]
            : [...msgs, { role: 'assistant' as const, content: event.delta }];
        messagesRef.current = next;
        setMessages(next);
        break;
      }
      case 'plan':
        setPlan(event.steps.map((text) => ({ text, status: 'pending' as const })));
        break;
      case 'step':
        setPlan((prev) => {
          if (event.index >= prev.length) return prev;
          const current = prev[event.index];
          if (!current) return prev;
          const next = [...prev];
          next[event.index] = {
            ...current,
            status: event.status,
            ...(event.text ? { text: event.text } : {}),
          };
          return next;
        });
        break;
      case 'file': {
        const current = filesRef.current;
        let next = current;
        if (event.action === 'start') {
          next = { ...current, [event.path]: '' };
          setActiveFile(event.path);
        } else if (event.action === 'chunk') {
          next = { ...current, [event.path]: (current[event.path] ?? '') + event.content };
        } else if (event.action === 'end') {
          next = { ...current, [event.path]: event.content };
          bridge?.stage(event.path, event.content);
        } else if (event.action === 'delete') {
          if (event.path in current) {
            next = { ...current };
            delete next[event.path];
          }
          bridge?.stage(event.path, null);
          setActiveFile((prev) => (prev === event.path ? null : prev));
        }
        filesRef.current = next;
        setFiles(next);
        if (event.action === 'start' || event.action === 'end') {
          setMobileTab((prev) => (prev === 'chat' ? 'code' : prev));
        }
        break;
      }
      case 'edit': {
        const current = filesRef.current[event.path];
        if (current !== undefined && current.includes(event.old)) {
          const updated = current.replace(event.old, event.new);
          const next = { ...filesRef.current, [event.path]: updated };
          filesRef.current = next;
          setFiles(next);
          bridge?.stage(event.path, updated);
        }
        break;
      }
      case 'command':
        if (/\brun (dev|start|preview|serve)\b/.test(event.command)) {
          serverCmdRef.current = event.command;
        }
        void bridge?.runCommand(event.command);
        break;
      case 'error':
        setError(event.message);
        setPhase('error');
        break;
      case 'done':
        setPhase((prev) => (prev === 'running' ? 'done' : prev));
        break;
    }
  }, []);

  const sendRef = useRef<(text: string, opts?: { internal?: boolean; label?: string }) => void>(
    () => {},
  );

  const send = useCallback(
    async (text: string, opts?: { internal?: boolean; label?: string }) => {
      const message = text.trim();
      if (!message || busyRef.current) return;
      busyRef.current = true;
      if (!opts?.internal) {
        fixCountRef.current = 0;
        failuresRef.current = [];
        restoreModeRef.current = false;
      }

      const display = opts?.label ?? message;
      const history: LlmMessage[] = messagesRef.current
        .filter((m) => m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      const nextMessages = [
        ...messagesRef.current,
        { role: 'user' as const, content: display },
        { role: 'assistant' as const, content: '' },
      ];
      messagesRef.current = nextMessages;
      setMessages(nextMessages);

      if (Object.keys(filesRef.current).length === 0) {
        setTerminal([]);
        setPreviewUrl(null);
        previewPendingRef.current = false;
        setActiveFile(null);
      }
      setPlan([]);
      setError(null);
      setPhase('running');

      const controller = new AbortController();
      abortRef.current = controller;
      let turnCompleted = false;

      try {
        const response = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, history, files: filesRef.current }),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          throw new Error(`Request failed (${response.status})`);
        }
        setMode(
          response.headers.get('X-OpenForge-LLM') === 'anthropic'
            ? 'anthropic'
            : response.headers.get('X-OpenForge-LLM') === 'openrouter'
              ? 'openrouter'
              : response.headers.get('X-OpenForge-LLM') === 'apinex'
                ? 'apinex'
                : response.headers.get('X-OpenForge-LLM') === 'openai'
                  ? 'openai'
                  : 'stub',
        );

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';
          for (const part of parts) {
            const line = part.trim();
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') continue;
            try {
              applyEvent(JSON.parse(data) as AgentEvent);
            } catch {
              // ignore malformed frames
            }
          }
        }
        setPhase((prev) => (prev === 'running' ? 'done' : prev));
        turnCompleted = true;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setPhase((prev) => (prev === 'running' ? 'idle' : prev));
        } else {
          const errMsg = err instanceof Error ? err.message : String(err);
          setError(errMsg);
          setPhase('error');
        }
      } finally {
        busyRef.current = false;
        abortRef.current = null;
      }

      if (turnCompleted) maybeAutoFix();
    },
    [applyEvent, maybeAutoFix],
  );

  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) return;
    bridge.events = {
      onOutput: (text) => {
        const cur = currentCmdRef.current;
        if (cur) {
          cur.tail = (cur.tail + text).slice(-4000);
          if (!cur.detected && ERROR_RE.test(cur.tail)) {
            cur.detected = true;
            if (containerStateRef.current !== 'unavailable') {
              failuresRef.current.push({ command: cur.command, output: cur.tail });
              maybeAutoFix();
            }
          }
        }
        let display = text;
        if (pendingCrRef.current) {
          display = `\r${display}`;
          pendingCrRef.current = false;
        }
        if (display.endsWith('\r')) {
          pendingCrRef.current = true;
          display = display.slice(0, -1);
        }
        setTerminal((prev) => appendOutputChunk(prev, display));
      },
      onCommandStart: (command) => {
        currentCmdRef.current = { command, tail: '', detected: false };
        setCmdActive(true);
        setTerminal((prev) => pushLine(prev, { text: `$ ${command}`, tone: 'cmd' }));
      },
      onCommandExit: (command, code) => {
        const cur = currentCmdRef.current;
        const isServer = /\brun (dev|start|preview|serve)\b/.test(command);
        if (code !== 0) {
          if (!cur?.detected && containerStateRef.current !== 'unavailable') {
            failuresRef.current.push({ command, output: cur?.tail ?? '' });
          }
          setTerminal((prev) => pushLine(prev, { text: `✗ exit code ${code}`, tone: 'err' }));
          if (isServer) {
            setPreviewUrl(null);
            previewPendingRef.current = false;
            if (restoreModeRef.current) {
              setPhase((prev) => (prev === 'done' ? 'idle' : prev));
            }
          }
        }
        currentCmdRef.current = null;
        setCmdActive(false);
        maybeAutoFix();
        if (restoreModeRef.current && isServer) restoreModeRef.current = false;
      },
      onServerReady: (_port, url) => {
        setPreviewUrl(url);
        setMobileTab((prev) => (prev === 'chat' || prev === 'code' ? 'preview' : prev));
        setTerminal((prev) => pushLine(prev, { text: `➜ server ready → ${url}`, tone: 'info' }));
      },
      onRuntimeError: (detail) => {
        if (containerStateRef.current !== 'unavailable') {
          failuresRef.current.push({ command: 'preview runtime error', output: detail });
          maybeAutoFix();
        }
      },
      onStateChange: (state) => {
        containerStateRef.current = state;
      },
    };
    const isolatedNow = window.crossOriginIsolated;
    setIsolated(isolatedNow);
    if (isolatedNow) bridge.preboot();
    else {
      setTerminal((prev) =>
        pushLine(prev, {
          text: '⚠ not cross-origin isolated — WebContainer disabled (COOP/COEP headers)',
          tone: 'err',
        }),
      );
    }
    return () => {
      bridge.events = {};
    };
  }, [maybeAutoFix]);

  useEffect(() => {
    if (restoredOnceRef.current) return;
    restoredOnceRef.current = true;

    const bridge = bridgeRef.current;
    let restored: PersistedStudio | null = null;
    try {
      const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
      if (raw) restored = parsePersistedStudio(raw);
    } catch {
      restored = null;
    }

    if (restored && bridge) {
      const count = Object.keys(restored.files).length;
      const isolatedNow = window.crossOriginIsolated;
      const willRestart = restored.previewRunning && isolatedNow;

      filesRef.current = restored.files;
      messagesRef.current = restored.messages;
      serverCmdRef.current = restored.serverCommand;
      previewPendingRef.current = restored.previewRunning;
      setFiles(restored.files);
      setMessages(restored.messages);
      setPlan(restored.plan);
      setActiveFile(restored.activeFile);
      setMode(restored.mode);
      setError(restored.error);
      setMobileTab(restored.mobileTab);
      let restoredPhase = restored.phase;
      if (restoredPhase === 'done' && !isolatedNow) restoredPhase = 'idle';
      setPhase(restoredPhase);

      let lines = restored.terminal;
      lines = pushLine(lines, {
        text: `[openforge] restored ${count} file${count === 1 ? '' : 's'} from the last session`,
        tone: 'info',
      });
      if (willRestart) {
        lines = pushLine(lines, {
          text: `[openforge] restarting preview → npm install && ${restored.serverCommand ?? 'npm run dev'}`,
          tone: 'info',
        });
      }
      setTerminal((prev) => [...lines, ...prev]);

      for (const [path, content] of Object.entries(restored.files)) {
        bridge.stage(path, content);
      }
      if (willRestart) {
        const cmd = restored.serverCommand ?? 'npm run dev';
        restoreModeRef.current = true;
        void bridge
          .runCommand('npm install')
          .catch(() => undefined)
          .then(() => bridge.runCommand(cmd))
          .catch(() => {});
      }
    }

    setHydrated(true);
  }, []);

  const statusInfo =
    phase === 'running'
      ? { label: 'Building…', className: 'text-amber-400' }
      : phase === 'error'
        ? { label: 'Error', className: 'text-red-400' }
        : phase === 'done' && previewUrl
          ? { label: 'Live', className: 'text-emerald-400' }
          : phase === 'done' && cmdActive
            ? { label: 'Working…', className: 'text-amber-400' }
            : phase === 'done'
              ? { label: 'Done', className: 'text-emerald-400' }
              : { label: 'Ready', className: 'text-emerald-400' };

  return (
    <div
      className={`flex h-dvh flex-col overflow-hidden bg-zinc-950 text-zinc-200 ${
        studioTheme === 'light' ? 'studio-light' : 'studio-dark'
      }`}
    >
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-zinc-800 px-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Link
            href="/"
            className="flex shrink-0 items-center transition hover:opacity-70"
            aria-label="OpenForge home"
          >
            <Image
              src="/logo-full.png"
              alt="OpenForge"
              width={112}
              height={37}
              className="h-6 w-auto sm:h-7"
            />
          </Link>
          <span className="hidden truncate text-xs text-zinc-500 md:inline">
            type, build, and explore with AI
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs sm:gap-3">
          {mode && (
            <span className="hidden max-w-[10rem] truncate rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-zinc-400 sm:inline">
              {mode === 'anthropic'
                ? 'Live · Claude'
                : mode === 'openai'
                  ? 'Live · OpenAI'
                  : mode === 'openrouter'
                    ? 'Live · OpenRouter'
                    : mode === 'apinex'
                      ? 'Live · APInex'
                      : 'Demo mode · no API key'}
            </span>
          )}
          <span
            className={`whitespace-nowrap font-medium ${statusInfo.className}`}
            title={statusInfo.label}
          >
            {statusInfo.label}
          </span>
          <button
            type="button"
            onClick={downloadProject}
            disabled={zipping || Object.keys(files).length === 0}
            title={
              Object.keys(files).length === 0
                ? 'Build an app first to download it'
                : 'Download project as ZIP'
            }
            aria-label="Download project as ZIP"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:border-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {zipping ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            title={studioTheme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label={studioTheme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:border-zinc-700 hover:text-white"
          >
            {studioTheme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
          </button>
          <StudioAccount />
        </div>
      </header>

      {isolated === false && (
        <div className="shrink-0 border-b border-amber-900/60 bg-amber-950/50 px-3 py-1.5 text-center text-[11px] leading-snug text-amber-300 sm:px-4 sm:text-[11.5px]">
          Cross-origin isolation is off — WebContainer can&apos;t boot until COOP/COEP headers
          are served.
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[21rem_minmax(0,1fr)_minmax(0,1fr)]">
        <ChatPanel
          messages={messages}
          plan={plan}
          phase={phase}
          error={error}
          onSend={send}
          onStop={stop}
          hiddenOnMobile={mobileTab !== 'chat'}
        />
        <EditorPanel
          files={files}
          activeFile={activeFile}
          onSelect={setActiveFile}
          phase={phase}
          hiddenOnMobile={mobileTab !== 'code'}
        />
        <PreviewPanel
          phase={phase}
          terminal={terminal}
          previewUrl={previewUrl}
          isolated={isolated}
          hiddenOnMobile={mobileTab !== 'preview'}
        />
      </div>

      <nav
        aria-label="Studio panels"
        className="grid shrink-0 grid-cols-3 border-t border-zinc-800 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {(
          [
            { key: 'chat', label: 'Chat', icon: MessageSquare },
            { key: 'code', label: 'Code', icon: Code2 },
            { key: 'preview', label: 'Preview', icon: MonitorPlay },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMobileTab(tab.key)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition ${
                active
                  ? 'bg-indigo-500/10 text-indigo-300'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon size={16} />
              {tab.label}
              {tab.key === 'chat' && phase === 'running' && (
                <span className="absolute top-1.5 right-[calc(50%-1.1rem)] h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
              )}
              {tab.key === 'preview' && previewUrl && (
                <span className="absolute top-1.5 right-[calc(50%-1.1rem)] h-1.5 w-1.5 rounded-full bg-emerald-400" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
