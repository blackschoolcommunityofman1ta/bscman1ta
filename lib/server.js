import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import crypto from 'crypto';

export const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

// Hapus file media dari bucket Supabase Storage saat postingan dihapus/kedaluwarsa
export async function removeMediaFiles(paths) {
  const list = (Array.isArray(paths) ? paths : [paths]).filter((p) => typeof p === 'string' && p.trim());
  if (!list.length) return;
  try { await db.storage.from('post-media').remove(list); } catch {}
}

// Panggil fungsi database (lihat supabase/migration.sql)
export async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  return data;
}

export const json = (data, status = 200) => NextResponse.json(data, { status });
export const fail = (error, status = 400, extra) => json({ error, ...extra }, status);

// Semua error server dikirim sebagai JSON supaya tampil di layar, bukan gagal diam-diam
export const safe = (fn) => async (req) => {
  try { return await fn(req); }
  catch (e) { return fail('Server: ' + (e.message || 'error'), 500); }
};

export const sha = (s) => crypto.createHash('sha256').update(s + process.env.IP_SALT).digest('hex');
export const ipHash = () => sha((headers().get('x-forwarded-for') || 'unknown').split(',')[0].trim());

const hmac = (s) => crypto.createHmac('sha256', process.env.ADMIN_SECRET).update(s).digest('base64url');
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const cookieOpts = (maxAge, sameSite = 'lax') => ({ httpOnly: true, sameSite, secure: process.env.NODE_ENV === 'production', maxAge, path: '/' });

// Token bertanda tangan: data.kedaluwarsa.tandatangan
const makeToken = (data, seconds) => {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + seconds * 1000 })).toString('base64url');
  return body + '.' + hmac(body);
};
const readToken = (t) => {
  const [body, sig] = String(t || '').split('.');
  if (!body || !sig || !same(sig, hmac(body))) return null;
  try { const d = JSON.parse(Buffer.from(body, 'base64url')); return d.exp > Date.now() ? d : null; } catch { return null; }
};

// ---------- password ----------
export const hashPassword = (pw) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
};
export const checkPassword = (pw, stored) => {
  const [salt, hash] = String(stored || '').split(':');
  return !!hash && same(crypto.scryptSync(pw, salt, 32).toString('hex'), hash);
};

// ---------- sesi pengguna ----------
const USER_AGE = 30 * 86400;
export const setUser = (id, sv) => cookies().set('sesi', makeToken({ u: id, v: sv }, USER_AGE), cookieOpts(USER_AGE));
export const clearUser = () => cookies().delete('sesi');

const BANNED = 'Akses kamu diblokir oleh admin.';
export const banned = () => fail(BANNED, 403, { banned: true });
const needVerify = async () => {
  const st = await rpc('bsc_site_status');
  if (st?.maintenance) return fail(st.message || 'Website sedang maintenance', 503, { maintenance: true });
  return fail('Verifikasi NIS dulu', 401, { needVerify: true });
};

// Bungkus route yang wajib login. Handler menerima (req, user).
export const withUser = (fn) => safe(async (req) => {
  const t = readToken(cookies().get('sesi')?.value);
  if (!t) return needVerify();
  const user = await rpc('bsc_session', { p_uid: t.u, p_ip: ipHash() });
  if (!user || user.sv !== t.v) return needVerify();
  if (user.banned) return banned();
  if (user.maintenance) return fail(user.maintenance_message || 'Website sedang maintenance', 503, { maintenance: true });
  return fn(req, user);
});

// ---------- batas percobaan ----------
export const tooMany = async (key, max, seconds) => (await rpc('bsc_hit_count', { p_key: key, p_seconds: seconds })) >= max;
export const hit = (key) => rpc('bsc_hit', { p_key: key });

// ---------- admin ----------
const ADMIN_AGE = 43200;
// ikut berubah jika username/password admin diganti, sehingga sesi lama otomatis keluar
const adminKey = () => hmac(`admin:${process.env.ADMIN_USERNAME}:${process.env.ADMIN_PASSWORD}`);
export const adminLogin = (username, password) => {
  const u = same(sha(String(username)), sha(String(process.env.ADMIN_USERNAME)));
  const p = same(sha(String(password)), sha(String(process.env.ADMIN_PASSWORD)));
  return u && p;
};
export const setAdmin = () => cookies().set('admin', makeToken({ k: adminKey() }, ADMIN_AGE), cookieOpts(ADMIN_AGE, 'strict'));
export const clearAdmin = () => cookies().delete('admin');
export const isAdmin = () => readToken(cookies().get('admin')?.value)?.k === adminKey();
