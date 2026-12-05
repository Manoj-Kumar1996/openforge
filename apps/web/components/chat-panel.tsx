'use client';

import { Sparkles, Wand2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChatMessage, Phase, PlanStep } from './workspace';

const PLAN_ICON: Record<PlanStep['status'], string> = {
  pending: '○',
  active: '◉',
  done: '✓',
  error: '✕',
};

const PLAN_COLOR: Record<PlanStep['status'], string> = {
  pending: 'text-zinc-500',
  active: 'text-amber-400',
  done: 'text-emerald-400',
  error: 'text-red-400',
};

interface ChatPanelProps {
  messages: ChatMessage[];
  plan: PlanStep[];
  phase: Phase;
  error: string | null;
  onSend: (text: string) => void;
  onStop: () => void;
  hiddenOnMobile?: boolean;
}

export default function ChatPanel({
  messages,
  plan,
  phase,
  error,
  onSend,
  onStop,
  hiddenOnMobile = false,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const visible = messages.filter((m) => m.content.trim().length > 0);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [visible, plan]);

  function submit() {
    if (phase === 'running' || !draft.trim()) return;
    onSend(draft);
    setDraft('');
  }

  return (
    <section
      className={`${
        hiddenOnMobile ? 'hidden' : 'flex'
      } min-h-0 flex-col border-zinc-800 lg:flex lg:border-r`}
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-zinc-800 px-3">
        <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
          <Sparkles size={12} className="text-violet-400" />
          AI Chat &amp; Planning
        </span>
        {phase === 'running' && (
          <span className="flex items-center gap-1.5 text-[11px] text-amber-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
            working
          </span>
        )}
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {visible.length === 0 && (
          <div className="relative mt-8 text-center">
            <div aria-hidden className="neon-halo" />
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-lg font-black text-white shadow-lg shadow-violet-900/60">
              O
            </div>
            <p className="text-sm font-medium text-zinc-300">What should we build?</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Describe an app in plain English — the plan, code, and live preview appear here.
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.focus()}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-violet-500 to-orange-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-violet-900/50 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-900/60"
            >
              <Wand2 size={13} />
              Start a new plan
            </button>
          </div>
        )}

        {visible.map((message, i) => (
          <div key={i} className={message.role === 'user' ? 'flex justify-end' : ''}>
            {message.role === 'user' ? (
              <div className="max-w-[90%] rounded-2xl rounded-br-md bg-indigo-600 px-3 py-2 text-[13px] leading-relaxed text-white">
                {message.content}
              </div>
            ) : (
              <div className="border-l-2 border-indigo-500/60 pl-3 text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-300">
                {message.content}
                {phase === 'running' && i === visible.length - 1 && (
                  <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-indigo-400 align-middle" />
                )}
              </div>
            )}
          </div>
        ))}

        {error && (
          <div className="rounded-lg border border-red-900/60 bg-red-950/40 px-3 py-2 text-xs leading-relaxed text-red-300">
            {error}
          </div>
        )}
      </div>

      {plan.length > 0 && (
        <div className="shrink-0 border-t border-zinc-800 px-3 py-2.5">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Build plan
          </div>
          <ul className="space-y-1">
            {plan.map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-[12.5px] leading-snug">
                <span className={`w-3.5 shrink-0 text-center ${PLAN_COLOR[step.status]}`}>
                  {PLAN_ICON[step.status]}
                </span>
                <span
                  className={
                    step.status === 'pending' ? 'text-zinc-500' : 'text-zinc-300'
                  }
                >
                  {step.text}
                  {step.status === 'active' && (
                    <span className="ml-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400 align-middle" />
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="shrink-0 border-t border-zinc-800 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:pb-3">
        {phase === 'running' ? (
          <button
            onClick={onStop}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 text-[13px] font-medium text-zinc-300 ring-1 ring-zinc-800 transition hover:bg-zinc-800"
          >
            <span className="h-2 w-2 rounded-sm bg-red-500" />
            Stop building
          </button>
        ) : (
          <div className="rounded-lg bg-zinc-900 ring-1 ring-zinc-800 focus-within:ring-indigo-500/70">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              ref={inputRef}
              rows={2}
              enterKeyHint="send"
              placeholder="Describe the app you want to build…"
              className="w-full resize-none bg-transparent px-3 pt-2.5 text-[13px] leading-relaxed text-zinc-200 placeholder-zinc-600 focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2 px-2 pb-2">
              <span className="hidden pl-1 text-[10px] text-zinc-600 sm:inline">
                Enter to send · Shift+Enter newline
              </span>
              <span className="pl-1 text-[10px] text-zinc-600 sm:hidden">Enter to send</span>
              <button
                onClick={submit}
                disabled={!draft.trim()}
                className="shrink-0 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Send
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
