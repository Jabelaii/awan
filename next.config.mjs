// Konfigurasi Next.js. Halaman alat (photobooth, efek, marimba, AR, dll.) tetap file statis di /public
// dengan CSP yang sama seperti sebelumnya; halaman Next.js (homepage, admin) dapat CSP ber-nonce dari proxy.js.
const STATIC_CSP = "default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com https://www.googletagmanager.com 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://*.blob.vercel-storage.com https://*.google-analytics.com https://*.googletagmanager.com https://www.google.com; media-src 'self' blob: https://*.blob.vercel-storage.com; connect-src 'self' blob: https://storage.googleapis.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.google.com https://vercel.com https://blob.vercel-storage.com https://*.blob.vercel-storage.com; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests";
const SECURITY = [
  {
    "key": "X-Frame-Options",
    "value": "DENY"
  },
  {
    "key": "X-Content-Type-Options",
    "value": "nosniff"
  },
  {
    "key": "Referrer-Policy",
    "value": "strict-origin-when-cross-origin"
  },
  {
    "key": "Permissions-Policy",
    "value": "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), xr-spatial-tracking=(self), interest-cohort=()"
  },
  {
    "key": "Strict-Transport-Security",
    "value": "max-age=63072000; includeSubDomains; preload"
  },
  {
    "key": "Cross-Origin-Opener-Policy",
    "value": "same-origin"
  }
];
const STATIC_PAGES = ['/playground', '/playground/:path*', '/privasi', '/f/:k', '/F/:k', '/e/:slug', '/w/:slug'];
const NOINDEX = [{"key": "X-Robots-Tag", "value": "noindex, nofollow"}, {"key": "Cache-Control", "value": "no-store"}];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Tailwind hanya dipakai dashboard /admin (app/admin/admin.css)
  turbopack: { rules: { '*.css': { loaders: ['@tailwindcss/turbopack'] } } },
  async redirects() {
    return [{"source": "/marimba", "destination": "/playground/marimba", "permanent": true}, {"source": "/photobooth", "destination": "/playground/photobooth", "permanent": true}, {"source": "/dunia", "destination": "/playground/dunia", "permanent": true}];
  },
  async rewrites() {
    return {
      afterFiles: [
        { source: '/privasi', destination: '/privasi.html' },
        { source: '/playground/ar', destination: '/playground/ar/index.html' },
        { source: '/playground/ar/:p', destination: '/playground/ar/:p.html' },
        { source: '/playground/:p', destination: '/playground/:p.html' },
        { source: '/f/:k', destination: '/playground/foto.html?k=:k' },
        { source: '/F/:k', destination: '/playground/foto.html?k=:k' },
        { source: '/e/:slug', destination: '/playground/photobooth.html?event=:slug' },
        { source: '/w/:slug', destination: '/playground/wall.html?e=:slug' },
      ],
    };
  },
  async headers() {
    return [
      { source: '/:path*', headers: SECURITY },
      ...STATIC_PAGES.map((source) => ({ source, headers: [{ key: 'Content-Security-Policy', value: STATIC_CSP }] })),
      { source: '/assets/:path*', headers: [...[{"key": "Cache-Control", "value": "public, max-age=604800"}], { key: 'Content-Security-Policy', value: STATIC_CSP }] },
      // galeri photobooth boleh ditanam di dashboard /admin (iframe dari domain sendiri)
      { source: '/playground/efek-galeri', headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }, { key: 'Content-Security-Policy', value: STATIC_CSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'") }] },
      ...['/playground/efek-galeri', '/playground/foto', '/playground/wall', '/f/:k', '/F/:k', '/w/:slug', '/e/:slug'].map((source) => ({ source, headers: NOINDEX })),
    ];
  },
};

export default nextConfig;
