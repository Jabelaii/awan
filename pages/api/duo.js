import { list } from '@vercel/blob';
import { Readable } from 'node:stream';

const CODE = /^[a-z0-9]{10}$/;
const FILE = /^(?:[ab]-[1-4]\.jpg|meta\.json)$/;
const TTL = 14 * 24 * 60 * 60 * 1000; // sesi berlaku 14 hari

// Baca file private langsung dari Blob (sama seperti get() di SDK: URL blob + token).
function read(url) {
  return fetch(url, { headers: { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` } });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  const code = String((req.query && req.query.code) || '');
  const f = String((req.query && req.query.f) || '');
  if (!CODE.test(code) || (f && !FILE.test(f))) return res.status(400).json({ error: 'Kode tidak valid' });
  try {
    const { blobs } = await list({ prefix: `duo/${code}/`, limit: 20 });
    const meta = blobs.find((b) => b.pathname.endsWith('/meta.json'));
    if (!meta || Date.now() - new Date(meta.uploadedAt).getTime() > TTL) return res.status(404).json({ error: 'Sesi tidak ditemukan' });
    const names = blobs.map((b) => b.pathname.split('/').pop());
    if (!f) {
      const r = await read(meta.url);
      const m = r.ok ? await r.json().catch(() => ({})) : {};
      return res.status(200).json({ files: names, meta: m });
    }
    const b = blobs.find((x) => x.pathname === `duo/${code}/${f}`);
    if (!b) return res.status(404).json({ error: 'File tidak ada' });
    const r = await read(b.url);
    if (!r.ok || !r.body) return res.status(502).json({ error: 'Gagal membaca file' });
    res.setHeader('Content-Type', f.endsWith('.json') ? 'application/json' : 'image/jpeg');
    res.status(200);
    Readable.fromWeb(r.body).pipe(res);
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
}

// file besar dialirkan langsung (tanpa batas 4 MB Next.js)
export const config = { api: { responseLimit: false } };
