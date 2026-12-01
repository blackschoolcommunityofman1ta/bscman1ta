import { cookies } from 'next/headers';
import crypto from 'crypto';
import { rpc, json, fail, safe, sha, ipHash } from '@/lib/server';
export const dynamic = 'force-dynamic';

// Chat ke admin: sengaja TANPA login, dikenali lewat cookie acak di perangkat.
const token = () => { const t = cookies().get('chat')?.value; return /^[a-f0-9]{48}$/.test(t || '') ? t : null; };

export const GET = safe(async (req) => {
  const t = token();
  if (!t) return json({ messages: [], unread: 0 });
  return json(await rpc('bsc_chat_get', { p_token: sha(t), p_mark: !!new URL(req.url).searchParams.get('open') }));
});

export const POST = safe(async (req) => {
  const body = String((await req.json()).body || '').trim();
  if (!body || body.length > 500) return fail('Pesan harus 1–500 karakter');
  let t = token();
  if (!t) t = crypto.randomBytes(24).toString('hex');
  const error = await rpc('bsc_chat_send', { p_token: sha(t), p_ip: ipHash(), p_body: body });
  if (error) return fail(error, 429);
  cookies().set('chat', t, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 86400, path: '/' });
  return json({ ok: true });
});
