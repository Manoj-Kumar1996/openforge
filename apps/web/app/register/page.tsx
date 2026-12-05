'use client';

import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import SiteHeader from '../../components/site-header';
import { loginWithGoogle, registerUser } from '../../lib/auth';
import { isSupabaseConfigured } from '../../lib/supabase/client';

const ERROR_MESSAGES: Record<string, string> = {
  config: 'Supabase is not configured yet. Add your project URL and anon key to apps/web/.env.local',
  auth: 'Sign-in failed. Try again.',
  provider: 'Sign-in failed. Check Supabase Auth URL settings for this domain.',
};

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('error');
    if (code) setError(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.auth);
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { needsConfirmation } = await registerUser(name, email, password);
      if (needsConfirmation) {
        setNotice('Account created — check your email to confirm, then log in.');
        setBusy(false);
      } else {
        router.push('/studio');
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#07070f] text-[#eceef7]">
      <div
        aria-hidden
        className="anim-glow pointer-events-none absolute -top-32 left-0 h-96 w-96 rounded-full bg-[#a78bfa]/30 blur-[120px]"
      />
      <div
        aria-hidden
        className="anim-glow pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-[#141428]/10 blur-[120px]"
        style={{ animationDelay: '3s' }}
      />

      <SiteHeader />

      <main className="relative z-10 mx-auto flex max-w-6xl flex-col items-center px-5 py-16">
        <p className="flex items-center gap-2 text-[11px] tracking-[0.18em] text-zinc-500 uppercase">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a78bfa]" />
          One slot just opened up
        </p>

        <h1 className="anim-fade-up mt-4 text-center text-[clamp(2.25rem,6vw,4rem)] leading-[0.95] font-semibold tracking-tight">
          Create your <span className="font-serif font-normal italic">account.</span>
        </h1>

        <div
          className="anim-fade-up mt-8 w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-[0_24px_60px_-35px_rgba(0,0,0,0.45)] backdrop-blur transition duration-500 hover:-translate-y-1 hover:shadow-[0_32px_70px_-35px_rgba(0,0,0,0.55)]"
          style={{ animationDelay: '120ms' }}
        >
          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-white/15 bg-white text-sm font-medium transition hover:border-white/40 disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.4 3.58v2.98h3.86c2.26-2.09 3.59-5.17 3.59-8.8Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.98c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.72-4.95H1.26v3.07A12 12 0 0 0 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.31a7.2 7.2 0 0 1 0-4.62V6.62H1.26a12 12 0 0 0 0 10.76l4.02-3.07Z" />
              <path fill="#EA4335" d="M12 4.74c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.62l4.02 3.07C6.22 6.86 8.87 4.74 12 4.74Z" />
            </svg>
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-[11px] tracking-[0.18em] text-white/30 uppercase">
            <span className="h-px flex-1 bg-white/10" />
            or with email
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="name" className="mb-1.5 block text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
                Name
              </label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#07070f] px-3.5 text-sm outline-none transition focus:border-violet-500/70 focus:ring-2 focus:ring-[#a78bfa]/50"
              />
            </div>

            <div>
              <label htmlFor="email" className="mb-1.5 block text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#07070f] px-3.5 text-sm outline-none transition focus:border-violet-500/70 focus:ring-2 focus:ring-[#a78bfa]/50"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#07070f] px-3.5 text-sm outline-none transition focus:border-violet-500/70 focus:ring-2 focus:ring-[#a78bfa]/50"
              />
            </div>

            <div>
              <label htmlFor="confirm" className="mb-1.5 block text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
                Confirm password
              </label>
              <input
                id="confirm"
                type="password"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat password"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#07070f] px-3.5 text-sm outline-none transition focus:border-violet-500/70 focus:ring-2 focus:ring-[#a78bfa]/50"
              />
            </div>

            {error ? (
              <div className="rounded-xl border border-white/15 bg-red-500/15 px-3.5 py-2.5 text-[13px] leading-relaxed">
                {error}
              </div>
            ) : null}

            {notice ? (
              <div className="rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-[13px] leading-relaxed">
                {notice}{' '}
                <Link href="/login" className="font-medium underline decoration-[#a78bfa] decoration-2 underline-offset-4">
                  Log in
                </Link>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={busy || !isSupabaseConfigured()}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-violet-500 to-orange-500 text-sm font-medium text-white shadow-lg shadow-violet-900/50 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-900/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? 'Creating account…' : 'Create account'}
              {!busy ? <UserPlus size={15} /> : null}
            </button>
          </form>

          <p className="mt-5 text-center text-[13px] text-zinc-400">
            Already registered?{' '}
            <Link href="/login" className="font-medium underline decoration-[#a78bfa] decoration-2 underline-offset-4">
              Log in
            </Link>
          </p>
        </div>

        {!isSupabaseConfigured() ? (
          <p className="mt-5 max-w-md rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center text-[12px] leading-relaxed text-zinc-500">
            Demo mode — Supabase keys missing. Fill{' '}
            <span className="font-mono">apps/web/.env.local</span> with{' '}
            <span className="font-mono">NEXT_PUBLIC_SUPABASE_URL</span> and{' '}
            <span className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span>.
          </p>
        ) : null}
      </main>
    </div>
  );
}
