import { headers } from 'next/headers';

export const metadata = { robots: { index: false, follow: true }, icons: { icon: '/assets/img/favicon-v2.svg' } };

export default async function CvLayout({ children }) {
  const nonce = (await headers()).get('x-nonce') || undefined; // render per request supaya script dapat nonce CSP
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" />
        <link rel="stylesheet" href="/assets/css/cv.css?v=20261216" />
        <script defer src="/_vercel/insights/script.js" nonce={nonce} />
        <script src="/assets/js/gtm.js" async nonce={nonce} />
      </head>
      <body>{children}</body>
    </html>
  );
}
