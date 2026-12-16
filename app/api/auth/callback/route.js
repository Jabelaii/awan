import { NextResponse } from 'next/server';
import { COOKIE, makeSession, cookieOptions, adminLogin } from '../../../../lib/auth';

// Balikan dari GitHub: cek state, tukar kode, pastikan akun = admin, lalu bikin sesi
export async function GET(req) {
  const url = new URL(req.url), origin = url.origin;
  const fail = (e) => { const r = NextResponse.redirect(new URL('/admin/login?e=' + e, origin)); r.cookies.delete({ name: 'awan_oauth', path: '/api/auth' }); return r; };
  const code = url.searchParams.get('code'), state = url.searchParams.get('state');
  const saved = req.cookies.get('awan_oauth')?.value;
  if (!code || !state || !saved || state !== saved) return fail('sesi-login-kedaluwarsa');
  try {
    const t = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code, redirect_uri: origin + '/api/auth/callback' }),
    }).then((r) => r.json());
    if (!t.access_token) return fail('github-menolak');
    const u = await fetch('https://api.github.com/user', { headers: { authorization: `Bearer ${t.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'aawan-admin' } }).then((r) => r.json());
    if (!u.login || u.login.toLowerCase() !== adminLogin()) return fail('akun-tidak-diizinkan');
    const res = NextResponse.redirect(new URL('/admin', origin));
    res.cookies.set(COOKIE, makeSession({ login: u.login, name: u.name, avatar: u.avatar_url, via: 'github' }), cookieOptions());
    res.cookies.delete({ name: 'awan_oauth', path: '/api/auth' });
    return res;
  } catch (e) {
    return fail('gagal-menghubungi-github');
  }
}
