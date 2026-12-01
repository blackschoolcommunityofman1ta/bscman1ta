import { rpc, json, fail, withUser, hashPassword, checkPassword, setUser, tooMany, hit } from '@/lib/server';

export const POST = withUser(async (req, u) => {
  const b = await req.json();
  const old = String(b.old || ''), next = String(b.next || '');
  if (await tooMany(`pw:${u.id}`, 8, 900)) return fail('Terlalu banyak percobaan. Coba lagi nanti.', 429);
  if (!checkPassword(old.slice(0, 100), u.password_hash)) { await hit(`pw:${u.id}`); return fail('Password lama salah'); }
  if (next.length < 6 || next.length > 100) return fail('Password baru minimal 6 karakter');
  if (next === u.nis) return fail('Password baru tidak boleh sama dengan NIS');
  const sv = await rpc('bsc_set_password', { p_uid: u.id, p_hash: hashPassword(next) });
  setUser(u.id, sv); // perangkat lain otomatis keluar
  return json({ ok: true });
});
