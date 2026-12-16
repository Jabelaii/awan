// Pita penanda mode pratinjau (server component, tanpa JS)
export const previewBarHtml = (path) => `<div style="position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;display:flex;gap:12px;align-items:center;background:#4D7CFF;color:#fff;font:600 13px/1.2 system-ui,sans-serif;padding:10px 14px;border-radius:999px;box-shadow:0 8px 30px rgba(0,0,0,.35)">Pratinjau · belum disimpan<a href="/api/admin/preview?ke=${encodeURIComponent(path)}" style="color:#fff;background:rgba(255,255,255,.2);padding:6px 10px;border-radius:999px;text-decoration:none">Keluar pratinjau</a></div>`;

export default function PreviewBar({ path }) {
  return <div dangerouslySetInnerHTML={{ __html: previewBarHtml(path) }} />;
}
