import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto';

// Sesi admin: cookie "awan_admin" = base64url(JSON).tanda-tangan HMAC. Tanpa database.
export const COOKIE = 'awan_admin';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function secret() {
  const s = process.env.AUTH_SECRET || '';
  if (s.length >= 16) return s;
  // cadangan: turunan dari kunci admin yang sudah ada, supaya tidak wajib env baru
  const k = process.env.EFEK_ADMIN_KEY || '';
  return k.length >= 8 ? createHash('sha256').update('awan-admin-session:' + k).digest('hex') : '';
}
const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (data, key) => createHmac('sha256', key).update(data).digest('base64url');

export function makeSession(user) {
  const key = secret();
  if (!key) throw new Error('AUTH_SECRET belum diset');
  const body = b64(JSON.stringify({ u: user.login, n: user.name || user.login, a: user.avatar || '', via: user.via, exp: Date.now() + MAX_AGE * 1000 }));
  return `${body}.${sign(body, key)}`;
}

export function readSession(value) {
  const key = secret();
  if (!key || !value || typeof value !== 'string') return null;
  const [body, sig] = value.split('.');
  if (!body || !sig) return null;
  const want = sign(body, key);
  if (want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString());
    return s.exp > Date.now() ? s : null;
  } catch { return null; }
}

// dari header Cookie mentah (dipakai di pages/api)
export function sessionFromCookieHeader(header) {
  const m = String(header || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  return m ? readSession(decodeURIComponent(m[1])) : null;
}

export const cookieOptions = (maxAge = MAX_AGE) => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge });

export const adminLogin = () => (process.env.ADMIN_GITHUB || 'Jabelaii').toLowerCase();
export const nonce = () => randomBytes(16).toString('base64url');

export function keyMatches(given) {
  const k = process.env.EFEK_ADMIN_KEY || '';
  const g = String(given || '');
  return k.length >= 8 && g.length === k.length && timingSafeEqual(Buffer.from(g), Buffer.from(k));
}

// API photobooth: boleh pakai kunci admin (header x-admin-key) ATAU sesi dashboard.
// Sesi hanya berlaku kalau header x-admin-key ikut dikirim (nilai apa saja, mis. "session"):
// header custom tidak bisa dipasang situs lain tanpa izin CORS, jadi aman dari CSRF.
export function adminFromReq(req) {
  const h = req.headers || {};
  const got = h['x-admin-key'];
  if (got == null) return false;
  if (keyMatches(got)) return true;
  return !!sessionFromCookieHeader(h.cookie);
}
