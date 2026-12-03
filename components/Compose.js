'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { Avatar, Modal } from './ui';
import { api, toast } from '@/lib/client';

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

const DURATIONS = [
  [24, '24 jam'],
  [72, '3 hari'],
  [168, '7 hari'],
];

function ComposerBody({ inline = false, username = 'anonim', onClose, onDone }) {
  const [content, setContent] = useState('');
  const [hours, setHours] = useState(24);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [quota, setQuota] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const fileRef = useRef(null);

  const loadQuota = useCallback(() => {
    api('/api/posts/media').then((q) => {
      if (!q?.error) setQuota(q);
    });
  }, []);

  useEffect(() => {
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
    setHours(24);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const canUploadMedia = quota ? !!quota.can_upload : true;

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;

    if (!canUploadMedia) {
      toast('Kuota foto/video sedang penuh, kirim teks biasa saja.');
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

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!file && !content.trim()) return;

    setBusy(true);
    setStatus('');

    try {
      let mediaPayload = {};

      if (file) {
        setStatus('Menyiapkan unggahan…');
        const prep = await api('/api/posts/media', { mime: file.type, size: file.size });
        if (prep.error) {
          toast(prep.error);
          setBusy(false);
          setStatus('');
          return;
        }

        setStatus('Mengunggah media…');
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
      const res = await api('/api/posts', {
        content: content.trim(),
        hours: file ? 24 : hours,
        ...mediaPayload,
      });

      if (res.error) {
        toast(res.error);
        setBusy(false);
        setStatus('');
        return;
      }

      toast('Postingan terkirim');
      setContent('');
      removeFile();
      setBusy(false);
      setStatus('');
      loadQuota();
      window.dispatchEvent(new Event('bsc-quota'));
      window.dispatchEvent(new Event('bsc-post-created'));
      onDone?.();
    } catch {
      toast('Terjadi kesalahan saat mengirim');
      setBusy(false);
      setStatus('');
    }
  };

  const isVideo = file?.type?.startsWith('video/');

  return (
    <form onSubmit={submit}>
      {!inline && (
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h3 style={{ margin: 0 }}>Buat postingan</h3>
          <button type="button" className="ib" aria-label="Tutup" disabled={busy} onClick={onClose}>
            <Icon n="x" s={20} />
          </button>
        </div>
      )}

      <div className="cp">
        <Avatar name={username} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <textarea
            maxLength={500}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              file
                ? 'Tambahkan keterangan foto/video (opsional)…'
                : inline
                  ? 'Apa yang sedang terjadi? Tulis secara anonim…'
                  : 'Tulis sesuatu secara anonim…'
            }
            disabled={busy}
          />

          {file && previewUrl && (
            <div className="pm-edit">
              {isVideo ? (
                <video className="pm-vid" src={previewUrl} controls playsInline />
              ) : (
                <img className="pm-img" src={previewUrl} alt="Pratinjau lampiran" />
              )}
              <div className="pm-bar">
                <span className="mut small clip">
                  {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
                <button type="button" className="bt d" disabled={busy} onClick={removeFile}>
                  Hapus media
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="dur">
        <span className="mut">
          <Icon n="clock" s={15} />
          {file
            ? 'Postingan dengan foto/video otomatis terhapus dalam 24 jam:'
            : 'Hapus otomatis setelah:'}
        </span>
        {(file ? [[24, '24 jam (Otomatis)']] : DURATIONS).map(([h, lbl]) => (
          <button
            key={h}
            type="button"
            className={'chip' + ((file ? 24 : hours) === h ? ' on' : '')}
            disabled={busy}
            onClick={() => setHours(h)}
          >
            {lbl}
          </button>
        ))}
      </div>

      {quota && !canUploadMedia && (
        <p className="mut small" style={{ margin: '6px 0', color: 'var(--ac)' }}>
          Kamu masih memiliki 5 foto/video aktif. Hapus salah satu atau tunggu terhapus otomatis untuk mengunggah lagi (saat ini hanya bisa mengirim teks biasa).
        </p>
      )}

      <div className="mf" style={{ justifyContent: 'space-between' }}>
        <div className="row" style={{ margin: 0 }}>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
            onChange={pickFile}
            hidden
          />
          <button
            type="button"
            className="bt"
            disabled={busy || !canUploadMedia}
            onClick={() => fileRef.current?.click()}
            title={canUploadMedia ? 'Unggah foto/video maksimal 10 MB' : 'Kuota foto/video sedang penuh'}
          >
            <Icon n="image" s={16} /> <span>Foto / Video (maks 10 MB)</span>
          </button>
          {quota && canUploadMedia && (
            <span className="mut small">Sisa {quota.remaining}/5</span>
          )}
        </div>

        <div className="row" style={{ margin: 0 }}>
          <span className="mut small">{status || `${content.length}/500`}</span>
          <button
            type="submit"
            className="pill"
            disabled={busy || (!file && !content.trim())}
          >
            {busy ? 'Mengirim…' : 'Posting'}
          </button>
        </div>
      </div>
    </form>
  );
}

export function InlineCompose({ username, onDone }) {
  return (
    <div className="inline-cp desk-only" style={{ display: undefined }}>
      <ComposerBody inline username={username} onDone={onDone} />
    </div>
  );
}

export default function Compose({ username, onClose, onDone }) {
  return (
    <Modal onClose={() => onClose?.()}>
      <ComposerBody username={username} onClose={onClose} onDone={onDone} />
    </Modal>
  );
}
