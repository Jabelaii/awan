import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { getAdmin } from '../../../../lib/admin-session';
import { getStats } from '../../../../lib/stats';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
  const u = new URL(req.url);
  const days = [7, 14, 30].includes(Number(u.searchParams.get('days'))) ? Number(u.searchParams.get('days')) : 14;
  if (u.searchParams.get('fresh')) revalidateTag('stats', { expire: 0 });
  return NextResponse.json(await getStats(days), { headers: { 'cache-control': 'no-store' } });
}
