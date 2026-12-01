'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { PageTitle } from '@/components/ui';
import { api, ago, emit } from '@/lib/client';

const KIND = {
  like: ['heart', 'menyukai postinganmu'],
  comment: ['chat', 'mengomentari postinganmu'],
  reply: ['chat', 'membalas komentarmu'],
};

export default function Notifications() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    api('/api/notifications').then((d) => {
      setItems(d.items || []);
      if (d.items) api('/api/notifications', null, 'POST').then(() => emit('bsc-read'));
    });
  }, []);
  return (
    <>
      <PageTitle title="Notifikasi" back />
      {items === null && <div className="sp" />}
      {items?.length === 0 && <div className="empty">Belum ada notifikasi.</div>}
      {items?.map((n) => (
        <Link key={n.id} className={'post click plain nt' + (n.unread ? ' unread' : '')} href={n.comment_id ? '/c/' + n.comment_id : '/p/' + n.post_id}>
          <span className={'nic ' + n.kind}><Icon n={KIND[n.kind][0]} s={22} f={n.kind === 'like'} /></span>
          <div className="pb">
            <div><b>{n.actor_name}</b> {KIND[n.kind][1]}</div>
            <div className="mut clip">{n.preview}</div>
            <div className="mut small">{ago(n.created_at)}</div>
          </div>
        </Link>
      ))}
    </>
  );
}
