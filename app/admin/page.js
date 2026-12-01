'use client';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Messages } from '@/components/ChatBubble';
import { Text } from '@/components/ui';
import { toast, shortDate } from '@/lib/client';

const req = async (query = '', body) => {
  try {
    const r = await fetch('/api/admin' + query, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch { return { error: 'Gagal terhubung ke server' }; }
};

const TABS = [['reports', 'Laporan', 'flag'], ['posts', 'Postingan', 'posts'], ['comments', 'Komentar', 'chat'], ['notices', 'Notice', 'speaker'], ['threads', 'Chat', 'help'], ['accounts', 'Akun', 'users']];

export default function Admin() {
  const [d, setD] = useState(null), [tab, setTab] = useState('reports'), [acc, setAcc] = useState(null);

  const load = useCallback(async () => {
    const x = await req();
    if (x.error === 'unauthorized') return setD(false);
    if (x.error) return toast(x.error);
    setD(x);
  }, []);
  const loadAccounts = useCallback(async () => { const x = await req('?view=accounts'); if (x.accounts) setAcc(x); else if (x.error) toast(x.error); }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!d) return; const i = setInterval(() => !document.hidden && load(), 20000); return () => clearInterval(i); }, [!!d, load]);
  useEffect(() => { if (d && tab === 'accounts') loadAccounts(); }, [!!d, tab, loadAccounts]);

  const act = async (body, done) => {
    const r = await req('', body);
    if (r.error) { toast(r.error); return false; }
    if (done) toast(done);
    load(); if (tab === 'accounts') loadAccounts();
    return true;
  };

  if (d === null) return <div className="sp" />;
  if (d === false) return <Login onDone={load} />;

  const unreadChat = d.threads.reduce((n, t) => n + t.unread, 0);
  const count = { reports: d.reports.length, threads: unreadChat };
  const label = TABS.find((t) => t[0] === tab)[1];
  const total = { reports: d.reports.length, posts: d.posts.length, comments: d.comments.length, notices: d.notices.length, threads: d.threads.length, accounts: acc?.accounts.length }[tab];

  return (
    <>
      <div className="atop">
        <h1>{label} {total != null && <span className="mut">({total})</span>}</h1>
        <button className="bt" onClick={async () => { await req('', { action: 'logout' }); setD(false); }}><Icon n="logout" s={14} /> Keluar</button>
      </div>
      {(tab === 'reports' || tab === 'posts' || tab === 'comments') && <Items list={d[tab]} act={act} />}
      {tab === 'notices' && <Notices list={d.notices} act={act} />}
      {tab === 'threads' && <Chats threads={d.threads} act={act} reload={load} />}
      {tab === 'accounts' && <Accounts data={acc} act={act} />}
      <nav className="nav" aria-label="Menu admin">
        {TABS.map(([k, l, icon]) => (
          <button key={k} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>
            <Icon n={icon} s={22} /><span>{l}</span>
            {count[k] > 0 && <span className="badge">{count[k]}</span>}
          </button>
        ))}
      </nav>
    </>
  );
}

function Login({ onDone }) {
  const [username, setU] = useState(''), [password, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const login = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await req('', { action: 'login', username, password });
    setBusy(false);
    r.error ? setErr(r.error) : onDone();
  };
  return (
    <div className="pg">
      <form className="card form" onSubmit={login} style={{ maxWidth: 420, margin: '24px auto' }}>
        <h3>Masuk Admin</h3>
        <label>Username<input className="in" autoComplete="username" autoCapitalize="none" value={username} onChange={(e) => setU(e.target.value)} required /></label>
        <label>Password<input className="in" type="password" autoComplete="current-password" value={password} onChange={(e) => setP(e.target.value)} required /></label>
        {err && <p className="err">{err}</p>}
        <button className="pill" disabled={busy}>Masuk</button>
      </form>
    </div>
  );
}

function Items({ list, act }) {
  const ban = (id) => {
    const n = prompt('Blokir berapa hari? (kosongkan = permanen)');
    if (n === null) return;
    act({ action: 'ban', id, days: Number(n) || null, text: prompt('Alasan?') || '' }, 'Akun diblokir');
  };
  if (!list.length) return <div className="empty">Tidak ada data.</div>;
  return (
    <div className="grid">
      {list.map((x) => (
        <div className="card" key={x.type + x.id}>
          <div><b>{x.author}</b> <span className="mut small">· {shortDate(x.created_at)} · {x.type === 'post' ? 'postingan' : 'komentar'}</span></div>
          <div className="pre"><Text t={x.content} /></div>
          {x.reasons && <div className="mut small">Dilaporkan {x.reasons.length}×: {[...new Set(x.reasons)].join(', ')}</div>}
          <div className="row">
            <button className="bt d" onClick={() => confirm('Hapus?') && act({ action: 'delete_' + x.type, id: x.id }, 'Dihapus')}>Hapus</button>
            <button className="bt d" onClick={() => ban(x.user_id)}>Blokir + IP</button>
            {x.reasons && <button className="bt" onClick={() => act({ action: 'dismiss_' + x.type, id: x.id })}>Abaikan</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Notices({ list, act }) {
  const [t, setT] = useState('');
  return (
    <div className="pg">
      <textarea className="box" maxLength={1000} value={t} onChange={(e) => setT(e.target.value)} placeholder="Tulis pemberitahuan untuk semua pengguna…" />
      <div className="row"><button className="pill" disabled={!t.trim()} onClick={async () => (await act({ action: 'notice', text: t }, 'Notice terkirim')) && setT('')}>Kirim notice</button></div>
      {list.map((x) => (
        <div className="card" key={x.id}>
          <div className="pre">{x.content}</div>
          <div className="row"><span className="mut small">{shortDate(x.created_at)}</span><button className="bt d" onClick={() => confirm('Hapus?') && act({ action: 'delnotice', id: x.id })}>Hapus</button></div>
        </div>
      ))}
    </div>
  );
}

function Chats({ threads, act, reload }) {
  const [id, setId] = useState(null), [list, setList] = useState([]), [t, setT] = useState('');
  const load = useCallback(async () => {
    if (!id) return;
    const x = await req('?thread=' + id);
    if (x.messages) setList(x.messages);
  }, [id]);
  useEffect(() => {
    setList([]);
    load().then(() => id && reload());
    const i = setInterval(() => !document.hidden && load(), 5000);
    return () => clearInterval(i);
  }, [id, load, reload]);

  const send = async (e) => {
    e.preventDefault();
    if (!t.trim()) return;
    const text = t; setT('');
    if (!(await act({ action: 'reply', id, text }))) return setT(text);
    load();
  };
  const remove = async () => { if (confirm('Hapus percakapan ini?') && (await act({ action: 'delthread', id }))) setId(null); };

  return (
    <div className={'split' + (id ? ' has' : '')}>
      <div className="threads">
        {threads.length === 0 && <div className="empty">Belum ada chat.</div>}
        {threads.map((x) => (
          <button key={x.id} className={id === x.id ? 'on' : ''} onClick={() => setId(x.id)}>
            <b>Percakapan #{x.id}</b> {x.unread > 0 && <span className="tag d">{x.unread} baru</span>}
            <div className="mut small clip">{x.last}</div>
            <div className="mut small">{shortDate(x.updated_at)}</div>
          </button>
        ))}
      </div>
      <div className="pane">
        {!id ? <div className="empty">Pilih percakapan.</div> : (
          <>
            <div className="atop">
              <button className="bt back" onClick={() => setId(null)}><Icon n="back" s={14} /> Daftar</button>
              <b>Percakapan #{id}</b>
              <button className="bt d" onClick={remove}>Hapus</button>
            </div>
            <div className="msgs"><Messages list={list} mine={(m) => m.from_admin} /></div>
            <form className="send" onSubmit={send}>
              <input className="in" value={t} maxLength={1000} onChange={(e) => setT(e.target.value)} placeholder="Balas…" aria-label="Balasan" />
              <button className="pill ico" aria-label="Kirim" disabled={!t.trim()}><Icon n="send" s={18} /></button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function Accounts({ data, act }) {
  const [q, setQ] = useState(''), [nis, setNis] = useState('');
  if (!data) return <div className="sp" />;
  const term = q.trim().toLowerCase();
  const list = data.accounts.filter((a) => !term || a.nis.includes(term) || a.username.includes(term));

  const editNis = (a) => {
    const n = prompt(`NIS baru untuk ${a.username} (sekarang ${a.nis}). Password tidak berubah.`, a.nis);
    if (n && n !== a.nis) act({ action: 'set_nis', id: a.id, text: n }, 'NIS diubah');
  };
  const banAccount = (a) => {
    const n = prompt('Blokir akun + IP berapa hari? (kosongkan = permanen)');
    if (n === null) return;
    act({ action: 'ban', id: a.id, days: Number(n) || null, text: prompt('Alasan?') || '' }, 'Akun diblokir');
  };
  const blockNis = async (value) => {
    const reason = prompt(`Blokir NIS ${value}? Tulis alasan (boleh kosong).`);
    if (reason !== null) return act({ action: 'block_nis', id: value, text: reason }, 'NIS diblokir');
  };

  return (
    <>
      <div className="reply"><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari NIS atau username" aria-label="Cari akun" /></div>
      {list.length === 0 && <div className="empty">Tidak ada akun.</div>}
      <div className="grid">
        {list.map((a) => (
          <div className="card" key={a.id}>
            <div><b>{a.username}</b></div>
            <div>NIS <b>{a.nis}</b></div>
            <div className="mut small">Dibuat {shortDate(a.created_at)} · Aktif {shortDate(a.last_seen)} · {a.posts} postingan</div>
            {(a.banned || a.nis_blocked) && <div>{a.banned && <span className="tag d">Akun diblokir</span>}{a.nis_blocked && <span className="tag d">NIS diblokir</span>}</div>}
            <div className="row">
              <button className="bt" onClick={() => editNis(a)}>Ubah NIS</button>
              <button className="bt" onClick={() => confirm(`Reset password ${a.username} menjadi NIS?`) && act({ action: 'reset_password', id: a.id }, 'Password direset ke NIS')}>Reset password</button>
              <button className="bt" onClick={() => confirm('Ganti username sekarang?') && act({ action: 'new_username', id: a.id }, 'Username diganti')}>Ganti username</button>
              {a.banned
                ? <button className="bt" onClick={() => act({ action: 'unban', id: a.id }, 'Blokir akun dibuka')}>Buka blokir akun</button>
                : <button className="bt d" onClick={() => banAccount(a)}>Blokir akun</button>}
              {a.nis_blocked
                ? <button className="bt" onClick={() => act({ action: 'unblock_nis', id: a.nis }, 'Blokir NIS dibuka')}>Buka blokir NIS</button>
                : <button className="bt d" onClick={() => blockNis(a.nis)}>Blokir NIS</button>}
              <button className="bt d" onClick={() => confirm(`Hapus akun ${a.username} beserta semua postingan dan komentarnya? Tidak bisa dibatalkan.`) && act({ action: 'delete_account', id: a.id }, 'Akun dihapus')}>Hapus akun</button>
            </div>
          </div>
        ))}
      </div>
      <div className="pg">
        <h3>NIS diblokir ({data.blocked.length})</h3>
        <form className="row" onSubmit={async (e) => { e.preventDefault(); if (await blockNis(nis)) setNis(''); }}>
          <input className="in" inputMode="numeric" maxLength={6} value={nis} onChange={(e) => setNis(e.target.value.replace(/\D/g, ''))} placeholder="NIS yang mau diblokir" aria-label="NIS" />
          <button className="pill" disabled={nis.length !== 6}>Blokir</button>
        </form>
        {data.blocked.map((b) => (
          <div className="card" key={b.nis}>
            <div><b>{b.nis}</b> <span className="mut small">· {shortDate(b.created_at)} {b.reason && '· ' + b.reason}</span></div>
            <div className="row"><button className="bt" onClick={() => act({ action: 'unblock_nis', id: b.nis }, 'Blokir NIS dibuka')}>Buka blokir</button></div>
          </div>
        ))}
      </div>
    </>
  );
}
