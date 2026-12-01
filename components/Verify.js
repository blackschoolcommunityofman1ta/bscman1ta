'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { NIS_RE } from '@/lib/shared';

export default function Verify({ onDone }) {
  const [nis, setNis] = useState(''), [password, setPassword] = useState(''), [tok, setTok] = useState('');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const box = useRef(null), widget = useRef(null);
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!key) return;
    let alive = true;
    const render = () => {
      if (alive && box.current && widget.current === null) {
        widget.current = window.turnstile.render(box.current, { sitekey: key, theme: 'dark', callback: setTok, 'expired-callback': () => setTok('') });
      }
    };
    if (window.turnstile) render();
    else {
      let s = document.getElementById('ts-js');
      if (!s) {
        s = document.createElement('script');
        s.id = 'ts-js'; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
        document.head.appendChild(s);
      }
      s.addEventListener('load', render);
    }
    return () => { alive = false; };
  }, [key]);

  const go = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const r = await api('/api/auth', { nis, password, token: tok });
    setBusy(false);
    if (!r.error) return onDone();
    setErr(r.error);
    // token robot hanya berlaku sekali
    if (key && widget.current !== null) { window.turnstile.reset(widget.current); setTok(''); }
  };

  return (
    <div className="gate">
      <form className="md wl" onSubmit={go}>
        <img src="/ikon.png" alt="" width="64" height="64" />
        <h2>Verifikasi NIS (Nomor Induk Siswa)</h2>
        <p className="mut">Masukkan NIS dan selesaikan verifikasi robot. NIS disimpan untuk akunmu dan 1 NIS hanya dapat digunakan untuk 1 akun.</p>
        <input className="in full" inputMode="numeric" autoComplete="username" maxLength={6} value={nis} onChange={(e) => setNis(e.target.value.replace(/\D/g, ''))} placeholder="NIS" aria-label="NIS" />
        <input className="in full" type="password" autoComplete="current-password" maxLength={100} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="Password" />
        <p className="mut small">Password sama dengan NIS saat pertama kali masuk. Lupa password? Hubungi admin melalui tombol chat di kiri bawah untuk permintaan reset password, sertakan NIS yang terdaftar dengan akun.</p>
        <div ref={box} className="ts" style={{ minHeight: key ? 65 : 0 }} />
        {nis.length === 6 && !NIS_RE.test(nis) && <p className="err">Format NIS tidak valid</p>}
        {err && <p className="err">{err}</p>}
        <button className="pill" disabled={!NIS_RE.test(nis) || !password || (key && !tok) || busy}>Verifikasi</button>
      </form>
    </div>
  );
}
