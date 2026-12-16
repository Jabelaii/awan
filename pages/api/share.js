import { list } from '@vercel/blob';
import { Readable } from 'node:stream';

// Halaman download dari QR di strip photobooth: share/<kode>/{strip.jpg, anim.gif, meta.json}
const CODE = /^[a-z0-9]{10}$/;
const FILE = /^(?:strip\.jpg|anim\.gif|meta\.json)$/;
const TTL = 14 * 24 * 60 * 60 * 1000;
const TYPE = { jpg: 'image/jpeg', gif: 'image/gif', json: 'application/json' };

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
    const { blobs } = await list({ prefix: `share/${code}/`, limit: 10 });
    const meta = blobs.find((b) => b.pathname.endsWith('/meta.json'));
    if (!meta || Date.now() - new Date(meta.uploadedAt).getTime() > TTL) return res.status(404).json({ error: 'Foto tidak ditemukan atau sudah kedaluwarsa' });
    if (!f) {
      const r = await read(meta.url);
      const m = r.ok ? await r.json().catch(() => ({})) : {};
      return res.status(200).json({ files: blobs.map((b) => b.pathname.split('/').pop()), meta: m, expires: new Date(new Date(meta.uploadedAt).getTime() + TTL).toISOString() });
    }
    const b = blobs.find((x) => x.pathname === `share/${code}/${f}`);
    if (!b) return res.status(404).json({ error: 'File tidak ada' });
    const r = await read(b.url);
    if (!r.ok || !r.body) return res.status(502).json({ error: 'Gagal membaca file' });
    res.setHeader('Content-Type', TYPE[f.split('.').pop()]);
    if (req.query && req.query.dl) res.setHeader('Content-Disposition', `attachment; filename="photobooth-${code}.${f.split('.').pop()}"`);
    res.status(200);
    Readable.fromWeb(r.body).pipe(res);
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
}

// file besar dialirkan langsung (tanpa batas 4 MB Next.js)
export const config = { api: { responseLimit: false } };
