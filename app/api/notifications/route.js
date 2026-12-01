import { rpc, json, withUser } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withUser(async (req, u) => json({ items: await rpc('bsc_notifications', { p_uid: u.id }) }));
// tandai semua sudah dibaca
export const POST = withUser(async (req, u) => { await rpc('bsc_notifications_read', { p_uid: u.id }); return json({ ok: true }); });
