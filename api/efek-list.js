import { list, del } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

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
      const url = String((req.query && req.query.url) || '');
      if (!/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/efek\//.test(url)) return res.status(400).json({ error: 'url' });
      await del(url);
      return res.status(200).json({ ok: true });
    }
    if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
    const cursor = (req.query && req.query.cursor) || undefined;
    const r = await list({ prefix: 'efek/', limit: 200, cursor });
    const blobs = r.blobs
      .map(b => ({ url: b.url, pathname: b.pathname, size: b.size, uploadedAt: b.uploadedAt }))
      .sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)));
    return res.status(200).json({ blobs, cursor: r.cursor, hasMore: r.hasMore });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
}
