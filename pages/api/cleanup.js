import { list, del } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';
import { adminFromReq } from '../../lib/auth.js';

// Hapus otomatis (Vercel Cron, sekali sehari) supaya kuota Blob aman:
//   efek/ & photobooth/ lebih dari 30 hari, duo/ & share/ lebih dari 14 hari. events/ tidak disentuh.
const RULES = [['efek/', 30], ['photobooth/', 30], ['duo/', 14], ['share/', 14]];
const DAY = 24 * 60 * 60 * 1000;

function same(a, b) { return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)); }
function allowed(req) {
  const admin = process.env.EFEK_ADMIN_KEY || '', got = String(req.headers['x-admin-key'] || '');
  if (admin.length >= 8 && got && same(got, admin)) return true;
  if (adminFromReq(req)) return true; // dari dashboard (sesi login)
  const secret = process.env.CRON_SECRET || '';
  if (secret) return same(String(req.headers.authorization || ''), `Bearer ${secret}`);
  // tanpa CRON_SECRET: hanya panggilan Vercel Cron (yang dihapus memang file kedaluwarsa)
  return /^vercel-cron\//.test(String(req.headers['user-agent'] || ''));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowed(req)) return res.status(401).json({ error: 'unauthorized' });
  const now = Date.now(), removed = {};
  try {
    for (const [prefix, days] of RULES) {
      let cursor, old = [];
      do {
        const r = await list({ prefix, limit: 1000, cursor });
        r.blobs.forEach((b) => { if (now - new Date(b.uploadedAt).getTime() > days * DAY) old.push(b.url); });
        cursor = r.hasMore ? r.cursor : undefined;
      } while (cursor);
      for (let i = 0; i < old.length; i += 500) await del(old.slice(i, i + 500));
      removed[prefix] = old.length;
    }
    return res.status(200).json({ ok: true, removed });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e), removed });
  }
}
