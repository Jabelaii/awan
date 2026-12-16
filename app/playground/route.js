import { getSite } from '../../lib/site';
import { renderPlayground } from '../../lib/playground-html';

// HTML biasa (tanpa React di browser), karena script Playground mengubah DOM sendiri.
export async function GET() {
  const html = renderPlayground(await getSite());
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' } });
}
