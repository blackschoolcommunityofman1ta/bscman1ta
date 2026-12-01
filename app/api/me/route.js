import { json, withUser, checkPassword } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withUser(async (req, u) => {
  const out = { username: u.username, unread: u.unread, next_rotation: u.next_rotation, is_testing: !!u.is_testing };
  // cek password bawaan hanya saat diminta (hashing cukup berat)
  if (new URL(req.url).searchParams.get('full')) out.default_password = checkPassword(u.nis, u.password_hash);
  return json(out);
});
