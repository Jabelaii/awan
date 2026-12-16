import './admin.css';

export const metadata = { title: 'Admin · aawan.xyz', robots: { index: false, follow: false } };

export default function AdminLayout({ children }) {
  return (
    <html lang="id" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
