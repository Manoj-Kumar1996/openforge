# Openforge

Ek **pnpm + Turborepo monorepo** project — isme website aur uska shared logic ek hi jagah rehte hain.

---

## 📁 Project Structure

```
D:\nextjs\
├── apps\
│   └── web\              → Website (Next.js) — browser mein jo dikhti hai
│       ├── app\          → Website ke pages (home, login, etc.)
│       ├── components\   → UI widgets (buttons, cards, etc.)
│       ├── lib\          → Helper/utility code
│       └── .env.local\   → Secret keys/config (env variables)
│
├── packages\
│   └── agent\            → Reusable backend/core logic
│       ├── src\          → Source code (entry: src/index.ts)
│       └── test\         → Vitest tests
│
├── package.json          → Root scripts (dev, build, test)
├── turbo.json            → Turborepo task config
├── pnpm-workspace.yaml   → Batata hai kaunse folders packages hain
├── tsconfig.base.json    → Shared TypeScript config
└── pnpm-lock.yaml        → Dependency lock file
```

---

## 🛠️ Tech Stack

| Tool | Kaam |
|---|---|
| **pnpm** | Package manager (dependencies install karne ke liye) |
| **Turborepo** | Monorepo orchestrator (sab packages parallel mein chalata hai) |
| **Next.js 16** | Web framework (frontend + server) |
| **React 19** | UI library |
| **Tailwind CSS 4** | Styling |
| **TypeScript** | Type-safe JavaScript |
| **Vitest** | Testing framework (packages/agent ke liye) |

---

## 🚀 Commands

| Command | Kya karta hai |
|---|---|
| `pnpm dev` | Dev server start karta hai (localhost:3000) |
| `pnpm build` | Production build banata hai |
| `pnpm test` | Sab packages ke tests chalata hai |

> ⚠️ Yeh project **pnpm** ka hai — `npm run dev` chalega, lekin ideally `pnpm dev` use karo.

---

## ⚙️ `npm run dev` / `pnpm dev` Kaise Kaam Karta Hai

```
pnpm dev
    └── turbo dev                    (root package.json → "dev": "turbo dev")
            ├── apps/web → next dev  ✅ (dev script hai)
            └── packages/agent → skip❌ (sirf test script hai)
                    └── Server chalu → http://localhost:3000
```

### Step-by-step:

1. **Root `package.json`** milta hai → `"dev": "turbo dev"`
2. **Turborepo** `apps/*` aur `packages/*` scan karta hai
3. **`apps/web`** mein `"dev": "next dev"` milta hai → woh chalta hai
4. **Next.js dev server** start hota hai → **localhost:3000** ready
5. **Hot Reload ON** — file save karo, browser turant refresh

---

## 📦 Monorepo Kya Hai?

Ek hi repository mein multiple packages hona:

```
monorepo
├── app (website)
└── package (shared logic)  ← website yeh reuse karti hai
```

**Fayda:**
- Ek hi command se sab chalta hai
- Shared code likho — baar baar copy nahi karna
- Dependencies ek jagah manage hoti hain

---

## 🔗 Packages Kaise Jodte Hain

`apps/web/package.json` mein:
```json
"@openforge/agent": "workspace:*"
```
→ `workspace:*` ka matlab hai — yeh package repo ke **andar** se aayega, npm se download nahi hoga.

Usage (web mein):
```ts
import { something } from "@openforge/agent";
```

---

## 📄 Config Files

### `turbo.json`
```json
{
  "tasks": {
    "build":  { "dependsOn": ["^build"], "outputs": [".next/**"] },
    "dev":    { "cache": false, "persistent": true },
    "test":   {}
  }
}
```
- `build` → pehle dependencies build karo
- `dev` → cache off, server continuously chalta rahe

### `pnpm-workspace.yaml`
```yaml
packages:
  - apps/*
  - packages/*
```
→ Yeh batata hai kaunse folders monorepo ke packages hain.

---

## 🧪 Testing

```bash
pnpm test
```
→ Turborepo har package mein `test` script chalata hai (jaise `packages/agent` mein `vitest run`).

---

## 💡 Tips

- **Naya package banana ho** → `packages/` mein folder banao + `package.json`
- **Naya app banana ho** → `apps/` mein folder banao
- **Dependencies install** → root se `pnpm install`
- **Ek package ka dev** → `pnpm --filter @openforge/web dev`
