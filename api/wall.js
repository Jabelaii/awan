import { list, issueSignedToken, presignUrl } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

// Live wall event: foto hasil (after) yang ditandai event, untuk layar TV/proyektor. Dikunci kunci wall per event.
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,22}[a-z0-9])$/;
function read(url) { return fetch(url, { headers: { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` } }); }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  const slug = String((req.query && req.query.e) || ''), k = String((req.query && req.query.k) || '');
  if (!SLUG.test(slug) || !/^[a-z0-9]{12}$/.test(k)) return res.status(400).json({ error: 'Link wall tidak valid' });
  try {
    const { blobs: eb } = await list({ prefix: `events/${slug}.json`, limit: 1 });
    const e = eb.find((x) => x.pathname === `events/${slug}.json`);
    if (!e) return res.status(404).json({ error: 'Event tidak ditemukan' });
    const ev = await (await read(e.url)).json();
    if (!ev.wall || ev.wall.length !== k.length || !timingSafeEqual(Buffer.from(ev.wall), Buffer.from(k))) return res.status(401).json({ error: 'Kunci wall salah' });
    // foto hasil event (jpg/png), terbaru dulu
    let cursor, got = [];
    do {
      const r = await list({ prefix: 'photobooth/after/', limit: 1000, cursor });
      r.blobs.forEach((b) => { if (b.pathname.includes('-ev-' + slug) && /\.(jpg|png)$/.test(b.pathname)) got.push(b); });
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
    got.sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)));
    got = got.slice(0, 80);
    const validUntil = Date.now() + 2 * 60 * 60 * 1000;
    const tok = got.length ? await issueSignedToken({ operations: ['get'], validUntil }) : null;
    const photos = await Promise.all(got.map(async (b) => ({
      id: b.pathname, at: b.uploadedAt,
      url: (await presignUrl(tok, { operation: 'get', pathname: b.pathname, access: 'private', validUntil })).presignedUrl,
    })));
    return res.status(200).json({ name: ev.name, slug, photos });
  } catch (err) {
    return res.status(500).json({ error: String((err && err.message) || err) });
  }
}
