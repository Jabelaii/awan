import { getSiteView as getSite } from '../../lib/site-view';
import { renderPlayground } from '../../lib/playground-html';
import { previewBarHtml } from '../../components/PreviewBar';

// HTML biasa (tanpa React di browser), karena script Playground mengubah DOM sendiri.
export async function GET() {
  const site = await getSite();
  let html = renderPlayground(site);
  if (site.__preview) html = html.replace('<body class="pg">', '<body class="pg">' + previewBarHtml('/playground'));
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': site.__preview ? 'private, no-store' : 'public, max-age=0, must-revalidate' } });
}
