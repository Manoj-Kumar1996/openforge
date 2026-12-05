<p align="center">
  <img src="opneforge-logo/Openforge%20Purple%20Gradient%20Logo.png" alt="OpenForge" width="420" />
</p>

<h1 align="center">OpenForge</h1>

<p align="center">
  <strong>Type an idea → get a working web app.</strong><br />
  AI plans, writes, installs, and runs your project live in the browser.
</p>

<p align="center">
  <a href="https://openforge-murex.vercel.app"><img src="https://img.shields.io/badge/Live-Vercel-8b5cf6?style=flat-square&logo=vercel" alt="Live on Vercel" /></a>
  <a href="https://github.com/Manoj-Kumar1996/openforge"><img src="https://img.shields.io/badge/GitHub-OpenForge-07070f?style=flat-square&logo=github" alt="GitHub" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/Supabase-Auth-3fcf8e?style=flat-square&logo=supabase" alt="Supabase" />
  <img src="https://img.shields.io/badge/WebContainer-Browser-ffd166?style=flat-square" alt="WebContainer" />
</p>

---

## What is OpenForge?

OpenForge is an **AI software studio** that turns a short description into a real Vite + React app — planned, written, installed, and previewed entirely in your browser (WebContainer). No local setup, no cloud sandbox.

| | |
|---|---|
| **Idea → app** | Describe what you want; the agent plans and builds it |
| **Real code** | Editable Vite + React + TypeScript files you can download |
| **Live preview** | Dev server + preview run in-tab via WebContainer |
| **Self-healing** | Type/terminal errors are fed back to the model (up to 3 repair rounds) |
| **Chat + plan + files** | Streaming chat, build plan, file tree, and terminal in one workspace |
| **Bring your own key** | Anthropic or OpenRouter (server-side); no key → scripted demo mode |

**Models:** Claude · OpenRouter · Demo  
**Deployed at:** [openforge-murex.vercel.app](https://openforge-murex.vercel.app)

---

## Demo

<p align="center">
  <img src="OpenForge%20Neon%20Developer%20Workspace.png" alt="OpenForge Studio workspace" width="900" />
</p>

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | **Next.js 16** (App Router, `proxy.ts`) |
| UI | **React 19** · **Tailwind CSS 4** · lucide-react |
| Auth | **Supabase** (`@supabase/ssr`) — email + Google OAuth |
| AI | `@openforge/agent` — Anthropic SDK / OpenRouter |
| Runtime | **WebContainer API** (cross-origin isolated `/studio`) |
| Monorepo | **pnpm** + **Turborepo** |
| Hosting | **Vercel** |

---

## Project structure

```
openforge/
├── apps/
│   └── web/                 # Next.js site (landing, auth, studio)
│       ├── app/             # Routes: /, /login, /register, /studio, /auth/callback
│       ├── components/      # UI (site header, workspace, chat, editor, preview)
│       ├── lib/             # Auth, Supabase clients, container bridge
│       └── public/          # Favicon set, logos
├── packages/
│   └── agent/               # Shared agent core (plan, LLM, parser, demo script)
│       ├── src/
│       └── test/            # Vitest
├── opneforge-logo/          # Brand assets (favicon pack + full logo)
├── vercel.json              # Monorepo deploy config
└── turbo.json               # Task pipeline
```

---

## Getting started

### Prerequisites

- **Node 24** · **pnpm 12**
- Supabase project (for auth)
- Optional: Anthropic or OpenRouter API key

### Setup

```bash
git clone https://github.com/Manoj-Kumar1996/openforge.git
cd openforge
pnpm install
```

Create `apps/web/.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
# optional — enables live LLM instead of demo mode
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=...
```

### Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Start web dev server → http://localhost:3000 |
| `pnpm build` | Production build (all packages) |
| `pnpm test` | Run tests (e.g. `packages/agent`) |
| `pnpm --filter @openforge/web dev` | Only the web app |

---

## Auth (Supabase)

1. Dashboard → **Authentication → URL Configuration**
   - **Site URL:** `https://openforge-murex.vercel.app`
   - **Redirect URLs:** `https://openforge-murex.vercel.app/**`
2. Enable **Google** provider (Client ID + secret from Google Cloud).
3. In Google Cloud OAuth client:
   - **Authorized redirect URI:** `https://<project-ref>.supabase.co/auth/v1/callback`
   - **Authorized JavaScript origins:** `https://openforge-murex.vercel.app`

Email confirmation is on by default (`mailer_autoconfirm: false`).

---

## Deploy (Vercel)

- Root Directory: monorepo root (`vercel.json` → build `apps/web`, output `apps/web/.next`)
- Env vars required in **Production** (and Preview if you use previews):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `OPENROUTER_API_KEY` (optional)

Push to `main` to deploy.

---

## Workspace notes

- **`/studio` only** sends `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` so WebContainer can boot; auth pages stay non-isolated so OAuth works.
- Proxy (`proxy.ts`) guards `/studio` and redirects logged-in users off `/login` / `/register`.

---

## License

All rights reserved by the author unless otherwise noted.
