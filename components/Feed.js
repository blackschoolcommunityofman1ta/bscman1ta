'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import PostCard from './PostCard';
import Compose, { InlineCompose } from './Compose';
import { PageTitle } from './ui';
import { api, toast } from '@/lib/client';

const isBusyInteracting = () => {
  if (typeof document === 'undefined') return false;
  if (document.querySelector('.bd, .lb')) return true;
  return [...document.querySelectorAll('video')].some((v) => !v.paused && !v.ended);
};

export default function Feed({ saved }) {
  const [posts, setPosts] = useState(null);
  const [pending, setPending] = useState([]);
  const [compose, setCompose] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState('');
  const first = useRef(true);
  const seq = useRef(0);
  const input = useRef(null);
  const postsRef = useRef(null);

  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  const load = useCallback(async (silent = false) => {
    const n = ++seq.current;
    const qs = new URLSearchParams();
    if (saved) qs.set('saved', '1');
    if (q.trim()) qs.set('q', q.trim());
    const d = await api('/api/posts?' + qs);
    if (n !== seq.current) return;

    if (d.error) {
      if (!silent && !d.needVerify && !d.banned) toast(d.error);
      if (!silent) {
        setPosts([]);
        setPending([]);
      }
      return;
    }

    const cur = postsRef.current;
    if (!silent || !cur || saved || q.trim() || cur.length === 0) {
      setPosts(d.posts);
      setPending([]);
      return;
    }

    const existingIds = new Set(cur.map((x) => x.id));
    const newestTime = new Date(cur[0].created_at).getTime();
    const incomingNew = d.posts.filter(
      (x) => !existingIds.has(x.id) && new Date(x.created_at).getTime() >= newestTime
    );

    if (incomingNew.length === 0) {
      const map = new Map(d.posts.map((x) => [x.id, x]));
      setPosts(cur.filter((x) => map.has(x.id)).map((x) => map.get(x.id)));
      setPending([]);
      return;
    }

    if (window.scrollY <= 80) {
      setPosts(d.posts);
      setPending([]);
    } else {
      const map = new Map(d.posts.map((x) => [x.id, x]));
      setPosts(cur.filter((x) => map.has(x.id)).map((x) => map.get(x.id)));
      setPending(incomingNew);
    }
  }, [saved, q]);

  useEffect(() => {
    const delay = first.current ? 0 : 350;
    first.current = false;
    const t = setTimeout(() => load(false), delay);
    return () => clearTimeout(t);
  }, [load]);

  // Auto-refresh senyap tiap 8 detik tanpa menggeser layar saat scroll
  useEffect(() => {
    const tick = () => {
      if (document.hidden || compose || isBusyInteracting()) return;
      load(true);
    };
    const onCreated = () => load(false);
    const i = setInterval(tick, 8000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    window.addEventListener('bsc-post-created', onCreated);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
      window.removeEventListener('bsc-post-created', onCreated);
    };
  }, [load, compose]);

  const flushPending = useCallback(() => {
    setPending((pend) => {
      if (!pend.length) return pend;
      setPosts((cur) => {
        if (!cur) return pend;
        const pendIds = new Set(pend.map((x) => x.id));
        return [...pend, ...cur.filter((x) => !pendIds.has(x.id))];
      });
      return [];
    });
  }, []);

  // Otomatis tampilkan jika pengguna scroll manual sampai paling atas
  useEffect(() => {
    if (!pending.length) return;
    const onScroll = () => {
      if (window.scrollY <= 25) flushPending();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pending.length, flushPending]);

  const showNewPosts = () => {
    flushPending();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Pencarian mobile dibuka lewat ikon di kanan atas header mobile
  useEffect(() => {
    if (saved) return;
    if (window.__bscSearch) { window.__bscSearch = false; setSearch(true); }
    const toggle = () => setSearch((v) => { if (v) setQ(''); return !v; });
    addEventListener('bsc-search', toggle);
    return () => removeEventListener('bsc-search', toggle);
  }, [saved]);
  useEffect(() => { if (search) input.current?.focus(); }, [search]);

  const update = (p) => { setPosts((l) => l.map((x) => (x.id === p.id ? p : x))); if (p.refresh) load(true); };
  const close = () => { setSearch(false); setQ(''); };

  return (
    <>
      {saved ? <PageTitle title="Tersimpan" /> : <div className="pt desk-only"><h1>Beranda</h1></div>}

      {!saved && (
        <div className="desk-only" style={{ flexDirection: 'column' }}>
          <InlineCompose
            onDone={() => {
              load(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      )}

      {pending.length > 0 && (
        <div
          style={{
            position: 'fixed',
            top: 68,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 30,
            pointerEvents: 'none',
          }}
        >
          <button
            type="button"
            className="pill"
            onClick={showNewPosts}
            style={{
              pointerEvents: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 6px 20px rgba(0, 0, 0, 0.28)',
              padding: '8px 16px',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
            <span>Postingan Terbaru +{pending.length}</span>
          </button>
        </div>
      )}

      {search && (
        <div className="sbw mob-only" style={{ display: 'block' }}><div className="sb">
          <Icon n="search" s={18} />
          <input ref={input} value={q} maxLength={50} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && close()} placeholder="Cari postingan atau anonim_123456" aria-label="Cari" />
          <button className="ib" aria-label="Tutup pencarian" onClick={close}><Icon n="x" s={16} /></button>
        </div></div>
      )}
      {posts === null && <div className="sp" />}
      {posts?.length === 0 && <div className="empty">{q.trim() ? 'Tidak ada hasil pencarian.' : saved ? 'Belum ada postingan tersimpan.' : 'Belum ada postingan. Tekan + untuk jadi yang pertama.'}</div>}
      {posts?.map((p) => <PostCard key={p.id} post={p} update={update} onDeleted={() => load(true)} />)}
      <button className="fab mob-only" aria-label="Buat postingan" onClick={() => setCompose(true)}><Icon n="plus" s={26} /></button>
      {compose && (
        <Compose
          onClose={() => setCompose(false)}
          onDone={() => {
            setCompose(false);
            load(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
    </>
  );
}
