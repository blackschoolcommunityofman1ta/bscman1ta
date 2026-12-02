import { db, rpc, json, fail, withUser, removeMediaFiles } from '@/lib/server';
export const dynamic = 'force-dynamic';

let lastCleanup = 0;

export const GET = withUser(async (req, u) => {
  // Jalankan pembersihan postingan kedaluwarsa + file storage secara berkala
  if (Date.now() - lastCleanup > 60_000) {
    lastCleanup = Date.now();
    rpc('bsc_cleanup').then((paths) => removeMediaFiles(paths)).catch(() => {});
  }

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
  const mediaPath = String(b.media_path || '').trim();
  const mediaType = String(b.media_type || '').trim();
  const hasMedia = !!mediaPath;

  if (content.length > 500) return fail('Isi maksimal 500 karakter');
  if (!hasMedia && !content) return fail('Isi harus 1–500 karakter');

  let mediaUrl = '';
  if (hasMedia) {
    if (!mediaPath.startsWith(`${u.id}/`)) return fail('Path media tidak valid');
    if (!['image', 'video'].includes(mediaType)) return fail('Tipe media tidak valid');
    const { data: pub } = db.storage.from('post-media').getPublicUrl(mediaPath);
    mediaUrl = pub.publicUrl;
  }

  const hours = hasMedia ? 24 : (Number(b.hours) || 0);
  const error = await rpc('bsc_create_post', {
    p_uid: u.id,
    p_content: content,
    p_hours: hours,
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

// Hapus postingan milik sendiri
export const DELETE = withUser(async (req, u) => {
  const { id } = await req.json();
  const res = await rpc('bsc_delete_own', { p_uid: u.id, p_post_id: String(id) });
  if (!res?.ok) return fail('Postingan tidak bisa dihapus', 403);
  if (res.media_paths?.length) await removeMediaFiles(res.media_paths);
  return json({ ok: true });
});
