import { rpc, json, fail, safe } from '@/lib/server';
export const dynamic = 'force-dynamic';

// Bersih-bersih harian. Postingan kedaluwarsa sudah tersembunyi otomatis; di sini dihapus permanen.
export const GET = safe(async (req) => {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return fail('unauthorized', 401);
  await rpc('bsc_cleanup');
  return json({ ok: true });
});
