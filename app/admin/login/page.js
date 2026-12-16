import { redirect } from 'next/navigation';
import { getAdmin } from '../../../lib/admin-session';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Separator } from '../../../components/ui';

const ERR = {
  'kunci-salah': 'Kunci admin salah.',
  'akun-tidak-diizinkan': 'Akun GitHub itu tidak punya akses ke dashboard ini.',
  'sesi-login-kedaluwarsa': 'Sesi login kedaluwarsa. Coba lagi.',
  'github-menolak': 'GitHub menolak login. Coba lagi.',
  'github-belum-diset': 'Login GitHub belum diaktifkan (GITHUB_CLIENT_ID belum diisi di Vercel). Pakai kunci admin dulu.',
  'gagal-menghubungi-github': 'Gagal menghubungi GitHub. Coba lagi.',
};

export const dynamic = 'force-dynamic';

export default async function Login({ searchParams }) {
  if (await getAdmin()) redirect('/admin');
  const sp = await searchParams;
  const err = ERR[sp?.e];
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">aawan.xyz</p>
          <CardTitle className="text-2xl font-black uppercase tracking-tight">Dashboard</CardTitle>
          <CardDescription>Masuk untuk mengubah isi website.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {err ? <p className="rounded-md bg-destructive/15 px-3 py-2 text-sm text-destructive">{err}</p> : null}
          {sp?.keluar ? <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">Kamu sudah keluar.</p> : null}
          <Button asChild="a" href="/api/auth/github" size="lg" className="w-full">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.9 1.3 1.9 1.3 1.1 1.9 2.9 1.3 3.6 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z"/></svg>
            Masuk dengan GitHub
          </Button>
          <div className="flex items-center gap-3"><Separator className="flex-1" /><span className="text-xs text-muted-foreground">atau</span><Separator className="flex-1" /></div>
          <form action="/api/auth/key" method="post" className="flex flex-col gap-2">
            <Input type="password" name="key" placeholder="Kunci admin" autoComplete="current-password" required />
            <Button type="submit" variant="outline" className="w-full">Masuk pakai kunci</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
