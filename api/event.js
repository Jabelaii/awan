import { list, put, del } from '@vercel/blob';
import { timingSafeEqual, randomBytes } from 'node:crypto';

// Mode event photobooth: events/<slug>.json (private). Baca publik per slug; bikin/ubah/hapus pakai kunci admin.
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,22}[a-z0-9])$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const KEY = /^[a-z0-9-]{1,40}$/;

function authed(req) {
  const key = process.env.EFEK_ADMIN_KEY || '';
  const got = String(req.headers['x-admin-key'] || '');
  if (key.length < 8 || got.length !== key.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(key));
}
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
function clean(b) {
  const layout = ['single', 'strip', 'grid', 'strip4', 'polaroid'].includes(b.layout) ? b.layout : 'strip';
  return {
    v: 1,
    slug: b.slug,
    name: str(b.name, 60) || b.slug,
    layout,
    filter: KEY.test(b.filter || '') ? b.filter : 'normal',
    frame: HEX.test(b.frame || '') ? b.frame : '#111114',
    art: /^[a-z0-9_-]{1,60}\.png$/.test(b.art || '') ? b.art : null,
    cap: str(b.cap, 24),
    sub: str(b.sub, 48),
    bg: KEY.test(b.bg || '') && b.bg !== 'upload' ? b.bg : 'asli',
    stk: Array.isArray(b.stk) ? b.stk.filter((k) => KEY.test(k)).slice(0, 6) : [],
    qr: !!b.qr,
    lock: !!b.lock,
    lockAll: !!b.lockAll,
    kiosk: !!b.kiosk,
    wall: /^[a-z0-9]{12}$/.test(b.wall || '') ? b.wall : randomBytes(9).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x').slice(0, 12),
    created: str(b.created, 30) || new Date().toISOString(),
  };
}
function read(url) {
  return fetch(url, { headers: { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` } });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const q = req.query || {};
  try {
    if (req.method === 'GET' && !q.list) {
      const slug = String(q.e || '');
      if (!SLUG.test(slug)) return res.status(400).json({ error: 'Nama event tidak valid' });
      const { blobs } = await list({ prefix: `events/${slug}.json`, limit: 1 });
      const b = blobs.find((x) => x.pathname === `events/${slug}.json`);
      if (!b) return res.status(404).json({ error: 'Event tidak ditemukan' });
      const r = await read(b.url);
      if (!r.ok) return res.status(502).json({ error: 'Gagal membaca event' });
      const ev = await r.json(); delete ev.wall;
      return res.status(200).json(ev);
    }
    if (!authed(req)) return res.status(401).json({ error: 'Kunci salah' });
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: 'events/', limit: 200 });
      const out = [];
      for (const b of blobs) { const r = await read(b.url); if (r.ok) out.push(await r.json().catch(() => null)); }
      return res.status(200).json({ events: out.filter(Boolean).sort((a, b) => String(b.created).localeCompare(String(a.created))) });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      if (!SLUG.test(body.slug || '')) return res.status(400).json({ error: 'Link event cuma boleh huruf kecil, angka, dan tanda minus (3–24 karakter).' });
      if (!/^[a-z0-9]{12}$/.test(body.wall || '')) {
        const { blobs } = await list({ prefix: `events/${body.slug}.json`, limit: 1 });
        const old = blobs.find((x) => x.pathname === `events/${body.slug}.json`);
        if (old) { const r = await read(old.url); if (r.ok) { const o = await r.json().catch(() => ({})); if (o.wall) body.wall = o.wall; } }
      }
      const ev = clean(body);
      await put(`events/${ev.slug}.json`, JSON.stringify(ev), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
      return res.status(200).json(ev);
    }
    if (req.method === 'DELETE') {
      const slug = String(q.e || '');
      if (!SLUG.test(slug)) return res.status(400).json({ error: 'Nama event tidak valid' });
      await del(`events/${slug}.json`);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
}
