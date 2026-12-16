import { list } from '@vercel/blob';
import { unstable_cache } from 'next/cache';

const DAY = 86400000;
const ymd = (d) => new Date(d).toISOString().slice(0, 10);
const lastDays = (n, f = ymd) => Array.from({ length: n }, (_, i) => f(Date.now() - (n - 1 - i) * DAY));

/* ---------- Pengunjung: Vercel Web Analytics API ---------- */
const API = process.env.VERCEL_ANALYTICS_API || 'https://api.vercel.com'; // bisa diganti untuk tes

async function vercel(path, params, token) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(params || {})) if (v != null && v !== '') u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error && j.error.message) || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return j;
}

// cari projectId + teamId sekali saja (cukup token; nama proyek default "awan")
async function locate(token) {
  const name = process.env.VERCEL_ANALYTICS_PROJECT || process.env.VERCEL_PROJECT_ID || 'awan';
  const team = process.env.VERCEL_ANALYTICS_TEAM_ID || process.env.VERCEL_TEAM_ID || '';
  try { const p = await vercel('/v9/projects/' + encodeURIComponent(name), { teamId: team }, token); return { projectId: p.id, teamId: team || p.accountId }; } catch (e) { if (e.status !== 404 && e.status !== 403) throw e; }
  const { teams = [] } = await vercel('/v2/teams', { limit: 20 }, token);
  for (const t of teams) {
    try { const p = await vercel('/v9/projects/' + encodeURIComponent(name), { teamId: t.id }, token); return { projectId: p.id, teamId: t.id }; } catch {}
  }
  throw new Error('Proyek "' + name + '" tidak ditemukan untuk token ini');
}

async function visitors(days) {
  const token = process.env.VERCEL_ANALYTICS_TOKEN || '';
  if (!token) return { configured: false };
  try {
    const where = await locate(token);
    const base = { projectId: where.projectId, teamId: where.teamId, since: ymd(Date.now() - (days - 1) * DAY), until: ymd(Date.now() + DAY) };
    const agg = (by, limit) => vercel('/v1/query/web-analytics/visits/aggregate', { ...base, by, limit }, token).then((j) => j.data || []);
    const [daily, pages, refs, countries, devices] = await Promise.all([agg('day'), agg('requestPath', 8), agg('referrerHostname', 6), agg('country', 6), agg('deviceType', 4)]);
    const total = daily.reduce((a, d) => ({ pageviews: a.pageviews + (d.pageviews || 0), visitors: a.visitors + (d.visitors || 0) }), { pageviews: 0, visitors: 0 });
    // Vercel mengelompokkan per hari UTC
    const byDay = Object.fromEntries(daily.map((d) => [ymd(d.timestamp), d]));
    return {
      configured: true,
      total,
      daily: lastDays(days, ymd).map((day) => ({ day, pageviews: (byDay[day] || {}).pageviews || 0, visitors: (byDay[day] || {}).visitors || 0 })),
      pages: pages.map((p) => ({ label: p.requestPath, pageviews: p.pageviews, visitors: p.visitors })),
      referrers: refs.map((p) => ({ label: p.referrerHostname || '(langsung)', pageviews: p.pageviews, visitors: p.visitors })),
      countries: countries.map((p) => ({ label: p.country, pageviews: p.pageviews, visitors: p.visitors })),
      devices: devices.map((p) => ({ label: p.deviceType, pageviews: p.pageviews, visitors: p.visitors })),
    };
  } catch (e) {
    return { configured: true, error: String((e && e.message) || e) };
  }
}

/* ---------- Aktivitas photobooth: dihitung dari file di Blob ---------- */
async function listAll(prefix) {
  const out = []; let cursor;
  do { const r = await list({ prefix, limit: 1000, cursor }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor && out.length < 20000);
  return out;
}

async function activity(days) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { configured: false };
  // folder tanggal dibuat dari jam UTC di browser (toISOString), jadi pakai hari UTC juga
  const range = lastDays(days, ymd), from = range[0];
  const [efek, booth, duo, share, events] = await Promise.all(['efek/after/', 'photobooth/after/', 'duo/', 'share/', 'events/'].map(listAll));
  // satu sesi = satu kode sesi (awal nama file) per hari
  const sessions = (blobs) => {
    const per = Object.fromEntries(range.map((d) => [d, new Set()]));
    for (const b of blobs) { const [, , day, file = ''] = b.pathname.split('/'); if (day >= from && per[day]) per[day].add(file.split('-')[0]); }
    return range.map((d) => per[d].size);
  };
  const efekDaily = sessions(efek), boothDaily = sessions(booth);
  // sesi per event: nama file berakhiran -ev-<slug>.<ext>
  const evSes = {};
  for (const b of booth) { const f = b.pathname.split('/')[3] || ''; const m = /-ev-([a-z0-9-]+)\.[a-z0-9]+$/.exec(f); if (m) (evSes[m[1]] = evSes[m[1]] || new Set()).add(f.split('-')[0]); }
  const evCount = Object.fromEntries(Object.entries(evSes).map(([k, v]) => [k, v.size]));
  const recent = (blobs) => blobs.filter((b) => new Date(b.uploadedAt).getTime() > Date.now() - days * DAY).length;
  return {
    configured: true,
    daily: range.map((day, i) => ({ day, efek: efekDaily[i], photobooth: boothDaily[i] })),
    totals: { efek: efekDaily.reduce((a, b) => a + b, 0), photobooth: boothDaily.reduce((a, b) => a + b, 0), duo: recent(duo.filter((b) => b.pathname.endsWith('.json'))), share: recent(share.filter((b) => b.pathname.endsWith('.json'))) },
    events: events.filter((b) => b.pathname.endsWith('.json')).map((b) => ({ slug: b.pathname.slice(7, -5), photos: evCount[b.pathname.slice(7, -5)] || 0 })).sort((a, b) => b.photos - a.photos).slice(0, 8),
  };
}

async function compute(days) {
  const [v, a] = await Promise.all([visitors(days), activity(days).catch((e) => ({ configured: true, error: String(e.message || e) }))]);
  return { days, visitors: v, activity: a, at: new Date().toISOString() };
}

// disimpan 10 menit supaya tidak boros kuota API Vercel & Blob
export const getStats = (days) => unstable_cache(() => compute(days), ['admin-stats', String(days)], { revalidate: 600, tags: ['stats'] })();
