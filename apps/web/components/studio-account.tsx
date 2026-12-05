'use client';

import { LogOut, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getCurrentUser, logoutUser, type AuthUser } from '../lib/auth';

export default function StudioAccount() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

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
  }, []);

  async function handleLogout() {
    setBusy(true);
    try {
      await logoutUser();
      router.push('/login');
      router.refresh();
    } catch {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <a
        href="/login"
        className="flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-white sm:px-3"
      >
        <UserRound size={13} />
        <span className="hidden sm:inline">Login</span>
        <span className="sr-only sm:hidden">Login</span>
      </a>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 lg:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        {user.name}
      </span>
      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        aria-label="Logout"
        className="flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-red-900/70 hover:bg-red-950/40 hover:text-red-300 disabled:opacity-50 sm:px-3"
      >
        <LogOut size={13} className={busy ? 'animate-pulse' : ''} />
        <span className="hidden sm:inline">{busy ? '…' : 'Logout'}</span>
        <span className="sr-only sm:hidden">{busy ? 'Logging out' : 'Logout'}</span>
      </button>
    </div>
  );
}
