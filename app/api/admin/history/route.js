import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { getAdmin } from '../../../../lib/admin-session';
import { listHistory, readHistory, saveSite } from '../../../../lib/site';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
  return NextResponse.json({ items: await listHistory() });
}

// pulihkan versi lama (disimpan sebagai versi baru, jadi bisa dibatalkan lagi)
export async function POST(req) {
  const me = await getAdmin();
  if (!me) return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
  const { id } = await req.json().catch(() => ({}));
  const old = await readHistory(String(id || ''));
  if (!old) return NextResponse.json({ error: 'Versi tidak ditemukan' }, { status: 404 });
  const saved = await saveSite(old, me.u);
  revalidateTag('site', { expire: 0 });
  return NextResponse.json(saved);
}
