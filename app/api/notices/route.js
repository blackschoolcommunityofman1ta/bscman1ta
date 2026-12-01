import { rpc, json, withUser } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withUser(async () => json({ notices: await rpc('bsc_notices') }));
