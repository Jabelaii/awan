import { unstable_cache } from 'next/cache';
import { list, put } from '@vercel/blob';
import seed from '../content/site.seed.json' with { type: 'json' };
import { createHash } from 'node:crypto';

// kunci cache ikut berubah kalau struktur seed berubah, biar data lama tidak kebawa ke deploy baru
const SEED_KEY = createHash('sha1').update(JSON.stringify(seed)).digest('hex').slice(0, 10);

// Isi website disimpan di Vercel Blob (private): content/site.json, riwayat di content/history/.
const PATH = 'content/site.json';
const hasBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

// isi yang hilang diambil dari data awal, supaya halaman tidak pernah rusak
function fill(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === 'object') {
    const o = {};
    for (const k of Object.keys(def)) o[k] = fill(def[k], val && typeof val === 'object' ? val[k] : undefined);
    if (val && typeof val === 'object') for (const k of Object.keys(val)) if (!(k in o)) o[k] = val[k];
    return o;
  }
  return val === undefined || val === null ? def : val;
}

async function readBlob(pathname) {
  const { blobs } = await list({ prefix: pathname, limit: 5 });
  const b = blobs.find((x) => x.pathname === pathname);
  if (!b) return null;
  const r = await fetch(b.url, { headers: { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` }, cache: 'no-store' });
  return r.ok ? r.json() : null;
}

export async function readSiteFresh() {
  if (!hasBlob()) return fill(seed, null);
  try { return fill(seed, await readBlob(PATH)); } catch (e) { console.error('site read', e); return fill(seed, null); }
}

export const getSite = unstable_cache(readSiteFresh, ['site-content', SEED_KEY], { tags: ['site'], revalidate: 86400 });

export async function saveSite(data, by) {
  const clean = fill(seed, data);
  clean.updatedAt = new Date().toISOString();
  clean.updatedBy = by || 'admin';
  const body = JSON.stringify(clean, null, 1);
  const opts = { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' };
  await put(PATH, body, opts);
  await put(`content/history/${clean.updatedAt.replace(/[:.]/g, '-')}.json`, body, opts);
  return clean;
}

export async function listHistory() {
  if (!hasBlob()) return [];
  const { blobs } = await list({ prefix: 'content/history/', limit: 1000 });
  return blobs.map((b) => ({ id: b.pathname.split('/').pop().replace(/\.json$/, ''), at: b.uploadedAt, size: b.size }))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 30);
}

export async function readHistory(id) {
  if (!/^[0-9T-]+Z$/.test(id) || !hasBlob()) return null;
  return readBlob(`content/history/${id}.json`);
}

/* ---------- Pratinjau: draft yang belum disimpan, hanya untuk admin ---------- */
const DRAFT = 'content/draft.json';
export const PREVIEW_COOKIE = 'awan_preview';

export async function saveDraft(data) {
  const clean = fill(seed, data);
  await put(DRAFT, JSON.stringify(clean), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
  return clean;
}

export async function readDraft() {
  if (!hasBlob()) return null;
  try { const d = await readBlob(DRAFT); return d ? fill(seed, d) : null; } catch { return null; }
}
