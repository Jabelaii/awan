import { handleUpload } from '@vercel/blob/client';
import { list } from '@vercel/blob';

const TYPES = ['image/png', 'image/jpeg', 'video/mp4', 'video/webm'];
const MAX = 30 * 1024 * 1024;   // 30 MB per file
const DAILY = 150;              // batas upload per hari
const ORIGIN = /^(https:\/\/(triawanbigwanto\.vercel\.app|awan-[a-z0-9]+-triawan-bigwanto\.vercel\.app)|http:\/\/localhost:\d+)$/;
const NAME = /^efek\/(\d{4}-\d{2}-\d{2})\/[a-z0-9-]{1,60}\.(png|jpg|mp4|webm)$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const origin = req.headers.origin || '';
  if (origin && !ORIGIN.test(origin)) return res.status(403).json({ error: 'origin' });
  try {
    const out = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const m = NAME.exec(pathname);
        if (!m) throw new Error('Nama file tidak valid');
        const today = new Date().toISOString().slice(0, 10);
        if (m[1] !== today) throw new Error('Tanggal tidak valid');
        const { blobs } = await list({ prefix: `efek/${today}/`, limit: DAILY });
        if (blobs.length >= DAILY) throw new Error('Kuota hari ini penuh, coba besok');
        return {
          allowedContentTypes: TYPES,
          maximumSizeInBytes: MAX,
          addRandomSuffix: true,
          validUntil: Date.now() + 5 * 60 * 1000,
        };
      },
    });
    return res.status(200).json(out);
  } catch (e) {
    return res.status(400).json({ error: String((e && e.message) || e) });
  }
}
