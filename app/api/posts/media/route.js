import crypto from 'crypto';
import { db, rpc, json, fail, withUser } from '@/lib/server';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = {
  'image/jpeg': { ext: 'jpg', kind: 'image' },
  'image/jpg': { ext: 'jpg', kind: 'image' },
  'image/png': { ext: 'png', kind: 'image' },
  'image/webp': { ext: 'webp', kind: 'image' },
  'image/gif': { ext: 'gif', kind: 'image' },
  'video/mp4': { ext: 'mp4', kind: 'video' },
  'video/webm': { ext: 'webm', kind: 'video' },
  'video/quicktime': { ext: 'mov', kind: 'video' },
};

export const GET = withUser(async (_req, u) => {
  const quota = await rpc('bsc_media_quota', { p_uid: u.id });
  return json(quota);
});

export const POST = withUser(async (req, u) => {
  const b = await req.json();
  const mime = String(b.mime || '').toLowerCase().trim();
  const size = Number(b.size || 0);

  const info = ALLOWED_TYPES[mime];
  if (!info) return fail('Format file harus berupa foto (JPG, PNG, WEBP, GIF) atau video (MP4, WEBM, MOV).');
  if (!size || size <= 0 || size > MAX_BYTES) return fail('Ukuran foto/video maksimal 5 MB.');

  const quota = await rpc('bsc_media_quota', { p_uid: u.id });
  if (!quota?.can_upload) {
    if ((quota?.active || 0) >= 3) {
      return fail('Kamu masih memiliki 3 postingan foto/video aktif. Hapus salah satu atau tunggu terhapus otomatis.');
    }
    return fail('Batas unggah maksimal 3 foto/video per hari sudah tercapai.');
  }

  const path = `${u.id}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${info.ext}`;
  const { data, error } = await db.storage.from('post-media').createSignedUploadUrl(path);
  if (error || !data?.signedUrl) {
    return fail('Gagal menyiapkan unggahan media: ' + (error?.message || 'Storage error'), 500);
  }

  const { data: pub } = db.storage.from('post-media').getPublicUrl(path);

  return json({
    signedUrl: data.signedUrl,
    path,
    publicUrl: pub.publicUrl,
    mediaType: info.kind,
  });
});
