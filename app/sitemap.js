import { getSite } from '../lib/site';

const B = 'https://aawan.xyz';
// sitemap.xml: halaman publik yang perlu ditemukan Google
export default async function sitemap() {
  const s = await getSite();
  const updated = s.updatedAt ? new Date(s.updatedAt) : new Date('2026-12-16');
  const fixed = new Date('2026-12-16');
  return [
    { url: B + '/', lastModified: updated, changeFrequency: 'monthly', priority: 1 },
    { url: B + '/playground', lastModified: updated, changeFrequency: 'monthly', priority: 0.8 },
    ...['photobooth', 'efek', 'marimba', 'dunia', 'ar'].map((p) => ({ url: `${B}/playground/${p}`, lastModified: fixed, changeFrequency: 'monthly', priority: 0.6 })),
    { url: B + '/privasi', lastModified: fixed, changeFrequency: 'yearly', priority: 0.2 },
  ];
}
