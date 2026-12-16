import { cookies } from 'next/headers';
import { COOKIE, readSession } from './auth';
import { getSite, readDraft, PREVIEW_COOKIE } from './site';

// Data untuk halaman publik. Kalau admin sedang mode pratinjau, pakai draft (tidak di-cache).
export async function getSiteView() {
  const c = await cookies();
  if (c.get(PREVIEW_COOKIE) && c.get(COOKIE) && readSession(c.get(COOKIE).value)) {
    const d = await readDraft();
    if (d) return { ...d, __preview: true };
  }
  return getSite();
}
