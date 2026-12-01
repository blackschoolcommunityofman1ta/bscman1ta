import { rpc, json, fail, withUser } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withUser(async (req, u) => {
  const sp = new URL(req.url).searchParams, id = sp.get('id');
  if (id) {
    const thread = await rpc('bsc_thread', { p_uid: u.id, p_post_id: id });
    return thread ? json(thread) : fail('Postingan tidak ditemukan atau sudah terhapus.', 404);
  }
  const q = (sp.get('q') || '').trim().slice(0, 50);
  return json({ posts: await rpc('bsc_feed', { p_uid: u.id, p_saved: !!sp.get('saved'), p_q: q }) });
});

export const POST = withUser(async (req, u) => {
  const b = await req.json();
  const content = String(b.content || '').trim();
  if (!content || content.length > 500) return fail('Isi harus 1–500 karakter');
  const error = await rpc('bsc_create_post', { p_uid: u.id, p_content: content, p_hours: Number(b.hours) || 0 });
  return error ? fail(error) : json({ ok: true });
});

// Hapus postingan milik sendiri
export const DELETE = withUser(async (req, u) => {
  const { id } = await req.json();
  return (await rpc('bsc_delete_own', { p_uid: u.id, p_post_id: String(id) })) ? json({ ok: true }) : fail('Postingan tidak bisa dihapus', 403);
});
