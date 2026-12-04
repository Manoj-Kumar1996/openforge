import type { LlmClient, LlmRequest } from './llm';

export const DEMO_SCRIPT = `<message>I'll build a polished Pomodoro timer with task tracking and session stats.</message>
<plan>
  <step>Scaffold Vite + React + Tailwind project</step>
  <step>Build the Pomodoro timer UI</step>
  <step>Install dependencies and start dev server</step>
</plan>
<step index="0" status="active"/>
<file path="package.json" action="write">
{
  "name": "pomodoro-timer",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^6.0.0",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.9.0",
    "vite": "^8.0.0"
  }
}
</file>
<file path="vite.config.ts" action="write">
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
</file>
<file path="index.html" action="write">
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Pomodoro Timer</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
</file>
<file path="tsconfig.json" action="write">
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}
</file>
<file path="src/index.css" action="write">
@import "tailwindcss";

body {
  @apply min-h-screen bg-zinc-950 text-zinc-100 antialiased;
}
</file>
<file path="src/main.tsx" action="write">
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
</file>
<step index="0" status="done">6 files created</step>
<step index="1" status="active"/>
<file path="src/App.tsx" action="write">
import { useEffect, useRef, useState } from 'react';

type Mode = 'focus' | 'short' | 'long';
type Task = { id: number; text: string; done: boolean };

const DURATIONS: Record<Mode, number> = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
};

const MODE_LABELS: Record<Mode, string> = {
  focus: 'Focus',
  short: 'Short break',
  long: 'Long break',
};

export default function App() {
  const [mode, setMode] = useState<Mode>('focus');
  const [secondsLeft, setSecondsLeft] = useState(DURATIONS.focus);
  const [running, setRunning] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [draft, setDraft] = useState('');
  const [sessions, setSessions] = useState(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s > 1) return s - 1;
        setRunning(false);
        setSessions((n) => n + 1);
        return 0;
      });
    }, 1000);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    };
  }, [running]);

  function selectMode(next: Mode) {
    setMode(next);
    setRunning(false);
    setSecondsLeft(DURATIONS[next]);
  }

  function addTask(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setTasks((prev) => [...prev, { id: Date.now(), text, done: false }]);
    setDraft('');
  }

  function toggleTask(id: number) {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    );
  }

  const total = DURATIONS[mode];
  const progress = total === 0 ? 0 : 1 - secondsLeft / total;
  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');
  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-950 to-indigo-950 px-4 py-10">
      <main className="mx-auto flex max-w-md flex-col items-center gap-6">
        <header className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-white">Pomodoro</h1>
          <p className="mt-1 text-sm text-zinc-400">Stay on one thing at a time.</p>
        </header>

        <div className="flex gap-1 rounded-full bg-zinc-900 p-1 ring-1 ring-zinc-800">
          {(Object.keys(DURATIONS) as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => selectMode(m)}
              className={
                mode === m
                  ? 'rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow'
                  : 'rounded-full px-4 py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200'
              }
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>

        <div className="relative flex h-64 w-64 items-center justify-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="46" fill="none" strokeWidth="6" stroke="#27272a" />
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              stroke="#6366f1"
              strokeDasharray={2 * Math.PI * 46}
              strokeDashoffset={2 * Math.PI * 46 * (1 - progress)}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear"
            />
          </svg>
          <div className="text-center">
            <div className="font-mono text-6xl font-bold tabular-nums text-white">
              {minutes}:{seconds}
            </div>
            <div className="mt-1 text-xs uppercase tracking-widest text-zinc-500">
              {running ? 'running' : 'paused'}
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => setRunning((r) => !r)}
            className="rounded-xl bg-indigo-600 px-8 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 active:scale-95"
          >
            {running ? 'Pause' : secondsLeft === DURATIONS[mode] ? 'Start' : 'Resume'}
          </button>
          <button
            onClick={() => {
              setRunning(false);
              setSecondsLeft(DURATIONS[mode]);
            }}
            className="rounded-xl bg-zinc-900 px-6 py-3 text-sm font-semibold text-zinc-300 ring-1 ring-zinc-800 transition hover:bg-zinc-800 active:scale-95"
          >
            Reset
          </button>
        </div>

        <section className="w-full rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-200">Tasks</h2>
            <span className="text-xs text-zinc-500">
              {doneCount}/{tasks.length} done · {sessions} sessions
            </span>
          </div>
          <form onSubmit={addTask} className="flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add a task for this session…"
              className="flex-1 rounded-lg bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 ring-1 ring-zinc-800 focus:outline-none focus:ring-indigo-500"
            />
            <button className="rounded-lg bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-700">
              Add
            </button>
          </form>
          <ul className="mt-3 space-y-1">
            {tasks.length === 0 && (
              <li className="py-2 text-center text-xs text-zinc-600">
                No tasks yet — add one above.
              </li>
            )}
            {tasks.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => toggleTask(t.id)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-zinc-300 hover:bg-zinc-800/60"
                >
                  <span
                    className={
                      t.done
                        ? 'flex h-4 w-4 items-center justify-center rounded bg-indigo-600 text-[10px] text-white'
                        : 'h-4 w-4 rounded border border-zinc-600'
                    }
                  >
                    {t.done ? '✓' : ''}
                  </span>
                  <span className={t.done ? 'line-through text-zinc-500' : ''}>{t.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
</file>
<step index="1" status="done">Timer, modes, tasks and stats complete</step>
<step index="2" status="active"/>
<command>npm install</command>
<command>npm run dev</command>
<step index="2" status="done">Dev server running on localhost:5173</step>
<message>Your Pomodoro timer is ready — start a focus session, add tasks, and watch the ring fill up.</message>
<done/>
`;

const BROKEN_IMPORT = "import { tick } from './missing-module';";

export const BROKEN_SCRIPT = DEMO_SCRIPT.replace(
  '<file path="src/App.tsx" action="write">\nimport { useEffect',
  `<file path="src/App.tsx" action="write">\n${BROKEN_IMPORT}\nimport { useEffect`,
).replace(
  'export default function App() {',
  'export default function App() {\n  void tick;',
);

export const FIX_SCRIPT = `<message>The import from './missing-module' does not exist — removing it.</message>
<plan>
  <step>Repair the broken import in src/App.tsx</step>
</plan>
<step index="0" status="active"/>
<edit path="src/App.tsx"><old>${BROKEN_IMPORT}
import { useEffect, useRef, useState } from 'react';</old><new>import { useEffect, useRef, useState } from 'react';</new></edit>
<edit path="src/App.tsx"><old>export default function App() {
  void tick;</old><new>export default function App() {</new></edit>
<step index="0" status="done">Broken import removed</step>
<message>Fixed. The dev server should recover on its own now.</message>
<done/>
`;
