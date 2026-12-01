import { rpc, json, fail, safe, isAdmin, setAdmin, clearAdmin, adminLogin, hashPassword, ipHash, tooMany, hit } from '@/lib/server';
import { NIS_RE } from '@/lib/shared';
export const dynamic = 'force-dynamic';

const unauthorized = () => fail('unauthorized', 401);

export const GET = safe(async (req) => {
  if (!isAdmin()) return unauthorized();
  const sp = new URL(req.url).searchParams;
  if (sp.get('view') === 'accounts') return json(await rpc('bsc_admin_accounts'));
  if (sp.get('thread')) return json({ messages: await rpc('bsc_admin_chat', { p_thread: Number(sp.get('thread')) }) });
  return json(await rpc('bsc_admin_data'));
});

const ACTIONS = ['delete_post', 'delete_comment', 'dismiss_post', 'dismiss_comment', 'notice', 'delnotice', 'delthread',
  'block_nis', 'unblock_nis', 'ban', 'unban', 'reset_password', 'new_username', 'set_nis', 'delete_account'];

export const POST = safe(async (req) => {
  const b = await req.json();
  if (b.action === 'login') {
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) return fail('ADMIN_USERNAME / ADMIN_PASSWORD belum diisi di Vercel', 500);
    const key = `admin:${ipHash()}`;
    if (await tooMany(key, 8, 900)) return fail('Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 429);
    if (!adminLogin(b.username || '', b.password || '')) { await hit(key); return fail('Username atau password salah', 401); }
    setAdmin(); return json({ ok: true });
  }
  if (b.action === 'logout') { clearAdmin(); return json({ ok: true }); }
  if (!isAdmin()) return unauthorized();

  if (b.action === 'reply') {
    const text = String(b.text || '').trim().slice(0, 1000);
    if (!text) return fail('Pesan kosong');
    await rpc('bsc_admin_reply', { p_thread: Number(b.id), p_body: text });
    return json({ ok: true });
  }
  if (!ACTIONS.includes(b.action)) return fail('Aksi tidak dikenal');

  const id = b.id == null ? '' : String(b.id);
  let text = String(b.text || '').trim().slice(0, 1000);
  if (b.action === 'notice' && !text) return fail('Pemberitahuan kosong');
  if (b.action === 'block_nis' && !NIS_RE.test(id)) return fail('NIS tidak valid');
  if (b.action === 'set_nis' && !NIS_RE.test(text)) return fail('NIS tidak valid');
  if (b.action === 'reset_password') {
    const acc = (await rpc('bsc_admin_accounts')).accounts.find((a) => a.id === id);
    if (!acc) return fail('Akun tidak ditemukan', 404);
    text = hashPassword(acc.nis); // password kembali sama dengan NIS
  }
  const error = await rpc('bsc_admin_action', { p_action: b.action, p_id: id, p_text: text, p_days: Number(b.days) > 0 ? Math.floor(Number(b.days)) : null });
  return error ? fail(error) : json({ ok: true });
});
