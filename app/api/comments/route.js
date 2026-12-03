import { db, rpc, json, fail, withUser, removeMediaFiles } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withUser(async (req, u) => {
  const id = new URL(req.url).searchParams.get('id') || '';
  const thread = await rpc('bsc_comment_thread', { p_uid: u.id, p_comment_id: id });
  return thread ? json(thread) : fail('Komentar tidak ditemukan atau sudah terhapus.', 404);
});

export const POST = withUser(async (req, u) => {
  const b = await req.json();
  const content = String(b.content || '').trim();
  const mediaPath = String(b.media_path || '').trim();
  const mediaType = String(b.media_type || '').trim();
  const hasMedia = !!mediaPath;

  if (content.length > 300) return fail('Isi maksimal 300 karakter');
  if (!hasMedia && !content) return fail('Isi harus 1–300 karakter');

  let mediaUrl = '';
  if (hasMedia) {
    if (!mediaPath.startsWith(`${u.id}/`)) return fail('Path media tidak valid');
    if (!['image', 'video'].includes(mediaType)) return fail('Tipe media tidak valid');
    const { data: pub } = db.storage.from('post-media').getPublicUrl(mediaPath);
    mediaUrl = pub.publicUrl;
  }

  const error = await rpc('bsc_create_comment', {
    p_uid: u.id,
    p_post_id: String(b.post_id),
    p_parent_id: b.parent_id ? String(b.parent_id) : null,
    p_content: content,
    p_media_url: hasMedia ? mediaUrl : null,
    p_media_type: hasMedia ? mediaType : null,
    p_media_path: hasMedia ? mediaPath : null,
  });

  if (error) {
    if (hasMedia) await removeMediaFiles(mediaPath);
    return fail(error);
  }
  return json({ ok: true });
});

export const DELETE = withUser(async (req, u) => {
  const { id } = await req.json();
  const res = await rpc('bsc_delete_own_comment', { p_uid: u.id, p_comment_id: String(id) });
  if (!res?.ok) return fail('Komentar tidak bisa dihapus', 403);
  if (res.media_paths?.length) await removeMediaFiles(res.media_paths);
  return json({ ok: true });
});
