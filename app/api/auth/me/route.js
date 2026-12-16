import { NextResponse } from 'next/server';
import { getAdmin } from '../../../../lib/admin-session';

export const dynamic = 'force-dynamic';

// dipakai galeri photobooth untuk tahu apakah sudah masuk dashboard (tanpa perlu kunci)
export async function GET() {
  const me = await getAdmin();
  return NextResponse.json(me ? { admin: true, name: me.n || me.u } : { admin: false }, { headers: { 'cache-control': 'no-store' } });
}
