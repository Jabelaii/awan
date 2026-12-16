import { NextResponse } from 'next/server';
import { COOKIE, makeSession, cookieOptions, keyMatches } from '../../../../lib/auth';

// Cadangan: masuk pakai kunci admin (berguna di preview Vercel, di mana login GitHub tidak jalan)
export async function POST(req) {
  const origin = new URL(req.url).origin;
  const form = await req.formData().catch(() => null);
  const key = form ? form.get('key') : '';
  await new Promise((r) => setTimeout(r, 400)); // perlambat tebakan
  if (!keyMatches(key)) return NextResponse.redirect(new URL('/admin/login?e=kunci-salah', origin), 303);
  const res = NextResponse.redirect(new URL('/admin', origin), 303);
  res.cookies.set(COOKIE, makeSession({ login: 'admin', name: 'Awan', via: 'kunci' }), cookieOptions());
  return res;
}
