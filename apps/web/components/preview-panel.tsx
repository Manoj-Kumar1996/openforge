'use client';

import { Maximize2, Monitor, Smartphone, Tablet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Phase, TermLine } from './workspace';

type ViewportKey = 'mobile' | 'tablet' | 'desktop' | 'full' | 'custom';

const VIEWPORTS: { key: ViewportKey; label: string; icon: typeof Monitor; width: number | null }[] = [
  { key: 'mobile', label: 'Mobile (390px)', icon: Smartphone, width: 390 },
  { key: 'tablet', label: 'Tablet (768px)', icon: Tablet, width: 768 },
  { key: 'desktop', label: 'Desktop (1280px)', icon: Monitor, width: 1280 },
  { key: 'full', label: 'Fill panel', icon: Maximize2, width: null },
];

interface PreviewPanelProps {
  phase: Phase;
  terminal: TermLine[];
  previewUrl: string | null;
  isolated: boolean | null;
  hiddenOnMobile?: boolean;
}

const TONE_CLASS: Record<TermLine['tone'], string> = {
  cmd: 'text-emerald-400/90',
  out: 'text-zinc-400',
  err: 'text-red-400/90',
  info: 'text-indigo-400/90',
};

export default function PreviewPanel({
  phase,
  terminal,
  previewUrl,
  isolated,
  hiddenOnMobile = false,
}: PreviewPanelProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const frameAreaRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<ViewportKey>('full');
  const [customWidth, setCustomWidth] = useState(720);
  const [dragging, setDragging] = useState(false);
  const activeViewport = VIEWPORTS.find((v) => v.key === viewport) ?? VIEWPORTS[3];
  const constrained = viewport !== 'full';
  const widthPx = viewport === 'custom' ? customWidth : activeViewport.width;

  function clampWidth(raw: number) {
    const area = frameAreaRef.current;
    const max = area ? area.clientWidth : raw;
    return Math.round(Math.min(Math.max(raw, 240), max));
  }

  function handleDragStart(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const area = frameAreaRef.current;
    if (area) setCustomWidth(clampWidth(event.clientX - area.getBoundingClientRect().left));
    setViewport('custom');
    setDragging(true);
  }

  function handleDragMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    const area = frameAreaRef.current;
    if (!area) return;
    setCustomWidth(clampWidth(event.clientX - area.getBoundingClientRect().left));
  }

  function handleDragEnd(event: React.PointerEvent<HTMLDivElement>) {
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }


  useEffect(() => {
    const el = terminalRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [terminal]);

  return (
    <section
      className={`${
        hiddenOnMobile ? 'hidden' : 'flex'
      } min-h-0 min-w-0 flex-col border-zinc-800 bg-zinc-950 lg:flex lg:border-l`}
    >
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-zinc-800 px-3">
        <span className="flex shrink-0 items-center gap-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
          <Monitor size={12} className="text-violet-400" />
          Live Preview
        </span>
        <div className="flex items-center gap-1.5">
          <span className="hidden text-[11px] tabular-nums text-zinc-600 lg:inline">
            {viewport === 'custom' ? 'custom · ' : ''}
            {widthPx ? `${widthPx}px` : 'auto'}
          </span>
          {VIEWPORTS.map((vp) => {
            const Icon = vp.icon;
            const active = vp.key === viewport;
            return (
              <button
                key={vp.key}
                type="button"
                onClick={() => setViewport(vp.key)}
                title={vp.label}
                aria-label={vp.label}
                aria-pressed={active}
                className={`flex h-6 w-6 items-center justify-center rounded-md border transition ${
                  active
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                    : 'border-zinc-800 text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Icon size={12} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-9 shrink-0 items-center gap-2 border-b border-zinc-800 bg-zinc-900/60 px-3">
          <span className="flex shrink-0 gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          </span>
          <div className="flex h-5 min-w-0 flex-1 items-center overflow-hidden rounded bg-zinc-950 px-2 font-mono text-[10.5px] text-zinc-500 ring-1 ring-zinc-800">
            <span className="truncate">{previewUrl ?? 'http://localhost:5173'}</span>
          </div>
        </div>

        <div
          ref={frameAreaRef}
          className="relative flex min-h-0 flex-1 justify-center overflow-hidden bg-zinc-900/30"
        >
          <div
            className={`relative h-full ${
              constrained ? 'border-x border-zinc-800 shadow-2xl' : 'w-full'
            } ${dragging ? 'transition-none' : 'transition-all duration-300 ease-out'}`}
            style={widthPx ? { width: `${widthPx}px`, maxWidth: '100%' } : undefined}
          >
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Drag to resize the preview"
              title="Drag to resize · double-click to fill panel"
              onPointerDown={handleDragStart}
              onPointerMove={handleDragMove}
              onPointerUp={handleDragEnd}
              onPointerCancel={handleDragEnd}
              onDoubleClick={() => setViewport('full')}
              style={{ touchAction: 'none' }}
              className={`absolute top-0 right-0 z-10 hidden h-full w-2 cursor-ew-resize items-center justify-center md:flex ${
                dragging ? 'bg-[#c3f53c]/70' : 'hover:bg-[#c3f53c]/50'
              }`}
            >
              <span className="h-9 w-0.5 rounded-full bg-black/30" />
            </div>

            {previewUrl ? (
              <iframe
                key={previewUrl}
                src={previewUrl}
                title="Live app preview"
                className="absolute inset-0 h-full w-full border-0 bg-white"
                sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads"
                allow="cross-origin-isolated"
              />
            ) : (
            <div className="relative flex h-full items-center justify-center p-6">
              <div aria-hidden className="neon-halo" />
              <div className="max-w-xs text-center">
                {phase === 'running' || phase === 'done' ? (
                  <>
                    <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
                    <p className="text-sm font-medium text-zinc-300">
                      {phase === 'running' ? 'Building your app…' : 'Starting dev server…'}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                      Files are mounting into the browser sandbox — the preview appears the
                      moment Vite reports ready.
                    </p>
                  </>
                ) : isolated === false ? (
                  <>
                    <p className="text-sm font-medium text-zinc-300">Preview unavailable</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                      The page must be cross-origin isolated (COOP/COEP) before WebContainers
                      can run.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-lg ring-1 ring-zinc-800">
                      ⚡
                    </div>
                    <p className="text-sm font-medium text-zinc-300">
                      Ask for an app to see it live
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                      WebContainers boots a real Node.js runtime in this tab — the app you
                      build runs here, with hot reload, no cloud sandbox.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
          </div>
        </div>

        <div className="h-36 shrink-0 border-t border-zinc-800 bg-black/30 sm:h-44">
          <div className="flex h-7 items-center justify-between border-b border-zinc-800/70 px-3 font-mono text-[10.5px] tracking-wide text-zinc-500">
            <span>&gt;_ TERMINAL</span>
            {previewUrl && <span className="text-emerald-500/80">● server live</span>}
          </div>
          <div
            ref={terminalRef}
            className="h-[calc(100%-1.75rem)] overflow-y-auto px-3 py-2 font-mono text-[11.5px] leading-relaxed"
          >
            {terminal.length === 0 ? (
              <div className="text-zinc-700">Waiting for commands…</div>
            ) : (
              terminal.map((line, i) => (
                <div key={i} className={`whitespace-pre-wrap break-all ${TONE_CLASS[line.tone]}`}>
                  {line.text}
                </div>
              ))
            )}
            {phase === 'running' && (
              <span className="inline-block h-3.5 w-1.5 animate-pulse bg-emerald-400/80 align-middle" />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
