'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import PostCard from './PostCard';
import Compose from './Compose';
import { PageTitle } from './ui';
import { api, toast } from '@/lib/client';

export default function Feed({ saved }) {
  const [posts, setPosts] = useState(null), [compose, setCompose] = useState(false);
  const [search, setSearch] = useState(false), [q, setQ] = useState('');
  const first = useRef(true), seq = useRef(0), input = useRef(null);

  const load = useCallback(async () => {
    const n = ++seq.current;
    const qs = new URLSearchParams();
    if (saved) qs.set('saved', '1');
    if (q.trim()) qs.set('q', q.trim());
    const d = await api('/api/posts?' + qs);
    if (n !== seq.current) return; // sudah ada pencarian yang lebih baru
    if (d.error) { if (!d.needVerify && !d.banned) toast(d.error); setPosts([]); }
    else setPosts(d.posts);
  }, [saved, q]);

  useEffect(() => {
    const delay = first.current ? 0 : 350;
    first.current = false;
    const t = setTimeout(load, delay);
    return () => clearTimeout(t);
  }, [load]);

  // pencarian dibuka lewat ikon di kanan atas
  useEffect(() => {
    if (saved) return;
    if (window.__bscSearch) { window.__bscSearch = false; setSearch(true); }
    const toggle = () => setSearch((v) => { if (v) setQ(''); return !v; });
    addEventListener('bsc-search', toggle);
    return () => removeEventListener('bsc-search', toggle);
  }, [saved]);
  useEffect(() => { if (search) input.current?.focus(); }, [search]);

  const update = (p) => { setPosts((l) => l.map((x) => (x.id === p.id ? p : x))); if (p.refresh) load(); };
  const close = () => { setSearch(false); setQ(''); };

  return (
    <>
      {saved && <PageTitle title="Tersimpan" />}
      {search && (
        <div className="sbw"><div className="sb">
          <Icon n="search" s={18} />
          <input ref={input} value={q} maxLength={50} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && close()} placeholder="Cari postingan atau anonim_123456" aria-label="Cari" />
          <button className="ib" aria-label="Tutup pencarian" onClick={close}><Icon n="x" s={16} /></button>
        </div></div>
      )}
      {posts === null && <div className="sp" />}
      {posts?.length === 0 && <div className="empty">{q.trim() ? 'Tidak ada hasil pencarian.' : saved ? 'Belum ada postingan tersimpan.' : 'Belum ada postingan. Tekan + untuk jadi yang pertama.'}</div>}
      {posts?.map((p) => <PostCard key={p.id} post={p} update={update} onDeleted={load} />)}
      <button className="fab" aria-label="Buat postingan" onClick={() => setCompose(true)}><Icon n="plus" s={28} /></button>
      {compose && <Compose onClose={() => setCompose(false)} onDone={() => { setCompose(false); load(); }} />}
    </>
  );
}
