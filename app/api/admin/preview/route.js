import { NextResponse } from 'next/server';
import { getAdmin } from '../../../../lib/admin-session';
import { saveDraft, PREVIEW_COOKIE } from '../../../../lib/site';

export const dynamic = 'force-dynamic';
const SAFE = /^\/(?:$|playground$|cv$)/;

// simpan draft + nyalakan mode pratinjau (cookie 1 jam)
export async function POST(req) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
  if (req.headers.get('origin') && req.headers.get('origin') !== new URL(req.url).origin) return NextResponse.json({ error: 'origin' }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: 'Penyimpanan belum tersambung' }, { status: 503 });
  let data;
  try { data = await req.json(); } catch { return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 }); }
  if (!data || typeof data !== 'object' || JSON.stringify(data).length > 300000) return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 });
  await saveDraft(data);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PREVIEW_COOKIE, '1', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 3600 });
  return res;
}

// keluar dari pratinjau: /api/admin/preview?keluar=1&ke=/playground
export async function GET(req) {
  const u = new URL(req.url);
  const to = SAFE.test(u.searchParams.get('ke') || '') ? u.searchParams.get('ke') : '/';
  const res = NextResponse.redirect(new URL(to, u.origin), 303);
  res.cookies.set(PREVIEW_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
