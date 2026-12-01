import { rpc, json, fail, withUser } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withUser(async () => {
  const raw = await rpc('bsc_notices');
  const notices = (raw || []).map((n) => ({
    ...n,
    comments: (n.comments || []).map(({ nis, ...c }) => c),
  }));
  return json({ notices });
});

export const POST = withUser(async (req, u) => {
  const b = await req.json();
  const content = String(b.content || '').trim();
  if (!content || content.length > 300) return fail('Isi komentar harus 1–300 karakter');
  const error = await rpc('bsc_create_notice_comment', {
    p_uid: u.id,
    p_notice_id: String(b.notice_id || ''),
    p_content: content,
  });
  return error ? fail(error) : json({ ok: true });
});
