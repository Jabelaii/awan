'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { upload } from '@vercel/blob/client';
import { ArrowDown, ArrowUp, Eye, ExternalLink, History, ImageUp, LogOut, Plus, Save, Trash2, Camera, Check, Loader2, Undo2 } from 'lucide-react';
import Stats from './Stats';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Separator, Textarea, cn } from '../ui';

const SECTIONS = [
  ['statistik', 'Statistik'],
  ['profil', 'Profil & hero'],
  ['tentang', 'Tentang & skill'],
  ['pengalaman', 'Pengalaman'],
  ['proyek', 'Proyek'],
  ['brand', 'Brand lain'],
  ['playground', 'Playground'],
  ['cv', 'CV'],
  ['kontak', 'Kontak & SEO'],
  ['riwayat', 'Riwayat'],
  ['photobooth', 'Photobooth'],
];

// ubah nilai di path "a.b.0.c" tanpa mutasi
function setIn(obj, path, val) {
  const [k, ...rest] = path;
  const copy = Array.isArray(obj) ? obj.slice() : { ...obj };
  copy[k] = rest.length ? setIn(obj[k], rest, val) : val;
  return copy;
}
const get = (obj, path) => path.reduce((o, k) => (o == null ? o : o[k]), obj);

function Field({ label, hint, multiline, rows = 3, value, onChange, placeholder }) {
  const C = multiline ? Textarea : Input;
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <C value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={multiline ? rows : undefined} />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function slug(t) { return String(t || 'file').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'file'; }

function MediaField({ label, value, onChange, kind }) {
  const [busy, setBusy] = useState(0), [err, setErr] = useState('');
  const ref = useRef(null);
  const accept = kind === 'video' ? 'video/mp4,video/webm' : kind === 'pdf' ? 'application/pdf' : 'image/jpeg,image/png,image/webp';
  async function pick(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'application/pdf': 'pdf' }[f.type];
    if (!ext) { setErr('Format tidak didukung.'); return; }
    setErr(''); setBusy(1);
    try {
      const name = Date.now().toString(36) + '-' + slug(f.name.replace(/\.[^.]+$/, '')) + '.' + ext;
      await upload('media/' + name, f, { access: 'private', handleUploadUrl: '/api/efek-upload', contentType: f.type, onUploadProgress: (p) => setBusy(Math.max(1, Math.round(p.percentage))) });
      onChange('/api/media?f=' + name);
    } catch (x) { setErr('Upload gagal. ' + (String(x && x.message).includes('Belum masuk') ? 'Sesi habis, masuk lagi.' : 'Coba lagi.')); }
    setBusy(0);
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <div className="flex gap-3">
        <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted">
          {value && kind === 'pdf' ? <span className="text-xs font-semibold text-muted-foreground">PDF</span> : value ? (kind === 'video' ? <video src={value} muted playsInline className="h-full w-full object-cover" /> : <img src={value} alt="" className="h-full w-full object-cover" />) : <ImageUp className="text-muted-foreground" />}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <Input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={kind === 'video' ? '/assets/media/....mp4' : kind === 'pdf' ? '/assets/....pdf' : '/assets/media/....jpg'} />
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => ref.current.click()} disabled={!!busy}>
              {busy ? <><Loader2 className="animate-spin" />{busy}%</> : <><ImageUp />Upload {kind === 'video' ? 'video' : kind === 'pdf' ? 'PDF' : 'gambar'}</>}
            </Button>
            {value ? <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>Kosongkan</Button> : null}
            <input ref={ref} type="file" accept={accept} hidden onChange={pick} />
          </div>
          {err ? <p className="text-xs text-destructive">{err}</p> : null}
        </div>
      </div>
    </div>
  );
}

function ListEditor({ items, onChange, make, title, render, addLabel = 'Tambah' }) {
  const [confirm, setConfirm] = useState(-1);
  const move = (i, d) => { const a = items.slice(); const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
  return (
    <div className="flex flex-col gap-3">
      {items.map((it, i) => (
        <Card key={i} className="bg-background">
          <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
            <span className="text-xs tabular-nums text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
            <span className="flex-1 truncate text-sm font-semibold">{title(it) || 'Tanpa judul'}</span>
            <Button type="button" variant="ghost" size="icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Naikkan"><ArrowUp /></Button>
            <Button type="button" variant="ghost" size="icon" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Turunkan"><ArrowDown /></Button>
            {confirm === i
              ? <Button type="button" variant="destructive" size="sm" onClick={() => { onChange(items.filter((_, j) => j !== i)); setConfirm(-1); }}>Yakin hapus?</Button>
              : <Button type="button" variant="ghost" size="icon" onClick={() => { setConfirm(i); setTimeout(() => setConfirm(-1), 3000); }} aria-label="Hapus"><Trash2 /></Button>}
          </div>
          <div className="grid gap-4 p-4">{render(it, (k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x))))}</div>
        </Card>
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...items, make()])} className="self-start"><Plus />{addLabel}</Button>
    </div>
  );
}

const PG_FILTERS = [['game', 'Game'], ['3d', '3D'], ['audio', 'Audio'], ['kamera', 'Kamera']];
const PG_GAMES = [['stack', 'Numpuk Tiket'], ['bug', 'Tangkap Bug'], ['fish', 'Mancing']];
const csv = (a) => (a || []).join(', ');
const uncsv = (t) => String(t || '').split(',').map((x) => x.trim()).filter(Boolean);

function Toggle({ label, checked, onChange }) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent/15">
      <input type="checkbox" className="accent-[#4D7CFF]" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />{label}
    </label>
  );
}

function PgCard({ x, set }) {
  const isGame = x.kind === 'game';
  const tags = x.tags || [];
  return <>
    <div className="flex flex-wrap items-center gap-2">
      <Toggle label="Tampilkan" checked={x.visible !== false} onChange={(v) => set('visible', v)} />
      <Toggle label="Badge “Baru”" checked={!!x.badge} onChange={(v) => set('badge', v ? 'Baru' : '')} />
      {isGame ? <Badge>Mini game, main di halaman</Badge> : null}
    </div>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Judul" value={x.title} onChange={(v) => set('title', v)} /><Field label="Label kecil (pisahkan koma)" value={csv(x.labels)} onChange={(v) => set('labels', uncsv(v))} placeholder="Kamera, Shader" /></div>
    <Field label="Deskripsi" multiline rows={2} value={x.desc} onChange={(v) => set('desc', v)} />
    <div className="flex flex-col gap-1.5">
      <Label>Muncul di filter</Label>
      <div className="flex flex-wrap gap-2">{PG_FILTERS.map(([k, n]) => <Toggle key={k} label={n} checked={tags.includes(k)} onChange={(v) => set('tags', v ? [...tags, k] : tags.filter((t) => t !== k))} />)}</div>
    </div>
    {isGame
      ? <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5"><Label>Game</Label>
            <select className="h-9 rounded-md border border-border bg-background px-2 text-sm" value={x.game} onChange={(e) => set('game', e.target.value)}>{PG_GAMES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          </div>
          <Field label="Teks tombol" value={x.cta} onChange={(v) => set('cta', v)} />
        </div>
      : <>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Link" value={x.url} onChange={(v) => set('url', v)} placeholder="/playground/... atau https://..." hint="Link luar otomatis dibuka di tab baru" /><Field label="Teks tombol" value={x.cta} onChange={(v) => set('cta', v)} /></div>
          <MediaField label="Gambar kartu" kind="image" value={x.image} onChange={(v) => set('image', v)} />
        </>}
  </>;
}

function Section({ title, desc, children }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle>{desc ? <CardDescription>{desc}</CardDescription> : null}</CardHeader>
      <CardContent className="grid gap-4">{children}</CardContent>
    </Card>
  );
}

function HistoryPanel({ onRestored }) {
  const [items, setItems] = useState(null), [busy, setBusy] = useState('');
  const load = () => fetch('/api/admin/history', { cache: 'no-store' }).then((r) => r.json()).then((j) => setItems(j.items || [])).catch(() => setItems([]));
  useEffect(() => { load(); }, []);
  async function restore(id) {
    setBusy(id);
    const r = await fetch('/api/admin/history', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
    setBusy('');
    if (r.ok) { onRestored(await r.json()); load(); }
  }
  return (
    <Section title="Riwayat simpan" desc="Tiap kali kamu klik Simpan, versinya dicatat di sini. Pulihkan kalau ada yang salah.">
      {items === null ? <p className="text-sm text-muted-foreground">Memuat…</p> : !items.length ? <p className="text-sm text-muted-foreground">Belum ada riwayat. Riwayat mulai tercatat setelah simpan pertama.</p> : (
        <div className="flex flex-col divide-y divide-border">
          {items.map((h, i) => (
            <div key={h.id} className="flex items-center gap-3 py-2.5">
              <History className="size-4 text-muted-foreground" />
              <span className="flex-1 text-sm">{new Date(h.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              {i === 0 ? <Badge tone="success">Sekarang</Badge> : <Button size="sm" variant="outline" onClick={() => restore(h.id)} disabled={!!busy}>{busy === h.id ? <Loader2 className="animate-spin" /> : <Undo2 />}Pulihkan</Button>}
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

export default function Editor({ initial, me, storage }) {
  const [data, setData] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [tab, setTab] = useState('statistik');
  // tab aktif ikut di alamat (#cv, #photobooth, ...) supaya bisa di-refresh / dibagikan
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); if (SECTIONS.some(([k]) => k === h)) setTab(h); };
    read(); window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  useEffect(() => { if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab); }, [tab]);
  const [state, setState] = useState({ s: 'idle', msg: '' });
  const dirty = useMemo(() => JSON.stringify(data) !== saved, [data, saved]);
  const up = (path) => (v) => setData((d) => setIn(d, path, v));
  const f = (path, label, extra = {}) => <Field label={label} value={get(data, path)} onChange={up(path)} {...extra} />;

  useEffect(() => {
    const h = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h);
  }, [dirty]);
  useEffect(() => {
    const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  // pratinjau: simpan draft, lalu buka halaman di tab baru (tab dibuka duluan supaya tidak diblokir browser)
  const page = tab === 'playground' ? '/playground' : tab === 'cv' ? '/cv' : '/';
  async function preview() {
    const w = window.open('', '_blank');
    setState({ s: 'saving', msg: '' });
    try {
      const r = await fetch('/api/admin/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Gagal membuat pratinjau');
      if (w) w.location.href = page; else window.open(page, '_blank');
      setState({ s: 'idle', msg: '' });
    } catch (e) { if (w) w.close(); setState({ s: 'err', msg: e.message }); }
  }
  async function save() {
    if (!dirty || state.s === 'saving') return;
    setState({ s: 'saving', msg: '' });
    try {
      const r = await fetch('/api/admin/content', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Gagal menyimpan');
      setData(j); setSaved(JSON.stringify(j));
      setState({ s: 'ok', msg: 'Tersimpan. Website sudah diperbarui.' });
      setTimeout(() => setState((x) => (x.s === 'ok' ? { s: 'idle', msg: '' } : x)), 4000);
    } catch (e) { setState({ s: 'err', msg: e.message }); }
  }
  function restored(j) { setData(j); setSaved(JSON.stringify(j)); setState({ s: 'ok', msg: 'Versi lama dipulihkan.' }); }

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border p-4 md:flex">
        <a href="/" className="text-lg font-black uppercase tracking-tight">Awan®</a>
        <p className="mb-6 text-xs text-muted-foreground">Dashboard</p>
        <nav className="flex flex-col gap-1">
          {SECTIONS.filter(([k]) => k !== 'photobooth').map(([k, t]) => (
            <button key={k} onClick={() => setTab(k)} className={cn('rounded-md px-3 py-2 text-left text-sm transition-colors cursor-pointer', tab === k ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}>{t}</button>
          ))}
          <Separator className="my-3" />
          <button onClick={() => setTab('photobooth')} className={cn('flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors', tab === 'photobooth' ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}><Camera className="size-4" />Photobooth</button>
          <p className="px-3 text-xs text-muted-foreground">Galeri kiriman, event, frame</p>
        </nav>
        <div className="mt-auto flex items-center gap-2 border-t border-border pt-4">
          {me.avatar ? <img src={me.avatar} alt="" className="size-8 rounded-full" /> : <div className="grid size-8 place-items-center rounded-full bg-muted text-xs font-bold">A</div>}
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{me.name}</p><p className="truncate text-xs text-muted-foreground">{me.via === 'github' ? '@' + me.login : 'kunci admin'}</p></div>
          <form action="/api/auth/logout" method="post"><Button variant="ghost" size="icon" aria-label="Keluar"><LogOut /></Button></form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/90 px-5 py-3 backdrop-blur">
          <select value={tab} onChange={(e) => setTab(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm md:hidden">
            {SECTIONS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <h1 className="hidden text-sm font-semibold md:block">{SECTIONS.find((s) => s[0] === tab)[1]}</h1>
          <div className="flex-1" />
          {state.s === 'err' ? <Badge tone="warn">{state.msg}</Badge> : state.s === 'ok' ? <Badge tone="success"><Check className="size-3" />{state.msg}</Badge> : dirty ? <Badge tone="accent">Belum disimpan</Badge> : null}
          {['photobooth', 'statistik', 'riwayat'].includes(tab) ? null : <Button type="button" variant="outline" size="sm" onClick={preview} disabled={!dirty || state.s === 'saving' || !storage} title="Lihat perubahan dulu sebelum disimpan"><Eye />Pratinjau</Button>}
          <Button asChild="a" href={tab === 'photobooth' ? '/playground/photobooth' : page} target="_blank" rel="noopener" variant="outline" size="sm"><ExternalLink />Lihat website</Button>
          {tab === 'photobooth' ? null : <Button onClick={save} disabled={!dirty || state.s === 'saving' || !storage} size="sm" variant="accent">{state.s === 'saving' ? <Loader2 className="animate-spin" /> : <Save />}Simpan</Button>}
        </header>

        {tab === 'photobooth' ? <iframe src="/playground/efek-galeri?embed=1" title="Admin photobooth" className="w-full flex-1 border-0" style={{ minHeight: 'calc(100vh - 57px)' }} /> : null}
        <main className={cn('mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 pb-24', tab === 'photobooth' && 'hidden', tab === 'statistik' && 'max-w-5xl')}>
          {!storage ? <p className="rounded-md bg-yellow-500/15 px-3 py-2 text-sm text-yellow-400">Penyimpanan belum tersambung di lingkungan ini, jadi perubahan tidak bisa disimpan.</p> : null}

          {tab === 'profil' && (
            <Section title="Profil & hero" desc="Bagian paling atas homepage.">
              <div className="grid gap-4 sm:grid-cols-2">{f(['hero', 'firstName'], 'Nama depan')}{f(['hero', 'lastName'], 'Nama belakang')}</div>
              {f(['hero', 'tagline'], 'Tagline')}
              <div className="grid gap-4 sm:grid-cols-2">{f(['hero', 'status'], 'Status', { hint: 'Contoh: Terbuka untuk full-time / remote' })}{f(['hero', 'year'], 'Label kecil kiri atas')}</div>
              {f(['hero', 'cvUrl'], 'Link CV (PDF)')}
              <div className="flex flex-col gap-1.5">
                <Label>Teks berjalan (ticker)</Label>
                <ListEditor items={data.hero.ticker.map((t) => ({ t }))} onChange={(a) => up(['hero', 'ticker'])(a.map((x) => x.t))} make={() => ({ t: '' })} title={(x) => x.t} addLabel="Tambah teks" render={(x, set) => <Input value={x.t} onChange={(e) => set('t', e.target.value)} />} />
              </div>
            </Section>
          )}

          {tab === 'tentang' && (
            <>
              <Section title="Tentang" desc="Bagian (001) di homepage.">
                {f(['about', 'label'], 'Label judul', { hint: 'Tampil sebagai “(001) — …”' })}
                {f(['about', 'text'], 'Teks perkenalan', { multiline: true, rows: 6 })}
                <MediaField label="Foto" kind="image" value={data.about.photo} onChange={up(['about', 'photo'])} />
                <div className="grid gap-4 sm:grid-cols-2">{f(['about', 'caption'], 'Keterangan foto')}{f(['about', 'photoAlt'], 'Teks alternatif foto', { hint: 'Untuk pembaca layar' })}</div>
              </Section>
              <Section title="Skill" desc="Kelompok skill di samping teks perkenalan.">
                <ListEditor items={data.about.skills} onChange={up(['about', 'skills'])} make={() => ({ label: '', items: '' })} title={(x) => x.label} addLabel="Tambah kelompok"
                  render={(x, set) => <><Field label="Nama kelompok" value={x.label} onChange={(v) => set('label', v)} /><Field label="Isi (pisahkan dengan koma)" multiline rows={2} value={x.items} onChange={(v) => set('items', v)} /></>} />
              </Section>
            </>
          )}

          {tab === 'pengalaman' && (
            <Section title="Pengalaman" desc="Bagian (002). Urutan di sini = urutan di website.">
              {f(['experience', 'label'], 'Label judul')}
              <ListEditor items={data.experience.items} onChange={up(['experience', 'items'])} make={() => ({ role: '', company: '', period: '' })} title={(x) => [x.role, x.company].filter(Boolean).join(' · ')} addLabel="Tambah pengalaman"
                render={(x, set) => <div className="grid gap-4 sm:grid-cols-3"><Field label="Posisi" value={x.role} onChange={(v) => set('role', v)} /><Field label="Perusahaan" value={x.company} onChange={(v) => set('company', v)} /><Field label="Periode" value={x.period} onChange={(v) => set('period', v)} placeholder="Jan 2023 — sekarang" /></div>} />
            </Section>
          )}

          {tab === 'proyek' && (
            <Section title="Proyek pilihan" desc="Bagian (003). Nomor 01, 02, … dan posisi kiri/kanan otomatis mengikuti urutan.">
              {f(['projects', 'label'], 'Label judul')}
              <ListEditor items={data.projects.items} onChange={up(['projects', 'items'])} make={() => ({ tags: '', title: '', desc: '', linkText: 'Kunjungi ↗', url: '', video: '', poster: '', alt: '' })} title={(x) => x.title} addLabel="Tambah proyek"
                render={(x, set) => <>
                  <div className="grid gap-4 sm:grid-cols-2"><Field label="Judul" value={x.title} onChange={(v) => set('title', v)} /><Field label="Teknologi" value={x.tags} onChange={(v) => set('tags', v)} placeholder="Shopify · Liquid · OS 2.0" /></div>
                  <Field label="Deskripsi" multiline rows={3} value={x.desc} onChange={(v) => set('desc', v)} />
                  <div className="grid gap-4 sm:grid-cols-2"><Field label="Link" value={x.url} onChange={(v) => set('url', v)} placeholder="https://..." /><Field label="Teks link" value={x.linkText} onChange={(v) => set('linkText', v)} /></div>
                  <MediaField label="Video (loop, tanpa suara)" kind="video" value={x.video} onChange={(v) => set('video', v)} />
                  <MediaField label="Gambar sampul / poster" kind="image" value={x.poster} onChange={(v) => set('poster', v)} />
                  <Field label="Deskripsi media" value={x.alt} onChange={(v) => set('alt', v)} hint="Untuk pembaca layar, jelaskan isi video/gambar" />
                </>} />
            </Section>
          )}

          {tab === 'brand' && (
            <Section title="Brand lain" desc="Daftar di bawah proyek.">
              {f(['brands', 'intro'], 'Teks pengantar')}
              <ListEditor items={data.brands.items} onChange={up(['brands', 'items'])} make={() => ({ name: '', tag: '', note: '', url: '' })} title={(x) => x.name} addLabel="Tambah brand"
                render={(x, set) => <>
                  <div className="grid gap-4 sm:grid-cols-2"><Field label="Nama" value={x.name} onChange={(v) => set('name', v)} /><Field label="Link" value={x.url} onChange={(v) => set('url', v)} placeholder="https://..." /></div>
                  <Field label="Label singkat" value={x.tag} onChange={(v) => set('tag', v)} placeholder="Shopify · tema custom" />
                  <Field label="Keterangan" multiline rows={2} value={x.note} onChange={(v) => set('note', v)} />
                </>} />
            </Section>
          )}

          {tab === 'kontak' && (
            <>
              <Section title="Kontak" desc="Bagian (005) di bawah homepage.">
                {f(['contact', 'label'], 'Label')}
                {f(['contact', 'email'], 'Email')}
                <ListEditor items={data.contact.links} onChange={up(['contact', 'links'])} make={() => ({ label: '', url: '' })} title={(x) => x.label} addLabel="Tambah link"
                  render={(x, set) => <div className="grid gap-4 sm:grid-cols-2"><Field label="Teks" value={x.label} onChange={(v) => set('label', v)} placeholder="LinkedIn ↗" /><Field label="Link" value={x.url} onChange={(v) => set('url', v)} /></div>} />
                {f(['playgroundBand'], 'Teks pita Playground', { hint: 'Tampil sebagai “(004) — …”' })}
                {f(['footer', 'coords'], 'Teks footer')}
              </Section>
              <Section title="SEO" desc="Judul dan deskripsi untuk Google dan pratinjau link.">
                {f(['meta', 'title'], 'Judul halaman')}
                {f(['meta', 'description'], 'Deskripsi (Google)', { multiline: true, rows: 2 })}
                {f(['meta', 'ogDescription'], 'Deskripsi (pratinjau medsos)', { multiline: true, rows: 2 })}
              </Section>
            </>
          )}

          {tab === 'playground' && (
            <>
              <Section title="Halaman Playground" desc="Bagian atas /playground.">
                {f(['playground', 'lede'], 'Teks pembuka', { multiline: true, rows: 2 })}
                <div className="grid gap-4 sm:grid-cols-2">{f(['playground', 'title'], 'Judul tab / SEO')}{f(['playground', 'description'], 'Deskripsi (Google)')}</div>
                <Field label="Pita berjalan (pisahkan koma)" value={csv(data.playground.tape)} onChange={(v) => up(['playground', 'tape'])(uncsv(v))} />
              </Section>
              <Section title="Kartu eksperimen" desc="Grid “Semua eksperimen”. Jumlah di judul dan angka filter dihitung otomatis. Game Roblox diatur di bawah, otomatis ikut masuk grid.">
                <ListEditor items={data.playground.cards} onChange={up(['playground', 'cards'])} make={() => ({ kind: 'link', tags: [], labels: [], title: '', desc: '', cta: 'Buka ↗', url: '', image: '', badge: 'Baru', visible: true })} title={(x) => (x.visible === false ? '(disembunyikan) ' : '') + x.title} addLabel="Tambah kartu" render={(x, set) => <PgCard x={x} set={set} />} />
              </Section>
              <Section title="Game Roblox" desc="Tampil di grid (filter Roblox) dan di bagian Game Roblox.">
                {f(['playground', 'roblox', 'intro'], 'Teks pengantar')}
                <div className="grid gap-4 sm:grid-cols-2">{f(['playground', 'roblox', 'cardCta'], 'Teks tombol di grid')}{f(['playground', 'roblox', 'cta'], 'Teks tombol di bagian Roblox')}</div>
                <ListEditor items={data.playground.roblox.items} onChange={up(['playground', 'roblox', 'items'])} make={() => ({ title: '', status: 'Beta', desc: '', image: '', alt: '', url: 'https://www.roblox.com/games/', visible: true })} title={(x) => (x.visible === false ? '(disembunyikan) ' : '') + x.title} addLabel="Tambah game"
                  render={(x, set) => <>
                    <div className="flex flex-wrap gap-2"><Toggle label="Tampilkan" checked={x.visible !== false} onChange={(v) => set('visible', v)} /></div>
                    <div className="grid gap-4 sm:grid-cols-2"><Field label="Judul" value={x.title} onChange={(v) => set('title', v)} /><Field label="Status" value={x.status} onChange={(v) => set('status', v)} placeholder="Beta / Horor co-op" /></div>
                    <Field label="Deskripsi" multiline rows={3} value={x.desc} onChange={(v) => set('desc', v)} />
                    <Field label="Link Roblox" value={x.url} onChange={(v) => set('url', v)} />
                    <MediaField label="Thumbnail" kind="image" value={x.image} onChange={(v) => set('image', v)} />
                    <Field label="Teks alternatif thumbnail" value={x.alt} onChange={(v) => set('alt', v)} />
                  </>} />
              </Section>
            </>
          )}

          {tab === 'cv' && (
            <>
              <Section title="Tombol unduh CV" desc="Link CV di homepage. Bisa PDF yang di-upload (misalnya ekspor dari Figma), atau halaman /cv yang dibuat dari data di bawah.">
                <MediaField label="Link CV" kind="pdf" value={data.hero.cvUrl} onChange={up(['hero', 'cvUrl'])} />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant={data.hero.cvUrl === '/cv' ? 'accent' : 'outline'} onClick={() => up(['hero', 'cvUrl'])('/cv')}>Pakai halaman /cv</Button>
                  <Button asChild="a" href="/cv" target="_blank" rel="noopener" size="sm" variant="ghost"><ExternalLink />Buka /cv (cetak jadi PDF)</Button>
                </div>
                <p className="text-xs text-muted-foreground">Perubahan di bawah tampil di /cv setelah disimpan. File PDF yang di-upload tidak ikut berubah.</p>
              </Section>
              <Section title="Identitas & ringkasan">
                <div className="grid gap-4 sm:grid-cols-2">{f(['cv', 'name'], 'Nama')}{f(['cv', 'role'], 'Posisi')}</div>
                <MediaField label="Foto" kind="image" value={data.cv.photo} onChange={up(['cv', 'photo'])} />
                {f(['cv', 'summary'], 'Ringkasan', { multiline: true, rows: 5 })}
              </Section>
              <Section title="Pengalaman kerja" desc="Satu baris = satu poin.">
                <ListEditor items={data.cv.experience} onChange={up(['cv', 'experience'])} make={() => ({ role: '', company: '', meta: '', period: '', bullets: [] })} title={(x) => [x.role, x.company].filter(Boolean).join(' · ')} addLabel="Tambah pengalaman"
                  render={(x, set) => <>
                    <div className="grid gap-4 sm:grid-cols-2"><Field label="Posisi" value={x.role} onChange={(v) => set('role', v)} /><Field label="Periode" value={x.period} onChange={(v) => set('period', v)} placeholder="Jan 2023 – Sekarang" /></div>
                    <div className="grid gap-4 sm:grid-cols-2"><Field label="Perusahaan" value={x.company} onChange={(v) => set('company', v)} /><Field label="Keterangan" value={x.meta} onChange={(v) => set('meta', v)} placeholder="Penuh Waktu · Bandung" /></div>
                    <Field label="Poin-poin" multiline rows={7} value={(x.bullets || []).join('\n')} onChange={(v) => set('bullets', v.split('\n'))} />
                  </>} />
              </Section>
              <Section title="Proyek pilihan">
                <ListEditor items={data.cv.projects} onChange={up(['cv', 'projects'])} make={() => ({ name: '', url: '', tags: '', desc: '' })} title={(x) => x.name} addLabel="Tambah proyek"
                  render={(x, set) => <>
                    <div className="grid gap-4 sm:grid-cols-2"><Field label="Nama (domain)" value={x.name} onChange={(v) => set('name', v)} /><Field label="Link" value={x.url} onChange={(v) => set('url', v)} placeholder="https://..." /></div>
                    <Field label="Teknologi" value={x.tags} onChange={(v) => set('tags', v)} placeholder="Shopify · Liquid" />
                    <Field label="Deskripsi" multiline rows={2} value={x.desc} onChange={(v) => set('desc', v)} />
                  </>} />
              </Section>
              <Section title="Kontak">
                <ListEditor items={data.cv.contacts} onChange={up(['cv', 'contacts'])} make={() => ({ label: '', value: '', url: '' })} title={(x) => x.label} addLabel="Tambah kontak"
                  render={(x, set) => <div className="grid gap-4 sm:grid-cols-3"><Field label="Label" value={x.label} onChange={(v) => set('label', v)} /><Field label="Isi" value={x.value} onChange={(v) => set('value', v)} /><Field label="Link (opsional)" value={x.url} onChange={(v) => set('url', v)} /></div>} />
              </Section>
              <Section title="Keahlian">
                <ListEditor items={data.cv.skills} onChange={up(['cv', 'skills'])} make={() => ({ label: '', items: '' })} title={(x) => x.label} addLabel="Tambah kelompok"
                  render={(x, set) => <><Field label="Kelompok" value={x.label} onChange={(v) => set('label', v)} /><Field label="Isi (pisahkan koma)" multiline rows={2} value={x.items} onChange={(v) => set('items', v)} /></>} />
              </Section>
              <Section title="Pendidikan & bahasa">
                <ListEditor items={data.cv.education} onChange={up(['cv', 'education'])} make={() => ({ degree: '', school: '', note: '' })} title={(x) => x.degree} addLabel="Tambah pendidikan"
                  render={(x, set) => <><div className="grid gap-4 sm:grid-cols-2"><Field label="Jurusan" value={x.degree} onChange={(v) => set('degree', v)} /><Field label="Kampus · tahun" value={x.school} onChange={(v) => set('school', v)} /></div><Field label="Catatan" multiline rows={2} value={x.note} onChange={(v) => set('note', v)} /></>} />
                <Field label="Bahasa (satu per baris)" multiline rows={2} value={data.cv.languages.join('\n')} onChange={(v) => up(['cv', 'languages'])(v.split('\n'))} />
              </Section>
              <Section title="Proyek lainnya" desc="Daftar domain di kolom kanan.">
                <ListEditor items={data.cv.otherProjects} onChange={up(['cv', 'otherProjects'])} make={() => ({ group: '', items: '' })} title={(x) => x.group} addLabel="Tambah kelompok"
                  render={(x, set) => <><Field label="Kelompok" value={x.group} onChange={(v) => set('group', v)} /><Field label="Domain (pisahkan koma)" multiline rows={2} value={x.items} onChange={(v) => set('items', v)} /></>} />
              </Section>
            </>
          )}

          {tab === 'statistik' && <Stats />}

          {tab === 'riwayat' && <HistoryPanel onRestored={restored} />}

          {data.updatedAt ? <p className="text-xs text-muted-foreground">Terakhir disimpan {new Date(data.updatedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}{data.updatedBy ? ' oleh ' + data.updatedBy : ''}.</p> : null}
        </main>
      </div>
    </div>
  );
}
