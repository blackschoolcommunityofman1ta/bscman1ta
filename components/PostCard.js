'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import PostMedia from './PostMedia';
import { Avatar, Text, LinkPreview, Report, Modal } from './ui';
import { api, ago, toast } from '@/lib/client';

// Tombol suka / simpan / bagikan / laporkan / hapus milik satu postingan
export function PostActions({ post: p, update, onDeleted, onComment, showCounts = true }) {
  const [rep, setRep] = useState(false), [del, setDel] = useState(false);
  const react = async (kind) => {
    const on = kind === 'like' ? !p.liked : !p.saved;
    const [flag, count] = kind === 'like' ? ['liked', 'likes'] : ['saved', 'saves'];
    update({ ...p, [flag]: on, [count]: p[count] + (on ? 1 : -1) });
    const r = await api('/api/react', { post_id: p.id, kind });
    if (r.error) { toast(r.error); update(p); }
  };
  const share = async () => {
    const url = location.origin + '/p/' + p.id;
    try {
      if (navigator.share) await navigator.share({ title: 'Black School Community', text: (p.content || 'Lihat kiriman media').slice(0, 100), url });
      else { await navigator.clipboard.writeText(url); toast('Tautan disalin'); }
    } catch { return; } // dibatalkan pengguna
    await api('/api/react', { post_id: p.id, kind: 'share' });
    update({ ...p, shares: p.shares + 1, refresh: true });
  };
  const remove = async () => {
    const r = await api('/api/posts', { id: p.id }, 'DELETE');
    setDel(false);
    if (r.error) return toast(r.error);
    toast('Postingan dihapus'); onDeleted();
  };
  return (
    <>
      <div className="ac" onClick={(e) => e.stopPropagation()}>
        <button className="ab" aria-label="Komentar" onClick={onComment}><Icon n="chat" s={18} />{showCounts && p.comments}</button>
        <button className={'ab lk' + (p.liked ? ' on' : '')} aria-label="Suka" aria-pressed={p.liked} onClick={() => react('like')}><Icon n="heart" s={18} f={p.liked} />{showCounts && p.likes}</button>
        <button className={'ab' + (p.saved ? ' on' : '')} aria-label="Simpan" aria-pressed={p.saved} onClick={() => react('save')}><Icon n="mark" s={18} f={p.saved} /></button>
        <button className="ab" aria-label="Bagikan" onClick={share}><Icon n="share" s={18} /></button>
        {p.mine
          ? <button className="ab r" aria-label="Hapus postingan" onClick={() => setDel(true)}><Icon n="trash" s={18} /></button>
          : <button className="ab r" aria-label="Laporkan" onClick={() => setRep(true)}><Icon n="flag" s={18} /></button>}
      </div>
      <div onClick={(e) => e.stopPropagation()}>
        {rep && <Report target={{ post_id: p.id }} onClose={() => setRep(false)} />}
        {del && (
          <Modal onClose={() => setDel(false)}>
            <h3>Hapus postingan ini?</h3>
            <p className="mut">Postingan beserta komentarnya tidak akan tampil lagi. Tindakan ini tidak bisa dibatalkan.</p>
            <div className="mf"><button className="bt" onClick={() => setDel(false)}>Batal</button><button className="pill red" onClick={remove}>Hapus</button></div>
          </Modal>
        )}
      </div>
    </>
  );
}

// Kartu di beranda: klik untuk membuka halaman postingan
export default function PostCard({ post: p, update, onDeleted }) {
  const router = useRouter();
  const open = (e) => {
    if (e.target.closest('a,button,video,.pm') || String(getSelection())) return;
    router.push('/p/' + p.id);
  };
  return (
    <article className="post click" onClick={open}>
      <Avatar name={p.author} />
      <div className="pb">
        <div className="ph"><b>{p.author}</b><Link className="mut tm" href={'/p/' + p.id}>· {ago(p.created_at)}</Link></div>
        {p.content && <p><Text t={p.content} /></p>}
        <PostMedia post={p} />
        {!p.media_url && <LinkPreview text={p.content} />}
        <PostActions post={p} update={update} onDeleted={onDeleted} onComment={() => router.push('/p/' + p.id + '?balas=1')} />
      </div>
    </article>
  );
}
