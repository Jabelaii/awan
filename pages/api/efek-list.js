import { list, del, issueSignedToken, presignUrl } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';

function authed(req) {
  const key = process.env.EFEK_ADMIN_KEY || '';
  const got = String(req.headers['x-admin-key'] || '');
  if (key.length < 8 || got.length !== key.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(key));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!authed(req)) return res.status(401).json({ error: 'Kunci salah' });
  try {
    if (req.method === 'DELETE') {
      const p = String((req.query && req.query.path) || '');
      if (!/^(efek|photobooth)\/(before|after)\/\d{4}-\d{2}-\d{2}\/[A-Za-z0-9-]+\.(png|jpg|webp|heic|gif|mp4|webm|mov)$/.test(p)) return res.status(400).json({ error: 'path' });
      await del(p);
      return res.status(200).json({ ok: true });
    }
    if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
    // satu file (untuk ZIP): dialirkan lewat server supaya tidak butuh CORS
    if (req.query && req.query.file) {
      const p = String(req.query.file);
      if (!/^(efek|photobooth)\/(before|after)\/\d{4}-\d{2}-\d{2}\/[A-Za-z0-9-]+\.(png|jpg|webp|heic|gif|mp4|webm|mov)$/.test(p)) return res.status(400).json({ error: 'path' });
      const { blobs } = await list({ prefix: p, limit: 1 });
      const b = blobs.find((x) => x.pathname === p);
      if (!b) return res.status(404).json({ error: 'File tidak ada' });
      const r = await fetch(b.url, { headers: { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` } });
      if (!r.ok || !r.body) return res.status(502).json({ error: 'Gagal membaca file' });
      res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
      res.status(200);
      return Readable.fromWeb(r.body).pipe(res);
    }
    // pemakaian kuota
    if (req.query && req.query.usage) {
      let cursor, bytes = 0, files = 0;
      do { const r = await list({ limit: 1000, cursor }); r.blobs.forEach((b) => { bytes += b.size; files++; }); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
      return res.status(200).json({ bytes, files });
    }
    const cursor = (req.query && req.query.cursor) || undefined;
    const app = (req.query && req.query.app) === 'photobooth' ? 'photobooth' : 'efek';
    const r = await list({ prefix: app + '/', limit: 200, cursor });
    // Link sementara (1 jam) untuk file private; hanya dibuat setelah kunci admin cocok.
    const validUntil = Date.now() + 60 * 60 * 1000;
    const tok = await issueSignedToken({ operations: ['get'], validUntil });
    const blobs = await Promise.all(r.blobs.map(async b => {
      const { presignedUrl } = await presignUrl(tok, { operation: 'get', pathname: b.pathname, access: 'private', validUntil });
      return { url: presignedUrl, pathname: b.pathname, size: b.size, uploadedAt: b.uploadedAt };
    }));
    blobs.sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)));
    return res.status(200).json({ blobs, cursor: r.cursor, hasMore: r.hasMore });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
}

// file besar dialirkan langsung (tanpa batas 4 MB Next.js)
export const config = { api: { responseLimit: false } };
