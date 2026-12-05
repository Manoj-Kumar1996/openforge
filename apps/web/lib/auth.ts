import { createClient, isSupabaseConfigured } from './supabase/client';

export type AuthUser = { name: string; email: string };

function ensureConfigured() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local',
    );
  }
}

function readable(error: { message: string; code?: string; status?: number | string }) {
  const message = error.message.toLowerCase();
  const code = String(error.code ?? '').toLowerCase();
  if (message.includes('invalid login credentials') || code.includes('invalid_credentials')) {
    return 'Invalid email or password.';
  }
  if (message.includes('already registered') || code.includes('user_already_exists')) {
    return 'This email is already registered.';
  }
  if (message.includes('email not confirmed') || code.includes('email_not_confirmed')) {
    return 'Confirm your email first, then log in.';
  }
  if (message.includes('rate limit') || code.includes('rate_limit')) {
    return 'Too many attempts. Wait a minute and try again.';
  }
  if (message.includes('password') && message.includes('least')) {
    return 'Password must be at least 6 characters.';
  }
  return error.message || 'Authentication failed. Try again.';
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
): Promise<{ needsConfirmation: boolean }> {
  ensureConfigured();

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName) throw new Error('Name is required.');
  if (password.length < 6) throw new Error('Password must be at least 6 characters.');

  const supabase = createClient();
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: { name: cleanName, full_name: cleanName },
      emailRedirectTo: `${window.location.origin}/auth/callback?next=/studio`,
    },
  });

  if (error) throw new Error(readable(error));
  return { needsConfirmation: !data.session };
}

export async function loginUser(email: string, password: string): Promise<void> {
  ensureConfigured();

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) throw new Error('Email is required.');

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) throw new Error(readable(error));
}

export async function loginWithGoogle(): Promise<void> {
  ensureConfigured();

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback?next=/studio`,
    },
  });

  if (error) throw new Error(readable(error));
}

export async function logoutUser(): Promise<void> {
  ensureConfigured();

  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(readable(error));
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const meta = (user.user_metadata ?? {}) as Record<string, string>;
  const name = meta.name || meta.full_name || user.email?.split('@')[0] || 'User';

  return { name, email: user.email ?? '' };
}
