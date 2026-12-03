'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { api, toast, shortDate } from '@/lib/client';

export function Messages({ list, mine }) {
  const end = useRef(null);
  const lastId = list[list.length - 1]?.id;
  useEffect(() => {
    if (lastId != null) end.current?.scrollIntoView({ block: 'nearest' });
  }, [lastId]);
  return (
    <>
      {list.map((m) => (
        <div key={m.id} className={'msg' + (mine(m) ? ' me' : '')}>
          <div>{m.body}</div><small>{shortDate(m.created_at)}</small>
        </div>
      ))}
      <div ref={end} />
    </>
  );
}

// Chat pengajuan kendala; bisa dipakai tanpa verifikasi NIS
export default function ChatBubble() {
  const [open, setOpen] = useState(false), [list, setList] = useState([]), [unread, setUnread] = useState(0);
  const [t, setT] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const d = await api('/api/chat' + (open ? '?open=1' : ''));
    if (d.messages) { setList(d.messages); setUnread(d.unread); }
  }, [open]);

  useEffect(() => {
    load();
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    const i = setInterval(() => { if (!document.hidden) load(); }, open ? 3000 : 12000);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [load, open]);

  const send = async (e) => {
    e.preventDefault();
    if (!t.trim() || busy) return;
    setBusy(true);
    const r = await api('/api/chat', { body: t });
    setBusy(false);
    if (r.error) return toast(r.error);
    setT(''); load();
  };

  return (
    <>
      <button className="bubble" aria-label="Chat admin" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon n={open ? 'x' : 'help'} s={26} />
        {unread > 0 && !open && <span className="dot" />}
      </button>
      {open && (
        <section className="chat" aria-label="Chat admin">
          <header><b>Chat Admin</b><span className="mut small">Ajukan kendala di sini</span>
            <button className="ib" aria-label="Tutup chat" onClick={() => setOpen(false)}><Icon n="x" s={18} /></button>
          </header>
          <div className="msgs">
            {list.length === 0 && <p className="mut small">Ceritakan kendalamu. Jika soal akun, sertakan NIS. Balasan admin muncul di sini, di perangkat dan browser yang sama. Jangan pernah mengirim password.</p>}
            <Messages list={list} mine={(m) => !m.from_admin} />
          </div>
          <form onSubmit={send}>
            <input className="in" value={t} maxLength={500} onChange={(e) => setT(e.target.value)} placeholder="Tulis pesan…" aria-label="Pesan" />
            <button className="pill ico" aria-label="Kirim" disabled={!t.trim() || busy}><Icon n="send" s={18} /></button>
          </form>
        </section>
      )}
    </>
  );
}
