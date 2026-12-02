'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { Avatar, PageTitle } from '@/components/ui';
import { api, emit, toast } from '@/lib/client';
import { NIS_RE } from '@/lib/shared';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function TestingLoginPage() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [maintMsg, setMaintMsg] = useState('');
  const [checked, setChecked] = useState(false);
  const [nis, setNis] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const tsRef = useRef(null);
  const widRef = useRef(null);

  useEffect(() => {
    api('/api/me').then((d) => {
      if (d?.username) setMe(d);
      if (d?.maintenance && d?.error) setMaintMsg(d.error);
      setChecked(true);
    });
  }, []);

  useEffect(() => {
    if (!SITE_KEY || !checked || me || !tsRef.current) return;
    let active = true;
    const renderWidget = () => {
      if (!active || !window.turnstile || !tsRef.current || widRef.current !== null) return;
      widRef.current = window.turnstile.render(tsRef.current, {
        sitekey: SITE_KEY,
        theme: 'dark',
        callback: (t) => setToken(t),
        'expired-callback': () => setToken(''),
      });
    };
    if (window.turnstile) {
      renderWidget();
    } else if (!document.querySelector('script[data-bsc-ts]')) {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.dataset.bscTs = '1';
      s.onload = renderWidget;
      document.head.appendChild(s);
    } else {
      const i = setInterval(() => {
        if (window.turnstile) { clearInterval(i); renderWidget(); }
      }, 200);
      return () => { active = false; clearInterval(i); };
    }
    return () => {
      active = false;
      if (widRef.current !== null && window.turnstile) {
        try { window.turnstile.remove(widRef.current); } catch {}
        widRef.current = null;
      }
    };
  }, [checked, me]);

  const resetTurnstile = () => {
    if (widRef.current !== null && window.turnstile) {
      try { window.turnstile.reset(widRef.current); setToken(''); } catch {}
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!NIS_RE.test(nis)) return setErr('Format NIS tidak valid');
    if (!password) return setErr('Isi password terlebih dahulu');
    if (SITE_KEY && !token) return setErr('Selesaikan verifikasi keamanan terlebih dahulu');

    setBusy(true);
    setErr('');
    const r = await api('/api/auth', { nis, password, token });

    if (r.error) {
      setBusy(false);
      resetTurnstile();
      if (r.maintenance || (maintMsg && r.error === maintMsg)) {
        setErr('Akses ditolak.');
      } else {
        setErr(r.error);
      }
      return;
    }

    const check = await api('/api/me');
    setBusy(false);

    if (!check?.is_testing) {
      await api('/api/auth', null, 'DELETE');
      resetTurnstile();
      setErr('Akses ditolak.');
      return;
    }

    toast('Berhasil masuk ke akun testing');
    emit('bsc-boot');
    router.push('/');
  };

  const logout = async () => {
    await api('/api/auth', null, 'DELETE');
    setMe(null);
    emit('bsc-boot');
    toast('Keluar dari akun');
  };

  if (!checked) return <><PageTitle title="Akses Testing" /><div className="sp" /></>;

  return (
    <>
      <PageTitle title="Akses Testing" />
      <div className="pg">
        {me ? (
          <div className="card" style={{ maxWidth: 440, margin: '16px auto' }}>
            <div className="who">
              <Avatar name={me.username} />
              <div>
                <b>{me.username}</b>{' '}
                {me.is_testing ? <span className="tag ok">Akun Testing</span> : <span className="tag">Akun Biasa</span>}
                <div className="mut small">Kamu sedang masuk ke dalam sesi aktif.</div>
              </div>
            </div>
            <div className="row" style={{ marginTop: 14, marginBottom: 0 }}>
              <button type="button" className="pill" onClick={() => { emit('bsc-boot'); router.push('/'); }}>
                Buka Beranda
              </button>
              <button type="button" className="bt d" onClick={logout}>
                <Icon n="logout" s={15} /> Keluar
              </button>
            </div>
          </div>
        ) : (
          <form className="card form" onSubmit={submit} style={{ maxWidth: 440, margin: '16px auto' }}>
            <h3>Masuk Akun Testing</h3>
            <p className="mut small" style={{ marginTop: 0 }}>
              Halaman ini khusus digunakan untuk pengujian sistem. Hanya akun yang terdaftar sebagai <b>Akun Testing</b> yang dapat masuk saat maintenance berlangsung.
            </p>
            <label>
              NIS Testing (6 digit)
              <input
                className="in"
                inputMode="numeric"
                maxLength={6}
                autoComplete="username"
                value={nis}
                onChange={(e) => setNis(e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan Username Akun Testing"
                required
              />
            </label>
            <label>
              Password
              <input
                className="in"
                type="password"
                maxLength={100}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password akun testing"
                required
              />
            </label>
            {SITE_KEY && <div className="ts" ref={tsRef} />}
            {err && <p className="err">{err}</p>}
            <button className="pill" disabled={busy || nis.length !== 6 || !password}>
              {busy ? 'Memeriksa…' : 'Masuk Akun Testing'}
            </button>
          </form>
        )}
      </div>
    </>
  );
}
