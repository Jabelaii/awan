'use client';
import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, cn } from '../ui';

const nf = new Intl.NumberFormat('id-ID');
const dLabel = (d) => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
const COUNTRY = (() => { try { return new Intl.DisplayNames(['id'], { type: 'region' }); } catch { return null; } })();

function Kpi({ label, value, hint }) {
  return (
    <Card><CardContent className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </CardContent></Card>
  );
}

// batang harian; series = [{key, label, color}]
function Bars({ rows, series, height = 140 }) {
  const max = Math.max(1, ...rows.map((r) => series.reduce((a, s) => a + (r[s.key] || 0), 0)));
  const step = Math.ceil(rows.length / 7);
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {rows.map((r) => {
          const tot = series.reduce((a, s) => a + (r[s.key] || 0), 0);
          return (
            <div key={r.day} className="group relative flex h-full flex-1 flex-col justify-end" title={dLabel(r.day) + ' · ' + series.map((s) => s.label + ' ' + nf.format(r[s.key] || 0)).join(' · ')}>
              {series.map((s) => <div key={s.key} style={{ height: ((r[s.key] || 0) / max) * 100 + '%', background: s.color }} className="w-full first:rounded-b-[2px] last:rounded-t-[3px]" />)}
              {tot === 0 ? <div className="h-px w-full bg-border" /> : null}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[3px] text-[10px] text-muted-foreground">
        {rows.map((r, i) => <span key={r.day} className="flex-1 text-center">{i % step === 0 || i === rows.length - 1 ? dLabel(r.day) : ''}</span>)}
      </div>
      {series.length > 1 ? <div className="mt-2 flex gap-4 text-xs text-muted-foreground">{series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</span>)}</div> : null}
    </div>
  );
}

function Top({ title, rows, fmt = (x) => x }) {
  const max = Math.max(1, ...rows.map((r) => r.pageviews));
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent className="grid gap-1.5">
        {rows.length ? rows.map((r) => (
          <div key={r.label} className="relative flex items-center justify-between gap-3 overflow-hidden rounded px-2 py-1 text-sm">
            <span className="absolute inset-y-0 left-0 bg-accent/15" style={{ width: (r.pageviews / max) * 100 + '%' }} />
            <span className="relative truncate">{fmt(r.label)}</span>
            <span className="relative tabular-nums text-muted-foreground">{nf.format(r.pageviews)}</span>
          </div>
        )) : <p className="text-sm text-muted-foreground">Belum ada data.</p>}
      </CardContent>
    </Card>
  );
}

function Setup({ error }) {
  return (
    <Card className="border-accent/40">
      <CardHeader><CardTitle>{error ? 'Data pengunjung gagal dimuat' : 'Sambungkan data pengunjung'}</CardTitle>
        <CardDescription>{error ? <>Pesan dari Vercel: <code className="text-foreground">{error}</code>. Biasanya token salah, kedaluwarsa, atau tidak punya akses ke proyek ini.</> : 'Angka pengunjung diambil dari Vercel Web Analytics yang sudah terpasang. Butuh satu token akses Vercel.'}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-1.5 text-sm text-muted-foreground">
        <p>1. Buka Vercel → Account Settings → Tokens, buat token baru (scope: akun/tim tempat proyek <b className="text-foreground">awan</b>).</p>
        <p>2. Di proyek <b className="text-foreground">awan</b> → Settings → Environment Variables, tambah <code className="text-foreground">VERCEL_ANALYTICS_TOKEN</code> berisi token tadi (Production).</p>
        <p>3. Redeploy. Statistik pengunjung langsung muncul di sini.</p>
      </CardContent>
    </Card>
  );
}

export default function Stats() {
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function load(fresh) {
    setBusy(true); setErr('');
    try {
      const r = await fetch(`/api/admin/stats?days=${days}${fresh ? '&fresh=1' : ''}`, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Gagal');
      setData(j);
    } catch (e) { setErr(e.message === 'Belum masuk' ? 'Sesi habis, muat ulang lalu masuk lagi.' : 'Gagal memuat statistik.'); }
    setBusy(false);
  }
  useEffect(() => { load(false); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  const v = data && data.visitors, a = data && data.activity;
  const today = v && v.daily ? v.daily[v.daily.length - 1] : null;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-border p-0.5">
          {[7, 14, 30].map((d) => <button key={d} type="button" onClick={() => setDays(d)} className={cn('cursor-pointer rounded px-3 py-1 text-sm', days === d ? 'bg-muted font-semibold' : 'text-muted-foreground')}>{d} hari</button>)}
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => load(true)} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <RefreshCw />}Muat ulang</Button>
        {data ? <span className="text-xs text-muted-foreground">Diperbarui {new Date(data.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · disimpan 10 menit</span> : null}
        {err ? <Badge tone="warn">{err}</Badge> : null}
      </div>

      {!data ? <p className="text-sm text-muted-foreground">{busy ? 'Memuat…' : ''}</p> : <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Pengunjung" value={v.total ? nf.format(v.total.visitors) : '—'} hint={today ? `jumlah harian · ${nf.format(today.visitors)} hari ini` : 'perlu token Vercel'} />
          <Kpi label="Halaman dilihat" value={v.total ? nf.format(v.total.pageviews) : '—'} hint={v.total && v.total.visitors ? `${(v.total.pageviews / v.total.visitors).toFixed(1)} per pengunjung` : ' '} />
          <Kpi label="Sesi photobooth" value={a.totals ? nf.format(a.totals.photobooth) : '—'} hint={a.totals ? `${nf.format(a.totals.share)} link QR dibuat` : ''} />
          <Kpi label="Sesi Jendela Efek" value={a.totals ? nf.format(a.totals.efek) : '—'} hint={a.totals ? `${nf.format(a.totals.duo)} foto duo` : ''} />
        </div>

        {v.configured && !v.error ? <>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Pengunjung per hari</CardTitle></CardHeader>
            <CardContent><Bars rows={v.daily} series={[{ key: 'visitors', label: 'Pengunjung', color: '#4D7CFF' }]} /></CardContent></Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Top title="Halaman terpopuler" rows={v.pages} />
            <Top title="Datang dari" rows={v.referrers} />
            <Top title="Negara" rows={v.countries} fmt={(c) => (COUNTRY && c && c.length === 2 ? COUNTRY.of(c) : c) || '—'} />
            <Top title="Perangkat" rows={v.devices} fmt={(d) => ({ mobile: 'HP', desktop: 'Desktop', tablet: 'Tablet' }[d] || d)} />
          </div>
        </> : <Setup error={v.error} />}

        {a.configured && !a.error ? <>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Sesi foto per hari</CardTitle><CardDescription>Dihitung dari hasil (after) yang tersimpan. File lebih dari 30 hari sudah terhapus otomatis.</CardDescription></CardHeader>
            <CardContent><Bars rows={a.daily} series={[{ key: 'photobooth', label: 'Photobooth', color: '#4D7CFF' }, { key: 'efek', label: 'Jendela Efek', color: '#ECEAE4' }]} /></CardContent></Card>
          {a.events.length ? <Top title="Sesi foto per event (30 hari terakhir)" rows={a.events.map((e) => ({ label: '/e/' + e.slug, pageviews: e.photos }))} /> : null}
        </> : a.error ? <Badge tone="warn">Aktivitas photobooth gagal dimuat: {a.error}</Badge> : null}
      </>}
    </div>
  );
}
