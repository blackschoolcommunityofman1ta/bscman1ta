'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Avatar, Text, PageTitle } from '@/components/ui';
import { CommentItem, ReplyBox } from '@/components/Comment';
import { api, ago, fullDate } from '@/lib/client';

export default function CommentPage({ params }) {
  const [d, setD] = useState(null);
  const load = useCallback(async () => setD(await api('/api/comments?id=' + encodeURIComponent(params.id))), [params.id]);
  useEffect(() => { load(); }, [load]);

  if (!d) return <><PageTitle title="Komentar" back /><div className="sp" /></>;
  if (!d.comment) return <><PageTitle title="Komentar" back /><div className="empty">{d.error}</div></>;
  const { post: p, comment: c } = d;

  return (
    <>
      <PageTitle title="Komentar" back />
      <Link href={'/p/' + p.id} className="post click line plain">
        <Avatar name={p.author} />
        <div className="pb">
          <div className="ph"><b>{p.author}</b><span className="mut">· {ago(p.created_at)}</span></div>
          <p><Text t={p.content.length > 160 ? p.content.slice(0, 160) + '…' : p.content} /></p>
          <div className="mut small">{p.comments} komentar · {p.likes} suka</div>
        </div>
      </Link>
      {d.ancestors.map((a) => <CommentItem key={a.id} c={a} line />)}
      <CommentItem c={c} focus />
      <div className="meta mut">{fullDate(c.created_at)} · <b>{c.replies}</b> balasan</div>
      <ReplyBox postId={p.id} parentId={c.id} to={c.author} onSent={load} />
      {d.replies.map((r) => <CommentItem key={r.id} c={r} />)}
    </>
  );
}
