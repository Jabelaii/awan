// robots.txt: halaman publik boleh dirayapi, halaman admin & privat tidak
export default function robots() {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/playground/efek-galeri', '/playground/wall'],
    }],
    sitemap: 'https://aawan.xyz/sitemap.xml',
    host: 'https://aawan.xyz',
  };
}
