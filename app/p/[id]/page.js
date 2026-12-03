'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import PostMedia from '@/components/PostMedia';
import { Avatar, Text, LinkPreview, PageTitle } from '@/components/ui';
import { PostActions } from '@/components/PostCard';
import { CommentItem, ReplyBox } from '@/components/Comment';
import { api, fullDate } from '@/lib/client';

const isBusyInteracting = () => {
  if (typeof document === 'undefined') return false;
  if (document.querySelector('.bd, .lb')) return true;
  return [...document.querySelectorAll('video')].some((v) => !v.paused && !v.ended);
};

function Countdown({ until, onEnd }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((new Date(until) - now) / 1000));
  useEffect(() => { if (s === 0) onEnd(); }, [s === 0]);
  const two = (n) => String(n).padStart(2, '0');
  return (
    <div className="cd"><Icon n="clock" s={16} />
      <span>Terhapus otomatis dalam <b>{s >= 86400 && `${Math.floor(s / 86400)} hari `}{two(Math.floor(s / 3600) % 24)}:{two(Math.floor(s / 60) % 60)}:{two(s % 60)}</b></span>
    </div>
  );
}

export default function PostPage({ params }) {
  const router = useRouter();
  const [d, setD] = useState(null);
  const load = useCallback(async (silent = false) => {
    const res = await api('/api/posts?id=' + encodeURIComponent(params.id));
    if (silent && res?.error && !res.post && res.error.startsWith('Server:')) return;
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

  if (!d) return <><PageTitle title="Postingan" back /><div className="sp" /></>;
  if (!d.post) return <><PageTitle title="Postingan" back /><div className="empty">{d.error}</div></>;
  const p = d.post;
  const update = (post) => { setD((x) => ({ ...x, post })); if (post.refresh) load(true); };

  return (
    <>
      <PageTitle title="Postingan" back />
      <article className="detail">
        <div className="who"><Avatar name={p.author} /><b>{p.author}</b></div>
        {p.content && <p className="big"><Text t={p.content} /></p>}
        <PostMedia post={p} />
        {!p.media_url && <LinkPreview text={p.content} />}
        <div className="mut">{fullDate(p.created_at)}</div>
        <Countdown until={p.expires_at} onEnd={() => load(true)} />
        <div className="stats">
          <span><b>{p.comments}</b> Komentar</span><span><b>{p.likes}</b> Suka</span>
          <span><b>{p.saves}</b> Markah</span><span><b>{p.shares}</b> Dibagikan</span>
        </div>
        <PostActions post={p} update={update} showCounts={false} onDeleted={() => router.push('/')} onComment={() => document.getElementById('balas')?.focus()} />
      </article>
      <ReplyBox postId={p.id} to={p.author} onSent={() => load(true)} />
      {d.replies.map((c) => <CommentItem key={c.id} c={c} onDeleted={() => load(true)} />)}
      {d.replies.length === 0 && <div className="empty">Belum ada komentar.</div>}
    </>
  );
}
