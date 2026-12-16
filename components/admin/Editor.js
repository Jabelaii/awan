'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { upload } from '@vercel/blob/client';
import { ArrowDown, ArrowUp, ExternalLink, History, ImageUp, LogOut, Plus, Save, Trash2, Camera, Check, Loader2, Undo2 } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Separator, Textarea, cn } from '../ui';

const SECTIONS = [
  ['profil', 'Profil & hero'],
  ['tentang', 'Tentang & skill'],
  ['pengalaman', 'Pengalaman'],
  ['proyek', 'Proyek'],
  ['brand', 'Brand lain'],
  ['kontak', 'Kontak & SEO'],
  ['riwayat', 'Riwayat'],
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
  const accept = kind === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp';
  async function pick(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' }[f.type];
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
          {value ? (kind === 'video' ? <video src={value} muted playsInline className="h-full w-full object-cover" /> : <img src={value} alt="" className="h-full w-full object-cover" />) : <ImageUp className="text-muted-foreground" />}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <Input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={kind === 'video' ? '/assets/media/....mp4' : '/assets/media/....jpg'} />
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => ref.current.click()} disabled={!!busy}>
              {busy ? <><Loader2 className="animate-spin" />{busy}%</> : <><ImageUp />Upload {kind === 'video' ? 'video' : 'gambar'}</>}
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
  const [tab, setTab] = useState('profil');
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
          {SECTIONS.map(([k, t]) => (
            <button key={k} onClick={() => setTab(k)} className={cn('rounded-md px-3 py-2 text-left text-sm transition-colors cursor-pointer', tab === k ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}>{t}</button>
          ))}
          <Separator className="my-3" />
          <a href="/playground/efek-galeri" className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground"><Camera className="size-4" />Photobooth</a>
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
          <Button asChild="a" href="/" target="_blank" rel="noopener" variant="outline" size="sm"><ExternalLink />Lihat website</Button>
          <Button onClick={save} disabled={!dirty || state.s === 'saving' || !storage} size="sm" variant="accent">{state.s === 'saving' ? <Loader2 className="animate-spin" /> : <Save />}Simpan</Button>
        </header>

        <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 pb-24">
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

          {tab === 'riwayat' && <HistoryPanel onRestored={restored} />}

          {data.updatedAt ? <p className="text-xs text-muted-foreground">Terakhir disimpan {new Date(data.updatedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}{data.updatedBy ? ' oleh ' + data.updatedBy : ''}.</p> : null}
        </main>
      </div>
    </div>
  );
}
