'use client';
import { useState } from 'react';
import Icon from './Icon';
import { Avatar, Modal } from './ui';
import { api, toast } from '@/lib/client';
import { DURATIONS } from '@/lib/shared';

export default function Compose({ onClose, onDone }) {
  const [t, setT] = useState(''), [hours, setHours] = useState(24), [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const r = await api('/api/posts', { content: t, hours });
    setBusy(false);
    if (r.error) return toast(r.error);
    toast('Postingan terkirim'); onDone();
  };
  const c = 56.55, n = t.length;
  return (
    <Modal onClose={onClose}>
      <button className="ib" onClick={onClose} aria-label="Tutup"><Icon n="x" /></button>
      <div className="cp"><Avatar /><textarea autoFocus maxLength={500} value={t} onChange={(e) => setT(e.target.value)} placeholder="Apa yang terjadi?" /></div>
      <div className="dur" role="radiogroup" aria-label="Durasi postingan">
        <span className="mut"><Icon n="clock" s={16} /> Hapus otomatis setelah</span>
        {DURATIONS.map(([h, label]) => (
          <button key={h} role="radio" aria-checked={hours === h} className={'chip' + (hours === h ? ' on' : '')} onClick={() => setHours(h)}>{label}</button>
        ))}
      </div>
      <div className="mf">
        <svg width="26" height="26" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#2f3336" strokeWidth="2.5" /><circle cx="12" cy="12" r="9" fill="none" stroke={n > 450 ? '#f4212e' : '#e0b64a'} strokeWidth="2.5" strokeDasharray={`${(n / 500) * c} ${c}`} transform="rotate(-90 12 12)" /></svg>
        <button className="pill" disabled={!t.trim() || busy} onClick={send}>Posting</button>
      </div>
    </Modal>
  );
}
