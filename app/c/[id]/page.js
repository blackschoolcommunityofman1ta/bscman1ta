'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar, Text, PageTitle } from '@/components/ui';
import { CommentItem, ReplyBox } from '@/components/Comment';
import { api, ago, fullDate } from '@/lib/client';

const isBusyInteracting = () => {
  if (typeof document === 'undefined') return false;
  if (document.querySelector('.bd, .lb')) return true;
  return [...document.querySelectorAll('video')].some((v) => !v.paused && !v.ended);
};

export default function CommentPage({ params }) {
  const router = useRouter();
  const [d, setD] = useState(null);
  const load = useCallback(async (silent = false) => {
    const res = await api('/api/comments?id=' + encodeURIComponent(params.id));
    if (silent && res?.error && !res.comment && res.error.startsWith('Server:')) return;
    setD(res);
  }, [params.id]);

  useEffect(() => { load(false); }, [load]);

  useEffect(() => {
    const tick = () => {
      if (document.hidden || isBusyInteracting()) return;
      load(true);
    };
    const i = setInterval(tick, 6000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [load]);

  if (!d) return <><PageTitle title="Komentar" back /><div className="sp" /></>;
  if (!d.comment) return <><PageTitle title="Komentar" back /><div className="empty">{d.error}</div></>;
  const { post: p, comment: c } = d;

  const postSnippet = p.content
    ? (p.content.length > 160 ? p.content.slice(0, 160) + '…' : p.content)
    : (p.media_type === 'video' ? '[Video]' : p.media_type === 'image' ? '[Foto]' : '');

  return (
    <>
      <PageTitle title="Komentar" back />
      <Link href={'/p/' + p.id} className="post click line plain">
        <Avatar name={p.author} />
        <div className="pb">
          <div className="ph"><b>{p.author}</b><span className="mut">· {ago(p.created_at)}</span></div>
          {postSnippet && <p><Text t={postSnippet} /></p>}
          <div className="mut small">{p.comments} komentar · {p.likes} suka</div>
        </div>
      </Link>
      {d.ancestors.map((a) => <CommentItem key={a.id} c={a} line onDeleted={() => load(true)} />)}
      <CommentItem c={c} focus onDeleted={() => router.push('/p/' + p.id)} />
      <div className="meta mut">{fullDate(c.created_at)} · <b>{c.replies}</b> balasan</div>
      <ReplyBox postId={p.id} parentId={c.id} to={c.author} onSent={() => load(true)} />
      {d.replies.map((r) => <CommentItem key={r.id} c={r} onDeleted={() => load(true)} />)}
    </>
  );
}
