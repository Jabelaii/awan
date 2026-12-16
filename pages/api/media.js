import { list } from '@vercel/blob';
import { Readable } from 'node:stream';

// Foto/video proyek yang di-upload dari dashboard: media/<nama>.<ext> (private), disajikan publik dengan cache panjang.
const NAME = /^[a-z0-9-]{3,80}\.(jpg|png|webp|mp4|webm|pdf)$/;
const TYPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf' };

export default async function handler(req, res) {
  const f = String((req.query && req.query.f) || '');
  if (req.method !== 'GET' || !NAME.test(f)) return res.status(400).json({ error: 'file' });
  try {
    const p = 'media/' + f;
    const { blobs } = await list({ prefix: p, limit: 1 });
    const b = blobs.find((x) => x.pathname === p);
    if (!b) return res.status(404).json({ error: 'File tidak ada' });
    const headers = { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` };
    if (req.headers.range) headers.range = req.headers.range; // video bisa di-seek
    const r = await fetch(b.url, { headers });
    if (!r.ok || !r.body) return res.status(502).json({ error: 'Gagal membaca file' });
    res.setHeader('Content-Type', TYPE[f.split('.').pop()]);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');
    if (f.endsWith('.pdf')) res.setHeader('Content-Disposition', `inline; filename="${f}"`);
    for (const h of ['content-length', 'content-range']) if (r.headers.get(h)) res.setHeader(h, r.headers.get(h));
    res.status(r.status === 206 ? 206 : 200);
    Readable.fromWeb(r.body).pipe(res);
  } catch (e) {
    res.status(500).json({ error: String((e && e.message) || e) });
  }
}

export const config = { api: { responseLimit: false } };
