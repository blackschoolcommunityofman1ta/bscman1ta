'use client';
import { useEffect, useState } from 'react';
import { PageTitle, Text } from '@/components/ui';
import { api, shortDate } from '@/lib/client';

export default function Notices() {
  const [l, setL] = useState(null);
  useEffect(() => { api('/api/notices').then((d) => setL(d.notices || [])); }, []);
  return (
    <>
      <PageTitle title="Pemberitahuan Admin" />
      <div className="pg">
        <p className="mut">Dihapus otomatis setelah 7 hari.</p>
        {l === null && <div className="sp" />}
        {l?.length === 0 && <p className="mut">Belum ada pemberitahuan.</p>}
        {l?.map((x) => <div className="card" key={x.id}><div className="pre"><Text t={x.content} /></div><div className="mut small">{shortDate(x.created_at)}</div></div>)}
      </div>
    </>
  );
}
