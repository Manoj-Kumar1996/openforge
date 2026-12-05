import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/studio';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/studio';
  const oauthError = searchParams.get('error') || searchParams.get('error_code');

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  const login = new URL(`${origin}/login`);
  // Supabase/OAuth often returns `error=access_denied` or `error_code=redirect_url_mismatch`
  if (oauthError && oauthError.toLowerCase().includes('redirect')) {
    login.searchParams.set('error', 'provider');
  } else {
    login.searchParams.set('error', 'auth');
  }
  return NextResponse.redirect(login);
}
