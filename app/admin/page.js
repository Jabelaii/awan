import { redirect } from 'next/navigation';
import { getAdmin } from '../../lib/admin-session';
import { readSiteFresh } from '../../lib/site';
import Editor from '../../components/admin/Editor';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const me = await getAdmin();
  if (!me) redirect('/admin/login');
  const site = await readSiteFresh();
  return <Editor initial={site} me={{ login: me.u, name: me.n, avatar: me.a, via: me.via }} storage={!!process.env.BLOB_READ_WRITE_TOKEN} />;
}
