'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import { api, ago } from '@/lib/client';

export default function SearchSidebar() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      seq.current++;
      setResults([]);
      setLoading(false);
      return;
    }

    const n = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const qs = new URLSearchParams({ q: term });
      const d = await api('/api/posts?' + qs);
      if (n !== seq.current) return;
      setResults(Array.isArray(d.posts) ? d.posts : []);
      setLoading(false);
    }, 300);

    return () => clearTimeout(t);
  }, [q]);

  const term = q.trim();

  return (
    <aside className="rside desk-only" aria-label="Pencarian">
      <div className="rsearch-box">
        <div className="sb">
          <Icon n="search" s={18} />
          <input
            value={q}
            maxLength={50}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQ('')}
            placeholder="Cari postingan atau anonim_123456"
            aria-label="Cari postingan"
          />
          {q && (
            <button type="button" className="ib" aria-label="Hapus pencarian" onClick={() => setQ('')}>
              <Icon n="x" s={16} />
            </button>
          )}
        </div>
      </div>

      <div className="rsearch-card">
        {!term ? (
          <div className="rsearch-empty">Ingin mencari sesuatu?</div>
        ) : loading ? (
          <div className="sp" style={{ margin: '24px auto' }} />
        ) : results.length === 0 ? (
          <div className="rsearch-empty">Pencarian tidak ditemukan.</div>
        ) : (
          <div>
            {results.map((p) => {
              const snippet = p.content
                ? p.content
                : p.media_type === 'video'
                  ? '[Video]'
                  : p.media_type === 'image'
                    ? '[Foto]'
                    : '';
              return (
                <Link key={p.id} href={'/p/' + p.id} className="rsearch-item">
                  <div className="rsearch-head">
                    <b className="clip">{p.author}</b>
                    <span className="mut" style={{ flex: 'none' }}>{ago(p.created_at)}</span>
                  </div>
                  {snippet && <div className="rsearch-text">{snippet}</div>}
                  <div className="rsearch-meta">
                    {p.media_type && (
                      <span style={{ color: 'var(--ac)' }}>
                        {p.media_type === 'video' ? 'Video' : 'Foto'}
                      </span>
                    )}
                    <span>{p.comments} komentar</span>
                    <span>{p.likes} suka</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
