import { rpc, json, fail, safe, ipHash, hashPassword, checkPassword, setUser, clearUser, tooMany, hit } from '@/lib/server';
import { NIS_RE } from '@/lib/shared';
export const dynamic = 'force-dynamic';

// Masuk dengan NIS + password. Akun dibuat otomatis saat pertama kali (password awal = NIS).
export const POST = safe(async (req) => {
  const b = await req.json();
  const nis = String(b.nis || ''), password = String(b.password || '');
  if (!NIS_RE.test(nis)) return fail('NIS tidak valid');
  if (!password || password.length > 100) return fail('Isi password');
  const ip = ipHash();
  const keys = [`login:${ip}`, `login:${ip}:${nis}`];
  if (await tooMany(keys[0], 60, 900) || await tooMany(keys[1], 8, 900)) return fail('Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 429);

  if (process.env.TURNSTILE_SECRET) {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET, response: b.token || '' }) });
    if (!(await r.json()).success) return fail('Verifikasi robot gagal, coba lagi');
  }

  let found = await rpc('bsc_login_lookup', { p_nis: nis });
  if (found.blocked) {
    const until = found.blocked_until
      ? ` hingga ${new Date(found.blocked_until).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB`
      : ' secara permanen';
    return fail(`NIS ini diblokir${until}. Hubungi admin lewat tombol chat.`, 403);
  }
  let account = found.account;
  if (found.maintenance && !account?.is_testing) {
    return fail(found.maintenance_message || 'Website sedang dalam pemeliharaan. Hanya akun testing yang dapat masuk.', 503);
  }
  if (!account && password === nis) {
    const created = await rpc('bsc_create_account', { p_nis: nis, p_hash: hashPassword(password), p_ip: ip });
    if (created) { setUser(created.id, created.sv); return json({ ok: true }); }
    account = (await rpc('bsc_login_lookup', { p_nis: nis })).account;
  }
  if (!account || !checkPassword(password, account.password_hash)) {
    await Promise.all(keys.map(hit));
    return fail('NIS atau password salah', 401);
  }
  setUser(account.id, account.sv);
  return json({ ok: true });
});

export const DELETE = safe(async () => { clearUser(); return json({ ok: true }); });
