'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { toast } from '@/lib/client';

export default function PostMedia({ post: p }) {
  const [zoom, setZoom] = useState(false);
  const [downloading, setDownloading] = useState(false);

  if (!p?.media_url) return null;

  const isVideo = p.media_type === 'video';

  const downloadFile = async (e) => {
    e.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(p.media_url);
      if (!res.ok) throw new Error('Gagal mengunduh');
      const blob = await res.blob();
      const extMatch = p.media_url.split('?')[0].match(/\.([a-z0-9]+)$/i);
      const ext = extMatch ? extMatch[1].toLowerCase() : (isVideo ? 'mp4' : 'jpg');
      const filename = `bsc-${p.author || 'anonim'}-${p.id}.${ext}`;

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      toast(isVideo ? 'Video diunduh' : 'Foto diunduh');
    } catch {
      window.open(p.media_url, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="pm" onClick={(e) => e.stopPropagation()}>
        {isVideo ? (
          <video
            className="pm-vid"
            src={p.media_url}
            controls
            playsInline
            preload="metadata"
          />
        ) : (
          <img
            className="pm-img"
            src={p.media_url}
            alt="Foto unggahan"
            loading="lazy"
            onClick={() => setZoom(true)}
          />
        )}
        <div className="pm-bar">
          <span className="mut small">{isVideo ? 'Video' : 'Foto'}</span>
          <button type="button" className="bt pm-dl" onClick={downloadFile} disabled={downloading}>
            <Icon n="download" s={15} />
            <span>{downloading ? 'Mengunduh…' : isVideo ? 'Unduh Video' : 'Unduh Foto'}</span>
          </button>
        </div>
      </div>

      {zoom && !isVideo && createPortal(
        <div className="lb" onClick={() => setZoom(false)}>
          <div className="lb-top" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="bt" onClick={downloadFile} disabled={downloading}>
              <Icon n="download" s={16} /> <span>{downloading ? 'Mengunduh…' : 'Unduh'}</span>
            </button>
            <button type="button" className="ib" aria-label="Tutup" onClick={() => setZoom(false)}>
              <Icon n="x" s={22} />
            </button>
          </div>
          <img className="lb-img" src={p.media_url} alt="Pratinjau penuh" onClick={(e) => e.stopPropagation()} />
        </div>,
        document.body
      )}
    </>
  );
}
