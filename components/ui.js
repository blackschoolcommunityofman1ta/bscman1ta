'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import { api, toast } from '@/lib/client';

const URL_RE = /((?:https?:\/\/|www\.)[^\s]+)/g;

export const firstUrl = (t = '') => {
  const m = String(t).match(/(?:https?:\/\/|www\.)[^\s]+/);
  if (!m) return '';
  const clean = m[0].replace(/[.,!?;:)\]]+$/, '');
  return /^www\./i.test(clean) ? 'https://' + clean : clean;
};

export const Text = ({ t = '' }) => t.split(URL_RE).map((x, i) => {
  if (i % 2 === 0) return x;
  const m = x.match(/[.,!?;:)\]]+$/)?.[0] || '', u = m ? x.slice(0, -m.length) : x;
  return <span key={i}><a className="ln" href={/^www\./.test(u) ? 'https://' + u : u} target="_blank" rel="noopener noreferrer nofollow">{u}</a>{m}</span>;
});

const previewMem = new Map();
export function LinkPreview({ text = '' }) {
  const url = firstUrl(text);
  const [data, setData] = useState(() => (url && previewMem.has(url) ? previewMem.get(url) : null));
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    if (!url) return;
    setImgErr(false);
    if (previewMem.has(url)) { setData(previewMem.get(url)); return; }
    let alive = true;
    api('/api/preview?url=' + encodeURIComponent(url)).then((r) => {
      const p = r.preview || null;
      previewMem.set(url, p);
      if (alive) setData(p);
    });
    return () => { alive = false; };
  }, [url]);

  if (!url || !data) return null;

  return (
    <a className="lp" href={data.url} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => e.stopPropagation()}>
      {data.image && !imgErr && <img className="lp-img" src={data.image} alt="" loading="lazy" onError={() => setImgErr(true)} />}
      <div className="lp-body">
        <div className="lp-dom">{data.domain}</div>
        {data.title && <div className="lp-title">{data.title}</div>}
        {data.description && <div className="lp-desc">{data.description}</div>}
      </div>
    </a>
  );
}

export const Avatar = ({ name = 'anonim_200', s }) => (
  <div className={'av' + (s ? ' s' : '')} style={{ background: `hsl(${(parseInt(name.slice(-3), 10) || 200) % 360} 45% 36%)` }}>A</div>
);

export function Modal({ onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose?.();
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onClose]);
  // portal ke <body> agar posisinya tidak terpengaruh kartu yang sedang beranimasi
  return createPortal(<div className="bd" onClick={onClose}><div className="md" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>{children}</div></div>, document.body);
}

export function PageTitle({ title, back }) {
  const router = useRouter();
  const goBack = () => (history.length > 1 ? router.back() : router.push('/'));
  return (
    <div className="pt">
      {back && <button className="ib" aria-label="Kembali" onClick={goBack}><Icon n="back" /></button>}
      <h1>{title}</h1>
    </div>
  );
}

const REASONS = ['Cyberbullying', 'Pornografi', 'SARA / ujaran kebencian', 'Data pribadi orang lain', 'Spam / iklan', 'Lainnya'];
export function Report({ target, onClose }) {
  const [r, setR] = useState('');
  const send = async () => {
    const res = await api('/api/report', { ...target, reason: r });
    toast(res.error || 'Laporan terkirim. Terima kasih!'); onClose();
  };
  return (
    <Modal onClose={onClose}>
      <h3>Laporkan konten</h3><p className="mut">Aturan mana yang dilanggar?</p>
      {REASONS.map((x) => <button key={x} className={'opt' + (r === x ? ' on' : '')} onClick={() => setR(x)}>{x}</button>)}
      <div className="mf"><button className="bt" onClick={onClose}>Batal</button><button className="pill" disabled={!r} onClick={send}>Kirim laporan</button></div>
    </Modal>
  );
}
