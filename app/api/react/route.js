import { rpc, json, fail, withUser } from '@/lib/server';

export const POST = withUser(async (req, u) => {
  const { post_id, kind } = await req.json();
  const r = await rpc('bsc_react', { p_uid: u.id, p_post_id: String(post_id), p_kind: String(kind) });
  return r.error ? fail(r.error) : json(r);
});
