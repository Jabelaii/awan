import { handleUpload } from '@vercel/blob/client';
import { list } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';
import { sessionFromCookieHeader } from '../../lib/auth.js';

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];
const MAX = 50 * 1024 * 1024;   // 50 MB per file
const DAILY = 400;              // batas file per app/jenis per hari
const ORIGIN = /^(https:\/\/(triawanbigwanto\.vercel\.app|awan-[a-z0-9]+-triawan-bigwanto\.vercel\.app)|http:\/\/localhost:\d+)$/;
const DUO = /^duo\/[a-z0-9]{10}\/(?:[ab]-[1-4]\.jpg|meta\.json)$/;
const MEDIA = /^media\/[a-z0-9-]{3,80}\.(jpg|png|webp|mp4|webm|pdf)$/;
const FRAME = /^frames\/custom\/(?:single|strip|grid|strip4|polaroid)_[a-z0-9-]{2,40}\.(png|jpg)$/;
const SHARE = /^share\/[a-z0-9]{10}\/(?:strip\.jpg|anim\.gif|meta\.json)$/;
const NAME = /^(efek|photobooth)\/(before|after)\/(\d{4}-\d{2}-\d{2})\/[a-z0-9-]{1,80}\.(png|jpg|webp|heic|gif|mp4|webm|mov)$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const origin = req.headers.origin || '';
  if (origin && !ORIGIN.test(origin)) return res.status(403).json({ error: 'origin' });
  try {
    const out = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (MEDIA.test(pathname)) {
          // foto/video proyek dari dashboard /admin: hanya admin yang sudah masuk
          if (!sessionFromCookieHeader(req.headers.cookie)) throw new Error('Belum masuk');
          const ext = pathname.split('.').pop();
          const video = ext === 'mp4' || ext === 'webm';
          const pdf = ext === 'pdf';
          return { allowedContentTypes: [pdf ? 'application/pdf' : video ? 'video/' + ext : ext === 'jpg' ? 'image/jpeg' : 'image/' + ext], maximumSizeInBytes: (video ? 60 : pdf ? 15 : 8) * 1024 * 1024, addRandomSuffix: false, allowOverwrite: false, validUntil: Date.now() + 15 * 60 * 1000 };
        }
        if (FRAME.test(pathname)) {
          // frame custom: hanya admin (kunci dikirim lewat clientPayload)
          const key = process.env.EFEK_ADMIN_KEY || '', got = String(clientPayload || '');
          if (key.length < 8 || got.length !== key.length || !timingSafeEqual(Buffer.from(got), Buffer.from(key))) throw new Error('Kunci salah');
          const png = pathname.endsWith('.png');
          return { allowedContentTypes: [png ? 'image/png' : 'image/jpeg'], maximumSizeInBytes: png ? 8 * 1024 * 1024 : 512 * 1024, addRandomSuffix: false, allowOverwrite: true, validUntil: Date.now() + 10 * 60 * 1000 };
        }
        if (SHARE.test(pathname)) {
          const ext = pathname.split('.').pop();
          return {
            allowedContentTypes: ext === 'json' ? ['application/json'] : ext === 'gif' ? ['image/gif'] : ['image/jpeg'],
            maximumSizeInBytes: ext === 'json' ? 4096 : 12 * 1024 * 1024,
            addRandomSuffix: false,
            allowOverwrite: true,
            validUntil: Date.now() + 10 * 60 * 1000,
          };
        }
        if (DUO.test(pathname)) {
          // foto berdua: nama tetap per sesi, boleh ditimpa (foto ulang)
          const json = pathname.endsWith('.json');
          return {
            allowedContentTypes: json ? ['application/json'] : ['image/jpeg'],
            maximumSizeInBytes: json ? 4096 : 6 * 1024 * 1024,
            addRandomSuffix: false,
            allowOverwrite: true,
            validUntil: Date.now() + 10 * 60 * 1000,
          };
        }
        const m = NAME.exec(pathname);
        if (!m) throw new Error('Nama file tidak valid');
        const today = new Date().toISOString().slice(0, 10);
        if (m[3] !== today) throw new Error('Tanggal tidak valid');
        const { blobs } = await list({ prefix: `${m[1]}/${m[2]}/${today}/`, limit: DAILY });
        if (blobs.length >= DAILY) throw new Error('Kuota hari ini penuh');
        const after = m[2] === 'after';
        return {
          allowedContentTypes: TYPES,
          maximumSizeInBytes: MAX,
          // before: tiap file baru. after: versi terakhir menimpa yang lama untuk sesi yang sama.
          addRandomSuffix: !after,
          allowOverwrite: after,
          validUntil: Date.now() + 10 * 60 * 1000,
        };
      },
    });
    return res.status(200).json(out);
  } catch (e) {
    return res.status(400).json({ error: String((e && e.message) || e) });
  }
}
