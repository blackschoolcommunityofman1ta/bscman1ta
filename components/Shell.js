'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icon from './Icon';
import Verify from './Verify';
import ChatBubble from './ChatBubble';
import Compose from './Compose';
import SearchSidebar from './SearchSidebar';
import { Avatar, Modal, Text } from './ui';
import { api, emit } from '@/lib/client';

const MOB_NAV = [
  ['/', 'Beranda', 'home'],
  ['/saved', 'Tersimpan', 'mark'],
  ['/notices', 'Pemberitahuan', 'speaker'],
  ['/rules', 'Aturan', 'shield'],
];

const DESK_NAV = [
  ['/', 'Beranda', 'home'],
  ['/notifications', 'Notifikasi', 'bell'],
  ['/saved', 'Tersimpan', 'mark'],
  ['/notices', 'Pemberitahuan', 'speaker'],
  ['/rules', 'Aturan', 'shield'],
];

const ls = {
  get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

const pwDismissed = () => { try { return !!sessionStorage.getItem('pwLater'); } catch { return false; } };
const pwLater = () => { try { sessionStorage.setItem('pwLater', '1'); } catch {} };

const isIosSafari = () => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  return ios && !standalone;
};

function Hourglass() {
  return (
    <div className="hg-wrap" aria-hidden="true">
      <svg className="hg" viewBox="0 0 64 64">
        <defs>
          <clipPath id="hg-clip-top">
            <path d="M21 10 H43 V15 C43 22 33.5 28.5 32 31.5 C30.5 28.5 21 22 21 15 Z" />
          </clipPath>
          <clipPath id="hg-clip-bot">
            <path d="M32 32.5 C33.5 35.5 43 42 43 49 V54 H21 V49 C21 42 30.5 35.5 32 32.5 Z" />
          </clipPath>
        </defs>
        <g clipPath="url(#hg-clip-top)">
          <rect className="hg-top" x="20" y="10" width="24" height="22" fill="var(--ac)" />
        </g>
        <g clipPath="url(#hg-clip-bot)">
          <rect className="hg-bot" x="20" y="32" width="24" height="22" fill="var(--ac)" />
        </g>
        <line className="hg-stream" x1="32" y1="32" x2="32" y2="54" stroke="var(--ac)" strokeWidth="2" strokeDasharray="3 2" />
        <path
          d="M20 8 L20 15 C20 23 30 29 31 32 C30 35 20 41 20 49 L20 56 M44 8 L44 15 C44 23 34 29 33 32 C34 35 44 41 44 49 L44 56"
          fill="none"
          stroke="var(--tx)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line x1="16" y1="8" x2="48" y2="8" stroke="var(--tx)" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="16" y1="56" x2="48" y2="56" stroke="var(--tx)" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default function Shell({ children }) {
  const path = usePathname() || '/';
  const router = useRouter();
  const admin = path.startsWith('/admin');
  const open = path === '/rules' || path === '/testing';
  const [state, setState] = useState('loading'), [message, setMessage] = useState('');
  const [user, setUser] = useState(null);
  const [unread, setUnread] = useState(0), [toast, setToast] = useState('');
  const [notices, setNotices] = useState([]), [welcome, setWelcome] = useState(false);
  const [defaultPw, setDefaultPw] = useState(false), [install, setInstall] = useState(null);
  const [deskCompose, setDeskCompose] = useState(false);

  const boot = useCallback(async () => {
    const me = await api('/api/me?full=1');
    if (!me.username) {
      if (me.maintenance) { setMessage(me.error || 'Website sedang maintenance'); setState('maintenance'); }
      else if (!me.needVerify && !me.banned) { setMessage(me.error || 'Gagal memuat'); setState('error'); }
      return;
    }
    setUser({ username: me.username, nis: me.nis });
    setState('ok'); setUnread(me.unread); setDefaultPw(me.default_password && !pwDismissed());
    setWelcome(!ls.get('welcomed'));
    const d = await api('/api/notices');
    const seen = ls.get('noticeSeen');
    setNotices((d.notices || []).filter((x) => x.created_at > seen));
  }, []);

  useEffect(() => {
    const auth = (e) => { setState(e.detail.state); setMessage(e.detail.message || ''); };
    const recheck = () => { setState('loading'); boot(); };
    const note = (e) => { setToast(e.detail); clearTimeout(window.__bscToast); window.__bscToast = setTimeout(() => setToast(''), 2800); };
    const read = () => setUnread(0), changed = () => setDefaultPw(false);
    const shouldPromptInstall = () => Date.now() - Number(ls.get('installLater') || 0) > 3 * 864e5;
    const bip = (e) => { e.preventDefault(); if (shouldPromptInstall()) setInstall(e); };
    const events = { 'bsc-auth': auth, 'bsc-boot': recheck, 'bsc-toast': note, 'bsc-read': read, 'bsc-password': changed, beforeinstallprompt: bip };
    Object.entries(events).forEach(([k, f]) => addEventListener(k, f));
    if (isIosSafari() && shouldPromptInstall()) setInstall({ ios: true });
    if (!admin) boot();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => Object.entries(events).forEach(([k, f]) => removeEventListener(k, f));
  }, [admin, boot]);

  // periksa notifikasi baru saat pindah halaman, tab fokus, dan tiap 10 detik
  useEffect(() => {
    if (admin || state !== 'ok') return;
    const check = () => {
      if (document.hidden) return;
      api('/api/me').then((d) => {
        if (d.username) {
          setUser((prev) => (prev?.username === d.username && prev?.nis === d.nis ? prev : { username: d.username, nis: d.nis }));
          setUnread(d.unread);
        } else if (d.maintenance) {
          setMessage(d.error || 'Website sedang maintenance');
          setState('maintenance');
        }
      });
    };
    if (path !== '/notifications') check();
    const i = setInterval(check, 10000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [admin, state, path]);

  const search = () => {
    if (path === '/') emit('bsc-search');
    else { window.__bscSearch = true; router.push('/'); }
  };
  const seenNotices = () => { ls.set('noticeSeen', notices[0].created_at); setNotices([]); };
  const later = () => { ls.set('installLater', String(Date.now())); setInstall(null); };

  const popup = state !== 'ok' || open || admin ? null
    : welcome ? 'welcome' : notices.length ? 'notice' : defaultPw && path !== '/settings' ? 'password' : install ? 'install' : null;
  const show = admin || open || state === 'ok';

  // Indeks tab aktif untuk animasi pill Liquid Glass di mobile (0..3 untuk menu, 4 untuk avatar profil/pengaturan)
  const mobActiveIdx = path === '/settings' ? 4 : MOB_NAV.findIndex(([href]) => href === path);

  return (
    <div className={'app' + (admin ? ' admin' : '')}>
      {/* Header Atas (selalu tampil di Admin, hanya tampil di Mobile untuk pengguna) */}
      <header className={'hd' + (!admin ? ' mob-only' : '')}>
        <Link href="/" className="brand"><img src="/ikon.png" alt="" width="34" height="34" /><div><b>Black School Community</b><span>of MAN1TA</span></div></Link>
        {!admin && (
          <div className="hdr">
            <button className="ib" aria-label="Cari" onClick={search}><Icon n="search" s={22} /></button>
            <Link className="ib" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'} href="/notifications">
              <Icon n="bell" s={22} />{unread > 0 && <span className="dot" />}
            </Link>
          </div>
        )}
      </header>

      {/* Sidebar Kiri Desktop & Tablet (pengguna) */}
      {!admin && (
        <aside className="lside desk-only" aria-label="Menu utama">
          <div className="lside-top">
            <Link href="/" className="lside-brand">
              <img src="/ikon.png" alt="" width="34" height="34" />
              <div>
                <b>Black School Community</b>
                <span>of MAN1TA</span>
              </div>
            </Link>

            <nav className="lnav">
              {DESK_NAV.map(([href, label, icon]) => (
                <Link key={href} href={href} className={path === href ? 'on' : ''} aria-current={path === href ? 'page' : undefined}>
                  <span className="lnav-ico">
                    <Icon n={icon} s={24} />
                    {href === '/notifications' && unread > 0 && (
                      <span className="lnav-badge">{unread > 99 ? '99+' : unread}</span>
                    )}
                  </span>
                  <span>{label}</span>
                </Link>
              ))}
            </nav>

            {state === 'ok' && (
              <button type="button" className="lpost-btn" onClick={() => setDeskCompose(true)}>
                Posting
              </button>
            )}
          </div>

          {user && (
            <Link
              href="/settings"
              className={'lprofile' + (path === '/settings' ? ' on' : '')}
              aria-current={path === '/settings' ? 'page' : undefined}
              title="Pengaturan akun"
            >
              <Avatar name={user.username} />
              <div className="lprofile-info">
                <b className="clip">{user.username}</b>
                <span className="clip">{user.nis}</span>
              </div>
            </Link>
          )}
        </aside>
      )}

      {/* Kolom Konten Utama */}
      <main className="col">
        {show ? children
          : state === 'maintenance' ? (
            <div className="empty">
              <Hourglass />
              <h2>Maintenance Sedang Berlangsung</h2>
              <p className="pre">{message}</p>
            </div>
          )
          : state === 'error' ? <div className="empty"><h2>{message}</h2></div>
          : state === 'banned' ? (
            <div className="empty">
              <h2>{message}</h2>
              <p>Merasa ini keliru? Hubungi admin lewat tombol chat di pojok bawah.</p>
              <button className="bt" onClick={async () => { await api('/api/auth', null, 'DELETE'); setState('guest'); }}>Keluar dari akun</button>
            </div>
          ) : state === 'loading' ? <div className="sp" /> : null}
      </main>

      {/* Sidebar Kanan Desktop & Tablet: Panel Pencarian */}
      {!admin && (state === 'ok' || open) && <SearchSidebar />}

      {/* Navigasi Bawah Mobile: Liquid Glass */}
      {!admin && (
        <nav className="nav mob-glass mob-only" aria-label="Menu utama">
          <div
            className="nav-indicator"
            style={{
              opacity: mobActiveIdx >= 0 ? 1 : 0,
              transform: `translateX(${Math.max(0, mobActiveIdx) * 100}%)`,
            }}
          />
          {MOB_NAV.map(([href, label, icon]) => (
            <Link key={href} href={href} className={path === href ? 'on' : ''} aria-current={path === href ? 'page' : undefined}>
              <Icon n={icon} s={21} />
              <span>{label}</span>
            </Link>
          ))}
          <Link
            href="/settings"
            className={'nav-av-link' + (path === '/settings' ? ' on' : '')}
            aria-label="Pengaturan"
            aria-current={path === '/settings' ? 'page' : undefined}
          >
            <Avatar name={user?.username || 'anonim'} s />
          </Link>
        </nav>
      )}

      {!admin && deskCompose && (
        <Compose
          username={user?.username}
          onClose={() => setDeskCompose(false)}
          onDone={() => {
            setDeskCompose(false);
            if (path !== '/') router.push('/');
          }}
        />
      )}

      {!admin && !open && state === 'guest' && <Verify onDone={() => { setState('loading'); boot(); }} />}
      {!admin && <ChatBubble />}

      {popup === 'welcome' && (
        <Modal>
          <div className="wl">
            <img src="/ikon.png" alt="" width="64" height="64" />
            <h2>Selamat datang di Black School Community</h2>
            <p className="mut">Ruang anonim untuk siswa. Sebelum mulai, baca dulu aturan komunitasnya ya.</p>
            <button className="pill" onClick={() => { ls.set('welcomed', '1'); setWelcome(false); router.push('/rules'); }}>Lanjutkan</button>
          </div>
        </Modal>
      )}
      {popup === 'notice' && (
        <Modal onClose={seenNotices}>
          <h3>Pemberitahuan Admin</h3>
          {notices.map((x) => <div key={x.id} className="card pre"><Text t={x.content} /></div>)}
          <div className="mf"><button className="pill" onClick={seenNotices}>Mengerti</button></div>
        </Modal>
      )}
      {popup === 'password' && (
        <Modal onClose={() => { pwLater(); setDefaultPw(false); }}>
          <h3>Ganti password kamu</h3>
          <p className="mut">Password kamu masih sama dengan NIS. Siapa pun yang tahu NIS-mu bisa masuk ke akunmu.</p>
          <div className="mf">
            <button className="bt" onClick={() => { pwLater(); setDefaultPw(false); }}>Nanti</button>
            <button className="pill" onClick={() => router.push('/settings')}>Ganti sekarang</button>
          </div>
        </Modal>
      )}
      {popup === 'install' && (
        <Modal onClose={later}>
          <div className="wl">
            <img src="/ikon.png" alt="" width="64" height="64" />
            <h2>Tambahkan ke layar utama</h2>
            {install.ios ? (
              <>
                <p className="mut">Di Safari iPhone, ketuk tombol <b>Bagikan</b> (ikon kotak dengan panah ke atas) di bilah menu bawah, lalu pilih <b>Tambahkan ke Layar Utama</b>.</p>
                <div className="row center"><button className="pill" onClick={later}>Mengerti</button></div>
              </>
            ) : (
              <>
                <p className="mut">Buka lebih cepat, seperti aplikasi.</p>
                <div className="row center">
                  <button className="pill" onClick={async () => { install.prompt(); await install.userChoice; setInstall(null); }}>Tambahkan sekarang</button>
                  <button className="bt" onClick={later}>Nanti</button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
