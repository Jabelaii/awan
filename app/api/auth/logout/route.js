import { NextResponse } from 'next/server';
import { COOKIE } from '../../../../lib/auth';

export async function POST(req) {
  const res = NextResponse.redirect(new URL('/admin/login?keluar=1', new URL(req.url).origin), 303);
  res.cookies.delete({ name: COOKIE, path: '/' });
  return res;
}
