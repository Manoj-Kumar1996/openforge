import {
  ArrowDown,
  ArrowUpRight,
  FileCode2,
  KeyRound,
  MessagesSquare,
  MonitorPlay,
  Sparkles,
  Terminal,
  Wand2,
} from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import Reveal from '../components/reveal';

const SITE_URL = 'https://openforge-murex.vercel.app';

export const metadata: Metadata = {
  title: 'OpenForge — AI Software Studio | Type an Idea, Get a Working App',
  description:
    'OpenForge is an open AI software studio. Describe an app in plain English — AI plans, writes, installs, and runs it live in your browser with WebContainer. No setup.',
  alternates: { canonical: '/' },
  openGraph: {
    url: '/',
    title: 'OpenForge — AI Software Studio',
    description:
      'Type an idea, get a working web app. AI plans, writes, installs, and runs your project live in the browser.',
    images: [{ url: '/logo-full.png', width: 2172, height: 724, alt: 'OpenForge' }],
  },
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: 'OpenForge',
      description:
        'Type an idea, get a working web app. AI plans, writes, installs, and runs your project live in the browser.',
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/studio` },
        'query-input': 'required name=query',
      },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'OpenForge',
      url: `${SITE_URL}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/logo-full.png`,
        width: 2172,
        height: 724,
      },
      founder: {
        '@type': 'Person',
        name: 'Manoj Kumar',
        url: 'https://manoj-profile-ebon.vercel.app',
      },
      sameAs: [
        'https://github.com/Manoj-Kumar1996/openforge',
        'https://manoj-profile-ebon.vercel.app',
        'https://linkedin.com/in/manoj-kumar-b0a602197',
      ],
    },
    {
      '@type': 'SoftwareApplication',
      name: 'OpenForge',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web',
      url: `${SITE_URL}/`,
      image: `${SITE_URL}/logo-full.png`,
      description:
        'AI software studio that turns ideas into working web apps — planned, written, installed, and previewed in the browser.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      author: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What is OpenForge?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'OpenForge is an AI software studio. You type an idea in plain English and it plans, writes, installs, and runs a real web app live in your browser.',
          },
        },
        {
          '@type': 'Question',
          name: 'Do I need to install anything?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No. OpenForge runs entirely in the browser using WebContainer — no local Node.js, no cloud sandbox setup, no copy-paste.',
          },
        },
        {
          '@type': 'Question',
          name: 'Which AI models does OpenForge support?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'You can bring your own Anthropic or OpenRouter API key. Without a key, a scripted demo mode still works.',
          },
        },
      ],
    },
  ],
} as const;

const NAV = [
  { label: 'Studio', href: '/studio' },
  { label: 'Login', href: '/login' },
  { label: 'Register', href: '/register' },
];

const STATS = [
  { label: 'FOUNDED', value: 'Open source, 2026' },
  { label: 'MODELS', value: 'Claude · OpenRouter · Demo' },
  { label: 'OUTPUT', value: 'Vite + React + Tailwind' },
  { label: 'SANDBOX', value: 'WebContainer, no cloud' },
];

const SERVICES = [
  'Idea to app',
  'AI planning',
  'Code generation',
  'Live preview',
  'In-browser terminal',
  'Self-healing builds',
  'File tree view',
  'Zero setup',
];

const REASONS = [
  {
    n: '01',
    icon: Wand2,
    title: 'Type, don’t configure',
    body: 'No boilerplate, no scaffolding, no dev-ops. Describe the app and the build starts immediately.',
  },
  {
    n: '02',
    icon: FileCode2,
    title: 'Real code, not mocks',
    body: 'Every file is written to a real Vite + React + TypeScript project you can read, copy and keep.',
  },
  {
    n: '03',
    icon: MonitorPlay,
    title: 'Runs in your browser',
    body: 'A WebContainer boots Node.js in the tab — install, dev server and preview all happen locally.',
  },
  {
    n: '04',
    icon: Terminal,
    title: 'It fixes itself',
    body: 'TypeScript and terminal errors are sent straight back to the model, up to three automatic repair rounds.',
  },
  {
    n: '05',
    icon: KeyRound,
    title: 'Bring your own model',
    body: 'Anthropic or OpenRouter keys are read server-side — no key? The scripted demo mode still works.',
  },
  {
    n: '06',
    icon: MessagesSquare,
    title: 'Chat, plan, watch',
    body: 'A live build plan, streaming chat, file tree and terminal sit side by side in one workspace.',
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#07070f] text-[#eceef7]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <div
        aria-hidden
        className="anim-glow pointer-events-none absolute -top-40 left-1/2 h-[32rem] w-[32rem] -translate-x-1/2 rounded-full bg-[#a78bfa]/35 blur-[130px]"
      />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#07070f]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link
            href="/"
            className="flex shrink-0 items-center transition hover:opacity-70"
            aria-label="OpenForge home"
          >
            <Image
              src="/logo-full.png"
              alt="OpenForge — AI Software Studio"
              width={148}
              height={49}
              priority
              className="h-8 w-auto sm:h-9"
            />
          </Link>

          <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] p-1 shadow-sm sm:flex">
            <Link
              href="/studio"
              className="rounded-full bg-[#141428] px-4 py-1.5 text-sm font-medium text-white transition hover:scale-105"
            >
              Studio
            </Link>
            {NAV.slice(1).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-4 py-1.5 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-[11px] tracking-widest text-zinc-500 uppercase md:flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#a78bfa]" />
              Live · OpenRouter
            </span>
            <Link
              href="/register"
              className="group flex items-center gap-1.5 rounded-full bg-[#141428] px-4 py-2 text-sm font-medium text-white shadow-md shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#1d1d38] hover:shadow-lg hover:shadow-black/20"
            >
              Start building
              <ArrowUpRight size={15} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5">
        <section className="grid gap-12 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
          <div>
            <p className="anim-fade-up flex flex-wrap items-center gap-3 text-[11px] tracking-[0.18em] text-zinc-500 uppercase">
              <span className="flex items-center gap-2">
                <Sparkles size={13} className="text-[#a78bfa]" />
                AI software studio
              </span>
              <span className="text-white/25">|</span>
              <span>Runs in your browser</span>
            </p>

            <h1
              className="anim-fade-up mt-6 text-[clamp(2.75rem,8vw,6rem)] leading-[0.92] font-semibold tracking-tight"
              style={{ animationDelay: '80ms' }}
            >
              Type an idea,
              <br />
              get a{' '}
              <span className="relative font-serif font-normal italic">
                working app
                <span className="absolute -right-3 -bottom-1 h-2.5 w-2.5 rounded-full bg-[#a78bfa]" />
              </span>
              <span className="text-[#a78bfa]">.</span>
            </h1>

            <p
              className="anim-fade-up mt-6 max-w-md text-[15px] leading-relaxed text-zinc-400"
              style={{ animationDelay: '160ms' }}
            >
              OpenForge plans, writes, installs and runs your project live — real files, real dev
              server, real preview. No setup, no copy-paste, no cloud sandbox. Nice to meet you.
            </p>

            <div
              className="anim-fade-up mt-8 flex flex-wrap items-center gap-3"
              style={{ animationDelay: '240ms' }}
            >
              <Link
                href="/studio"
                className="group flex h-12 items-center gap-2.5 rounded-full bg-gradient-to-r from-violet-600 via-violet-500 to-orange-500 px-6 text-sm font-medium text-white shadow-lg shadow-violet-900/50 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-900/60"
              >
                Open the studio
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/25 transition group-hover:translate-y-0.5 group-hover:bg-white/10">
                  <ArrowDown size={13} />
                </span>
              </Link>
              <Link
                href="/register"
                className="flex h-12 items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.05] px-6 text-sm font-medium backdrop-blur transition hover:-translate-y-0.5 hover:border-white/40 hover:bg-white/[0.06]"
              >
                Say hello <span aria-hidden>☺</span>
              </Link>
            </div>

            <p
              className="anim-fade-up mt-6 flex flex-wrap items-center gap-2 text-[11px] tracking-[0.16em] text-zinc-500 uppercase"
              style={{ animationDelay: '320ms' }}
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#a78bfa]" />
              Booking new ideas — one build slot just opened up
            </p>
          </div>

          <div className="anim-fade-up relative" style={{ animationDelay: '200ms' }}>
            <div className="rounded-[28px] border border-white/15 bg-white/[0.04] p-4 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.4)] backdrop-blur transition duration-500 hover:-translate-y-1.5 hover:shadow-[0_36px_70px_-30px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-black/15" />
                </div>
                <span className="flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-zinc-500 uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#a78bfa]" />
                  preview
                </span>
              </div>

              <div className="mt-4 rounded-2xl bg-[#141428] p-5 font-mono text-[12px] leading-relaxed text-zinc-400">
                <p>
                  <span className="text-[#a78bfa]">›</span> build a pomodoro timer with tasks
                </p>
                <p className="mt-2 text-zinc-500">plan · 6 steps</p>
                <p className="text-zinc-300">
                  <span className="text-[#a78bfa]">✓</span> src/App.tsx written
                </p>
                <p className="text-zinc-300">
                  <span className="text-[#a78bfa]">✓</span> npm install complete
                </p>
                <p className="text-zinc-300">
                  <span className="text-[#a78bfa]">✓</span> dev server ready
                </p>
                <p className="mt-2 text-[#a78bfa]">
                  live · localhost:5173<span className="anim-blink ml-0.5">▌</span>
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {['chat', 'files', 'preview'].map((label) => (
                  <div
                    key={label}
                    className="rounded-xl border border-white/10 bg-white/[0.06] py-3 text-[11px] tracking-[0.14em] text-zinc-500 uppercase transition duration-300 hover:-translate-y-0.5 hover:border-[#a78bfa] hover:text-white"
                  >
                    {label}
                  </div>
                ))}
              </div>
            </div>

            <div className="anim-float absolute -top-5 -left-5 hidden rounded-full bg-[#a78bfa] px-4 py-2 text-[11px] font-semibold tracking-widest text-black uppercase shadow-lg shadow-[#a78bfa]/40 sm:block">
              type an idea →
            </div>
          </div>
        </section>

        <Reveal>
          <section className="grid grid-cols-2 gap-6 border-t border-white/10 py-8 md:grid-cols-4">
            {STATS.map((stat, i) => (
              <div
                key={stat.label}
                className="transition duration-300 hover:-translate-y-1"
                style={{ transitionDelay: `${i * 60}ms` }}
              >
                <p className="text-[11px] tracking-[0.18em] text-zinc-500 uppercase">
                  {stat.label}
                </p>
                <p className="mt-2 text-sm font-medium">{stat.value}</p>
              </div>
            ))}
          </section>
        </Reveal>
      </main>

      <section className="overflow-hidden border-y border-white/10 bg-white/[0.05] py-4">
        <div className="animate-marquee flex w-max gap-10 whitespace-nowrap">
          {[...SERVICES, ...SERVICES].map((service, i) => (
            <span key={`${service}-${i}`} className="flex items-center gap-10 text-sm font-medium">
              {service}
              <span className="text-[#a78bfa]">✕</span>
            </span>
          ))}
        </div>
      </section>

      <main className="relative z-10 mx-auto max-w-6xl px-5">
        <section className="py-16">
          <Reveal>
            <p className="flex items-center gap-3 text-[11px] tracking-[0.18em] text-zinc-500 uppercase">
              01 — Why OpenForge <span className="h-px w-16 bg-black/20" />
            </p>

            <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_1fr]">
              <h2 className="text-[clamp(2rem,5vw,3.75rem)] leading-[0.95] font-semibold tracking-tight">
                Six good reasons
                <br />
                to say <span className="font-serif font-normal italic">hello.</span>
              </h2>
              <p className="max-w-md self-end text-sm leading-relaxed text-zinc-400">
                One belief: the best tool feels like a good conversation — warm, honest and a little
                unexpected. Build something and see.
              </p>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {REASONS.map((reason, i) => {
              const Icon = reason.icon;
              return (
                <Reveal key={reason.n} delay={i * 70}>
                  <div className="group h-full bg-[#07070f] p-6 transition duration-300 hover:-translate-y-1 hover:bg-white/[0.06]">
                    <div className="flex items-center justify-between">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] transition duration-300 group-hover:rotate-6 group-hover:border-[#a78bfa] group-hover:bg-[#a78bfa]">
                        <Icon size={16} />
                      </span>
                      <span className="font-mono text-[11px] tracking-widest text-zinc-500">
                        {reason.n}
                      </span>
                    </div>
                    <h3 className="mt-6 text-lg font-semibold tracking-tight">{reason.title}</h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-zinc-400">{reason.body}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        <Reveal>
          <section className="flex flex-col items-start gap-6 border-t border-white/10 py-16 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="text-[clamp(2.25rem,6vw,4.5rem)] leading-[0.95] font-semibold tracking-tight">
              Ready? Say <span className="font-serif font-normal italic">hello.</span>
            </h2>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/register"
                className="group flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-violet-500 to-orange-500 px-6 text-sm font-medium text-white shadow-lg shadow-violet-900/50 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-900/60"
              >
                Create an account
                <ArrowUpRight
                  size={15}
                  className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
              <Link
                href="/login"
                className="flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-6 text-sm font-medium transition hover:-translate-y-0.5 hover:border-white/40 hover:bg-white/[0.06]"
              >
                <ArrowDown size={15} />
                Log in
              </Link>
            </div>
          </section>
        </Reveal>
      </main>

      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Image
                src="/logo-full.png"
                alt="OpenForge"
                width={160}
                height={53}
                className="h-10 w-auto opacity-90"
              />
              <span className="hidden text-[11px] tracking-[0.16em] text-zinc-500 uppercase sm:inline">
                openforge<span className="text-[#a78bfa]">.</span> — type an idea, get a working app
              </span>
            </div>
            <span className="text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
              Built with Next.js · WebContainer
            </span>
          </div>

          <div className="flex flex-col gap-3 border-t border-white/10 pt-5 text-[12px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
            <p className="leading-relaxed">
              Designed &amp; built by{' '}
              <a
                href="https://manoj-profile-ebon.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#a78bfa] transition hover:text-white"
              >
                Manoj Kumar
              </a>{' '}
              — full-stack developer (PHP/Laravel · React · Next.js · SEO).
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a
                href="https://manoj-profile-ebon.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] tracking-[0.14em] text-zinc-500 uppercase transition hover:text-white"
              >
                Portfolio ↗
              </a>
              <a
                href="https://github.com/Manoj-Kumar1996/openforge"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] tracking-[0.14em] text-zinc-500 uppercase transition hover:text-white"
              >
                GitHub ↗
              </a>
              <a
                href="https://linkedin.com/in/manoj-kumar-b0a602197"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] tracking-[0.14em] text-zinc-500 uppercase transition hover:text-white"
              >
                LinkedIn ↗
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
