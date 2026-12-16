import { list, put, del } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';

// Frame custom yang di-upload dari galeri admin: frames/custom/<id>.png, .jpg (thumbnail), .json (info)
const ID = /^(single|strip|grid|strip4|polaroid)_[a-z0-9-]{2,40}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

function authed(req) {
  const key = process.env.EFEK_ADMIN_KEY || '', got = String(req.headers['x-admin-key'] || '');
  return key.length >= 8 && got.length === key.length && timingSafeEqual(Buffer.from(got), Buffer.from(key));
}
function read(url) { return fetch(url, { headers: { authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` } }); }

export default async function handler(req, res) {
  const q = req.query || {};
  try {
    if (req.method === 'GET' && q.f) {
      const m = /^([a-z0-9_-]+)\.(png|jpg)$/.exec(String(q.f));
      if (!m || !ID.test(m[1])) return res.status(400).json({ error: 'file' });
      const p = `frames/custom/${m[1]}.${m[2]}`;
      const { blobs } = await list({ prefix: p, limit: 1 });
      const b = blobs.find((x) => x.pathname === p);
      if (!b) return res.status(404).json({ error: 'Frame tidak ada' });
      const r = await read(b.url);
      if (!r.ok || !r.body) return res.status(502).json({ error: 'Gagal membaca frame' });
      res.setHeader('Content-Type', m[2] === 'png' ? 'image/png' : 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      res.status(200);
      return Readable.fromWeb(r.body).pipe(res);
    }
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
      const { blobs } = await list({ prefix: 'frames/custom/', limit: 1000 });
      const out = [];
      for (const b of blobs.filter((x) => x.pathname.endsWith('.json'))) {
        const r = await read(b.url); if (!r.ok) continue;
        const j = await r.json().catch(() => null); if (!j || !ID.test(j.id || '')) continue;
        if (!blobs.some((x) => x.pathname === `frames/custom/${j.id}.png`)) continue;
        out.push({ id: j.id, name: j.name, layout: j.layout, text: j.text !== false, ink: j.ink, src: 'c_' + j.id + '.png', url: '/api/frames?f=' + j.id + '.png', thumb: '/api/frames?f=' + j.id + '.jpg', created: j.created });
      }
      out.sort((a, b) => String(b.created).localeCompare(String(a.created)));
      return res.status(200).json({ frames: out });
    }
    res.setHeader('Cache-Control', 'no-store');
    if (!authed(req)) return res.status(401).json({ error: 'Kunci salah' });
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      if (!ID.test(b.id || '')) return res.status(400).json({ error: 'Nama frame tidak valid' });
      const layout = b.id.split('_')[0];
      const meta = { id: b.id, name: String(b.name || '').slice(0, 40) || b.id, layout, text: b.text !== false, ink: HEX.test(b.ink || '') ? b.ink : '#111114', created: new Date().toISOString() };
      await put(`frames/custom/${b.id}.json`, JSON.stringify(meta), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
      return res.status(200).json(meta);
    }
    if (req.method === 'DELETE') {
      const id = String(q.id || '');
      if (!ID.test(id)) return res.status(400).json({ error: 'id' });
      await del(['png', 'jpg', 'json'].map((e) => `frames/custom/${id}.${e}`));
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
}

// file besar dialirkan langsung (tanpa batas 4 MB Next.js)
export const config = { api: { responseLimit: false } };
