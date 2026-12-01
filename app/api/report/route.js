import { rpc, json, fail, withUser } from '@/lib/server';

export const POST = withUser(async (req) => {
  const { post_id, comment_id, reason } = await req.json();
  if (!post_id && !comment_id) return fail('Data tidak valid');
  await rpc('bsc_report', { p_post_id: post_id ? String(post_id) : null, p_comment_id: comment_id ? String(comment_id) : null, p_reason: String(reason || '').slice(0, 100) });
  return json({ ok: true });
});
