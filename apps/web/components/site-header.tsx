'use client';

import { ArrowUpRight, House, LogOut, UserRound } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getCurrentUser, logoutUser, type AuthUser } from '../lib/auth';

export default function SiteHeader() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    setBusy(true);
    try {
      await logoutUser();
      setUser(null);
      router.push('/');
      router.refresh();
    } catch {
      setBusy(false);
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#07070f]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link
          href="/"
          className="flex items-center gap-2.5 transition hover:opacity-70"
          aria-label="OpenForge home"
        >
          <Image
            src="/logo-mark.png"
            alt=""
            width={32}
            height={32}
            priority
            className="h-8 w-8 rounded-lg"
          />
          <span className="text-2xl font-bold tracking-tight">
            openforge<span className="text-[#a78bfa]">.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] p-1 shadow-sm sm:flex">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <House size={13} />
            Home
          </Link>
          <Link
            href="/studio"
            className="rounded-full px-4 py-1.5 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            Studio
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-[11px] tracking-widest text-zinc-500 uppercase md:flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#a78bfa]" />
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-full bg-[#141428] px-4 py-2 text-sm font-medium text-white shadow-md shadow-black/10 transition hover:-translate-y-0.5 hover:bg-red-950 hover:shadow-lg disabled:opacity-50"
              >
                <LogOut size={14} className={busy ? 'animate-pulse' : ''} />
                {busy ? 'Logging out…' : 'Logout'}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden items-center gap-1.5 rounded-full px-4 py-2 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-white sm:flex"
              >
                <UserRound size={14} />
                Login
              </Link>
              <Link
                href="/register"
                className="group flex items-center gap-1.5 rounded-full bg-[#141428] px-4 py-2 text-sm font-medium text-white shadow-md shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#1d1d38] hover:shadow-lg"
              >
                Register
                <ArrowUpRight
                  size={14}
                  className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
