'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import PostMedia from './PostMedia';
import { Avatar, Text, LinkPreview, Report, Modal } from './ui';
import { api, ago, toast } from '@/lib/client';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
];

export function CommentItem({ c, focus, line, onDeleted }) {
  const router = useRouter();
  const [rep, setRep] = useState(false);
  const [del, setDel] = useState(false);
  const [gone, setGone] = useState(false);

  if (gone) return null;

  const open = (e) => {
    if (focus || e.target.closest('a,button,video,.pm,.bd') || String(getSelection())) return;
    router.push('/c/' + c.id);
  };

  const remove = async () => {
    const r = await api('/api/comments', { id: c.id }, 'DELETE');
    setDel(false);
    if (r.error) return toast(r.error);
    toast('Komentar dihapus');
    window.dispatchEvent(new Event('bsc-quota'));
    if (onDeleted) onDeleted();
    else setGone(true);
  };

  return (
    <article className={'post' + (focus ? ' focus' : ' click') + (line ? ' line' : '')} onClick={open}>
      <Avatar name={c.author} />
      <div className="pb">
        <div className="ph"><b>{c.author}</b><Link className="mut tm" href={'/c/' + c.id}>· {ago(c.created_at)}</Link></div>
        {c.content && <p><Text t={c.content} /></p>}
        <PostMedia post={c} />
        {!c.media_url && <LinkPreview text={c.content} />}
        <div className="ac" onClick={(e) => e.stopPropagation()}>
          <button className="ab" aria-label="Balas" onClick={() => (focus ? document.getElementById('balas')?.focus() : router.push('/c/' + c.id + '?balas=1'))}><Icon n="chat" s={17} />{c.replies} balasan</button>
          {c.mine
            ? <button className="ab r" aria-label="Hapus komentar" onClick={() => setDel(true)}><Icon n="trash" s={17} /></button>
            : <button className="ab r" aria-label="Laporkan" onClick={() => setRep(true)}><Icon n="flag" s={17} /></button>}
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          {rep && <Report target={{ comment_id: c.id }} onClose={() => setRep(false)} />}
          {del && (
            <Modal onClose={() => setDel(false)}>
              <h3>Hapus komentar ini?</h3>
              <p className="mut">Komentar beserta balasannya tidak akan tampil lagi. Tindakan ini tidak bisa dibatalkan.</p>
              <div className="mf">
                <button className="bt" onClick={() => setDel(false)}>Batal</button>
                <button className="pill red" onClick={remove}>Hapus</button>
              </div>
            </Modal>
          )}
        </div>
      </div>
    </article>
  );
}

export function ReplyBox({ postId, parentId, to, onSent }) {
  const [t, setT] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [quota, setQuota] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const input = useRef(null);
  const fileRef = useRef(null);

  const loadQuota = useCallback(() => {
    api('/api/posts/media').then((q) => {
      if (!q?.error) setQuota(q);
    });
  }, []);

  useEffect(() => {
    if (location.search.includes('balas')) input.current?.focus();
    loadQuota();
    addEventListener('bsc-quota', loadQuota);
    return () => removeEventListener('bsc-quota', loadQuota);
  }, [loadQuota]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const canUploadMedia = quota ? !!quota.can_upload : true;

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;

    if (!canUploadMedia) {
      toast('Kuota foto/video sedang penuh, kirim komentar teks saja.');
      return;
    }
    if (!ALLOWED_MIME.includes(f.type.toLowerCase())) {
      toast('Format harus JPG, PNG, WEBP, GIF, MP4, WEBM, atau MOV');
      return;
    }
    if (f.size > MAX_BYTES) {
      toast('Ukuran foto/video maksimal 10 MB');
      return;
    }
    setFile(f);
  };

  const removeFile = () => {
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const send = async () => {
    if ((!t.trim() && !file) || busy) return;
    setBusy(true);
    setStatus('');

    try {
      let mediaPayload = {};

      if (file) {
        setStatus('Menyiapkan…');
        const prep = await api('/api/posts/media', { mime: file.type, size: file.size });
        if (prep.error) {
          toast(prep.error);
          setBusy(false);
          setStatus('');
          return;
        }

        setStatus('Mengunggah…');
        const up = await fetch(prep.signedUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': file.type,
            'x-upsert': 'false',
          },
          body: file,
        });

        if (!up.ok) {
          toast('Gagal mengunggah foto/video ke server');
          setBusy(false);
          setStatus('');
          return;
        }

        mediaPayload = {
          media_url: prep.publicUrl,
          media_type: prep.mediaType,
          media_path: prep.path,
        };
      }

      setStatus('Mengirim…');
      const r = await api('/api/comments', {
        post_id: postId,
        parent_id: parentId,
        content: t,
        ...mediaPayload,
      });

      if (r.error) {
        toast(r.error);
        setBusy(false);
        setStatus('');
        return;
      }

      setT('');
      removeFile();
      setBusy(false);
      setStatus('');
      loadQuota();
      window.dispatchEvent(new Event('bsc-quota'));
      onSent();
    } catch {
      toast('Terjadi kesalahan saat mengirim komentar');
      setBusy(false);
      setStatus('');
    }
  };

  const isVideo = file?.type?.startsWith('video/');

  return (
    <div className="reply" style={{ flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          onChange={pickFile}
          hidden
        />
        <button
          type="button"
          className="ib"
          aria-label="Lampirkan foto atau video"
          title={canUploadMedia ? 'Lampirkan foto/video (maks 10 MB)' : 'Kuota foto/video sedang penuh'}
          disabled={busy || !canUploadMedia}
          onClick={() => fileRef.current?.click()}
        >
          <Icon n="image" s={20} />
        </button>
        <input
          id="balas"
          ref={input}
          className="in"
          value={t}
          maxLength={300}
          disabled={busy}
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder={file ? `Keterangan untuk ${to} (opsional)…` : `Balas ${to}…`}
        />
        <button className="pill" disabled={(!t.trim() && !file) || busy} onClick={send}>
          {status || 'Balas'}
        </button>
      </div>

      {file && previewUrl && (
        <div className="pm-edit" style={{ margin: 0 }}>
          {isVideo ? (
            <video className="pm-vid" src={previewUrl} controls playsInline />
          ) : (
            <img className="pm-img" src={previewUrl} alt="Pratinjau komentar" />
          )}
          <div className="pm-bar">
            <span className="mut small clip">
              {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB) · Terhapus otomatis maks 24 jam
            </span>
            <button type="button" className="bt d" disabled={busy} onClick={removeFile}>
              Hapus
            </button>
          </div>
        </div>
      )}

      {quota && (
        <div className="mut small" style={{ color: canUploadMedia ? 'var(--mut)' : 'var(--ac)' }}>
          {canUploadMedia
            ? `Kuota foto/video aktif: sisa ${quota.remaining}/5 (maks 10 MB, terhapus otomatis maks 24 jam)`
            : 'Kuota 5 foto/video aktif penuh. Hapus salah satu foto/video atau tunggu terhapus otomatis untuk mengunggah lagi (saat ini hanya bisa komentar teks).'}
        </div>
      )}
    </div>
  );
}
