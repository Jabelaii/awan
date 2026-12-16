import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { getAdmin } from '../../../../lib/admin-session';
import { readSiteFresh, saveSite, PREVIEW_COOKIE } from '../../../../lib/site';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
  return NextResponse.json(await readSiteFresh());
}

export async function PUT(req) {
  const me = await getAdmin();
  if (!me) return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
  if (req.headers.get('origin') && req.headers.get('origin') !== new URL(req.url).origin) return NextResponse.json({ error: 'origin' }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: 'Penyimpanan belum tersambung' }, { status: 503 });
  let data;
  try { data = await req.json(); } catch { return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 }); }
  if (!data || typeof data !== 'object' || JSON.stringify(data).length > 300000) return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 });
  const saved = await saveSite(data, me.u);
  revalidateTag('site', { expire: 0 });
  const res = NextResponse.json(saved);
  res.cookies.set(PREVIEW_COOKIE, '', { path: '/', maxAge: 0 }); // sudah disimpan, pratinjau selesai
  return res;
}
