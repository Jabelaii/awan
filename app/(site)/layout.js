import { headers } from 'next/headers';
import { getSiteView as getSite } from '../../lib/site-view';

export const viewport = { themeColor: '#ECEAE4', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export async function generateMetadata() {
  const s = await getSite();
  const url = 'https://aawan.xyz/';
  return {
    title: s.meta.title,
    description: s.meta.description,
    authors: [{ name: 'Triawan Bigwanto' }],
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName: 'Triawan Bigwanto', locale: 'id_ID', title: s.meta.title, description: s.meta.ogDescription, images: [{ url: 'https://aawan.xyz/assets/img/og/home.jpg', width: 1200, height: 630, alt: 'Triawan Bigwanto, Shopify & WordPress Developer' }] },
    twitter: { card: 'summary_large_image', title: s.meta.title, description: s.meta.ogDescription, images: ['https://aawan.xyz/assets/img/og/home.jpg'] },
    icons: { icon: [{ url: '/assets/img/favicon-v2.svg', type: 'image/svg+xml' }, { url: '/assets/img/favicon-32-v2.png', sizes: '32x32', type: 'image/png' }], apple: '/assets/img/apple-touch-icon-v2.png' },
  };
}

export default async function SiteLayout({ children }) {
  const nonce = (await headers()).get('x-nonce') || undefined;
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" />
        <link rel="stylesheet" href="/assets/css/main.css?v=20261212" />
        <script defer src="/_vercel/insights/script.js" nonce={nonce} />
        <script src="/assets/js/gtm.js" async nonce={nonce} />
      </head>
      <body>
        {children}
        <script src="/assets/js/main.js?v=20261216" nonce={nonce} />
      </body>
    </html>
  );
}
