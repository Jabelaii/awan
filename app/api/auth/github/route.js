import { NextResponse } from 'next/server';
import { nonce } from '../../../../lib/auth';

// Mulai login GitHub
export async function GET(req) {
  const id = process.env.GITHUB_CLIENT_ID;
  const origin = new URL(req.url).origin;
  if (!id) return NextResponse.redirect(new URL('/admin/login?e=github-belum-diset', origin));
  const state = nonce();
  const u = new URL('https://github.com/login/oauth/authorize');
  u.searchParams.set('client_id', id);
  u.searchParams.set('redirect_uri', origin + '/api/auth/callback');
  u.searchParams.set('scope', 'read:user');
  u.searchParams.set('state', state);
  u.searchParams.set('allow_signup', 'false');
  const res = NextResponse.redirect(u);
  res.cookies.set('awan_oauth', state, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth', maxAge: 600 });
  return res;
}
