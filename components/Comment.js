'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import { Avatar, Text, Report } from './ui';
import { api, ago, toast } from '@/lib/client';

export function CommentItem({ c, focus, line }) {
  const router = useRouter();
  const [rep, setRep] = useState(false);
  const open = (e) => {
    if (focus || e.target.closest('a,button,.bd') || String(getSelection())) return;
    router.push('/c/' + c.id);
  };
  return (
    <article className={'post' + (focus ? ' focus' : ' click') + (line ? ' line' : '')} onClick={open}>
      <Avatar name={c.author} />
      <div className="pb">
        <div className="ph"><b>{c.author}</b><Link className="mut tm" href={'/c/' + c.id}>· {ago(c.created_at)}</Link></div>
        <p><Text t={c.content} /></p>
        <div className="ac">
          <button className="ab" aria-label="Balas" onClick={() => (focus ? document.getElementById('balas')?.focus() : router.push('/c/' + c.id + '?balas=1'))}><Icon n="chat" s={17} />{c.replies} balasan</button>
          {!c.mine && <button className="ab r" aria-label="Laporkan" onClick={() => setRep(true)}><Icon n="flag" s={17} /></button>}
        </div>
        {rep && <Report target={{ comment_id: c.id }} onClose={() => setRep(false)} />}
      </div>
    </article>
  );
}

export function ReplyBox({ postId, parentId, to, onSent }) {
  const [t, setT] = useState(''), [busy, setBusy] = useState(false);
  const input = useRef(null);
  useEffect(() => { if (location.search.includes('balas')) input.current?.focus(); }, []);
  const send = async () => {
    if (!t.trim() || busy) return;
    setBusy(true);
    const r = await api('/api/comments', { post_id: postId, parent_id: parentId, content: t });
    setBusy(false);
    if (r.error) return toast(r.error);
    setT(''); onSent();
  };
  return (
    <div className="reply">
      <input id="balas" ref={input} className="in" value={t} maxLength={300}
        onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder={`Balas ${to}…`} />
      <button className="pill" disabled={!t.trim() || busy} onClick={send}>Balas</button>
    </div>
  );
}
