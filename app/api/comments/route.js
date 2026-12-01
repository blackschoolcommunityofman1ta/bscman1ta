import { rpc, json, fail, withUser } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withUser(async (req, u) => {
  const id = new URL(req.url).searchParams.get('id') || '';
  const thread = await rpc('bsc_comment_thread', { p_uid: u.id, p_comment_id: id });
  return thread ? json(thread) : fail('Komentar tidak ditemukan atau sudah terhapus.', 404);
});

export const POST = withUser(async (req, u) => {
  const b = await req.json();
  const content = String(b.content || '').trim();
  if (!content || content.length > 300) return fail('Isi harus 1–300 karakter');
  const error = await rpc('bsc_create_comment', { p_uid: u.id, p_post_id: String(b.post_id), p_parent_id: b.parent_id ? String(b.parent_id) : null, p_content: content });
  return error ? fail(error) : json({ ok: true });
});
