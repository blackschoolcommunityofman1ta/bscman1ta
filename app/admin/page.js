'use client';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import PostMedia from '@/components/PostMedia';
import { Messages } from '@/components/ChatBubble';
import { Text, LinkPreview } from '@/components/ui';
import { toast, shortDate } from '@/lib/client';

const req = async (query = '', body) => {
  try {
    const r = await fetch('/api/admin' + query, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch { return { error: 'Gagal terhubung ke server' }; }
};

const isBusyInteracting = () => {
  if (typeof document === 'undefined') return false;
  if (document.querySelector('.bd, .lb')) return true;
  return [...document.querySelectorAll('video')].some((v) => !v.paused && !v.ended);
};

const TABS = [
  ['reports', 'Laporan', 'flag'],
  ['posts', 'Postingan', 'posts'],
  ['comments', 'Komentar', 'chat'],
  ['notices', 'Notice', 'speaker'],
  ['threads', 'Chat', 'help'],
  ['accounts', 'Akun', 'users'],
  ['settings', 'Pengaturan', 'gear'],
];

const BLOCK_DURATIONS = [
  [1, '24 jam'],
  [3, '3 hari'],
  [7, '7 hari'],
  [14, '14 hari'],
  [30, '30 hari'],
  [90, '90 hari'],
  [180, '180 hari'],
  [365, '365 hari'],
  [null, 'Permanen'],
];

export default function Admin() {
  const [d, setD] = useState(null), [tab, setTab] = useState('reports'), [acc, setAcc] = useState(null);

  const load = useCallback(async (silent = false) => {
    const x = await req();
    if (x.error === 'unauthorized') return setD(false);
    if (x.error) { if (!silent) toast(x.error); return; }
    setD(x);
  }, []);
  const loadAccounts = useCallback(async (silent = false) => {
    const x = await req('?view=accounts');
    if (x.accounts) setAcc(x);
    else if (x.error && !silent) toast(x.error);
  }, []);

  useEffect(() => { load(false); }, [load]);
  useEffect(() => {
    if (!d) return;
    const ms = tab === 'threads' ? 5000 : 10000;
    const tick = () => {
      if (document.hidden || isBusyInteracting()) return;
      load(true);
    };
    const i = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [!!d, tab, load]);

  useEffect(() => {
    if (!d || (tab !== 'accounts' && tab !== 'settings')) return;
    loadAccounts(false);
    if (tab !== 'accounts') return;
    const i = setInterval(() => {
      if (!document.hidden && !isBusyInteracting()) loadAccounts(true);
    }, 15000);
    return () => clearInterval(i);
  }, [!!d, tab, loadAccounts]);

  const act = async (body, done) => {
    const r = await req('', body);
    if (r.error) { toast(r.error); return false; }
    if (done) toast(done);
    load(true); if (tab === 'accounts' || tab === 'settings') loadAccounts(true);
    return true;
  };

  if (d === null) return <div className="sp" />;
  if (d === false) return <Login onDone={() => load(false)} />;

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
      {tab === 'threads' && <Chats threads={d.threads} act={act} reload={() => load(true)} />}
      {tab === 'accounts' && <Accounts data={acc} act={act} />}
      {tab === 'settings' && <ControlPanel settings={d.settings} accountsData={acc} act={act} />}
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

function ControlPanel({ settings, accountsData, act }) {
  const [maintenance, setMaintenance] = useState(!!settings?.maintenance);
  const [msg, setMsg] = useState(settings?.message || 'Website sedang dalam pemeliharaan. Silakan coba beberapa saat lagi.');
  const [dirty, setDirty] = useState(false);
  const [testNis, setTestNis] = useState('');
  const [testPw, setTestPw] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setMaintenance(!!settings.maintenance);
    if (!dirty && settings.message) setMsg(settings.message);
  }, [settings?.maintenance, settings?.message, dirty]);

  const saveStatus = async (nextState, customToast) => {
    if (busy) return;
    setBusy(true);
    const ok = await act(
      { action: 'set_maintenance', id: nextState ? '1' : '0', text: msg },
      customToast || (nextState ? 'Mode maintenance diaktifkan' : 'Website kembali dapat digunakan')
    );
    setBusy(false);
    if (ok) {
      setMaintenance(nextState);
      setDirty(false);
    }
  };

  const createTesting = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ok = await act(
      { action: 'create_testing_account', id: testNis, password: testPw || testNis },
      'Akun testing berhasil dibuat'
    );
    setBusy(false);
    if (ok) { setTestNis(''); setTestPw(''); }
  };

  const testingAccounts = (accountsData?.accounts || []).filter((a) => a.is_testing);

  return (
    <div className="pg">
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h3 style={{ margin: 0 }}>Status Website</h3>
          {maintenance
            ? <span className="tag d">Sedang Maintenance</span>
            : <span className="tag ok">Dapat Digunakan</span>}
        </div>
        <p className="mut small">Saat mode maintenance aktif, pengguna umum tidak dapat mengakses maupun masuk ke website. Hanya admin dan akun testing yang dapat masuk.</p>
        <label style={{ display: 'block', margin: '10px 0' }}>
          <span className="mut small">Pesan pemberitahuan saat maintenance:</span>
          <textarea
            className="box"
            style={{ minHeight: 74, marginTop: 6 }}
            maxLength={300}
            value={msg}
            onChange={(e) => { setMsg(e.target.value); setDirty(true); }}
            placeholder="Tulis pesan maintenance untuk pengunjung…"
          />
        </label>
        <div className="row" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={!maintenance ? 'pill' : 'bt'}
            disabled={busy}
            onClick={() => saveStatus(false)}
          >
            Dapat Digunakan
          </button>
          <button
            type="button"
            className={maintenance ? 'pill red' : 'bt d'}
            disabled={busy}
            onClick={() => saveStatus(true)}
          >
            Sedang Maintenance
          </button>
          <button
            type="button"
            className="bt"
            disabled={busy || !msg.trim()}
            onClick={() => saveStatus(maintenance, 'Pesan maintenance disimpan')}
          >
            Simpan pesan
          </button>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h3 style={{ margin: 0 }}>Akun Testing ({testingAccounts.length})</h3>
          <a className="bt" href="/testing" target="_blank" rel="noopener noreferrer">Buka halaman /testing</a>
        </div>
        <p className="mut small">Akun testing dapat masuk kapan pun melalui halaman khusus <a className="ln" href="/testing" target="_blank" rel="noopener noreferrer">/testing</a> meskipun status website sedang maintenance.</p>
        <form className="row" onSubmit={createTesting}>
          <input
            className="in"
            inputMode="numeric"
            maxLength={6}
            value={testNis}
            onChange={(e) => setTestNis(e.target.value.replace(/\D/g, ''))}
            placeholder="NIS akun testing (6 digit)"
            aria-label="NIS akun testing"
          />
          <input
            className="in"
            type="password"
            maxLength={100}
            value={testPw}
            onChange={(e) => setTestPw(e.target.value)}
            placeholder="Password (kosong = sama dengan NIS)"
            aria-label="Password akun testing"
          />
          <button className="pill" disabled={testNis.length !== 6 || busy}>Buat Akun Testing</button>
        </form>

        {testingAccounts.length === 0 ? (
          <p className="mut small" style={{ marginBottom: 0 }}>Belum ada akun testing. Kamu juga bisa menandai akun yang sudah ada menjadi akun testing lewat tab Akun.</p>
        ) : (
          <div className="grid" style={{ padding: '6px 0 0' }}>
            {testingAccounts.map((a) => (
              <div className="card" key={a.id} style={{ background: 'var(--card)' }}>
                <div><b>{a.username}</b> <span className="mut small">({a.nis})</span> <span className="tag ok">Testing</span></div>
                <div className="mut small">Dibuat {shortDate(a.created_at)} · Aktif {shortDate(a.last_seen)}</div>
                <div className="row">
                  <button className="bt" onClick={() => act({ action: 'toggle_testing', id: a.id }, 'Status akun testing dicabut')}>Cabut status testing</button>
                  <button className="bt d" onClick={() => confirm(`Hapus akun testing ${a.username} (${a.nis})?`) && act({ action: 'delete_account', id: a.id }, 'Akun dihapus')}>Hapus akun</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Items({ list, act }) {
  if (!list.length) return <div className="empty">Tidak ada data.</div>;
  return (
    <div className="grid">
      {list.map((x) => (
        <div className="card" key={x.type + x.id}>
          <div><b>{x.author}</b> <span className="mut small">({x.nis || '-'}) · {shortDate(x.created_at)} · {x.type === 'post' ? 'postingan' : 'komentar'}</span></div>
          {x.content && <div className="pre"><Text t={x.content} /></div>}
          {x.media_url && <PostMedia post={x} />}
          <LinkPreview text={x.content} />
          {x.reasons && <div className="mut small">Dilaporkan {x.reasons.length}×: {[...new Set(x.reasons)].join(', ')}</div>}
          <div className="row">
            <button className="bt d" onClick={() => confirm('Hapus?') && act({ action: 'delete_' + x.type, id: x.id }, 'Dihapus')}>Hapus</button>
            {x.reasons && <button className="bt" onClick={() => act({ action: 'dismiss_' + x.type, id: x.id })}>Abaikan</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Notices({ list, act }) {
  const [t, setT] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editVal, setEditVal] = useState('');
  const [replies, setReplies] = useState({});

  const startEdit = (x) => {
    setEditingId(x.id);
    setEditVal(x.content);
  };

  const saveEdit = async (id) => {
    if (!editVal.trim()) return;
    if (await act({ action: 'edit_notice', id, text: editVal }, 'Notice berhasil diedit')) {
      setEditingId(null);
      setEditVal('');
    }
  };

  const sendReply = async (e, commentId) => {
    e.preventDefault();
    const text = (replies[commentId] || '').trim();
    if (!text) return;
    if (await act({ action: 'reply_notice', id: commentId, text }, 'Balasan terkirim')) {
      setReplies((prev) => ({ ...prev, [commentId]: '' }));
    }
  };

  return (
    <div className="pg">
      <textarea className="box" maxLength={1000} value={t} onChange={(e) => setT(e.target.value)} placeholder="Tulis pemberitahuan untuk semua pengguna…" />
      <div className="row"><button className="pill" disabled={!t.trim()} onClick={async () => (await act({ action: 'notice', text: t }, 'Notice terkirim')) && setT('')}>Kirim notice</button></div>
      {list.map((x) => (
        <div className="card" key={x.id}>
          {editingId === x.id ? (
            <>
              <textarea
                className="box"
                maxLength={1000}
                value={editVal}
                onChange={(e) => setEditVal(e.target.value)}
                placeholder="Edit isi pemberitahuan…"
              />
              <div className="row">
                <button className="pill" disabled={!editVal.trim()} onClick={() => saveEdit(x.id)}>Simpan</button>
                <button className="bt" onClick={() => setEditingId(null)}>Batal</button>
              </div>
            </>
          ) : (
            <>
              <div className="pre"><Text t={x.content} /></div>
              <div className="row">
                <span className="mut small">{shortDate(x.created_at)}</span>
                <button className="bt" onClick={() => startEdit(x)}>Edit</button>
                <button className="bt d" onClick={() => confirm('Hapus?') && act({ action: 'delnotice', id: x.id })}>Hapus</button>
              </div>
            </>
          )}

          {(x.comments || []).length > 0 && (
            <div style={{ borderTop: '1px solid var(--line)', marginTop: 10, paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="mut small">Komentar pengguna ({x.comments.length})</div>
              {x.comments.map((c) => (
                <div key={c.id} style={{ background: 'var(--card)', borderRadius: 10, padding: 10 }}>
                  <div className="row" style={{ justifyContent: 'space-between', margin: 0 }}>
                    <div><b>{c.author}</b> <span className="mut small">({c.nis || '-'}) · {shortDate(c.created_at)}</span></div>
                    <button className="bt d" onClick={() => confirm('Hapus komentar ini?') && act({ action: 'delnotice_comment', id: c.id }, 'Komentar dihapus')}>Hapus</button>
                  </div>
                  <div className="pre" style={{ marginTop: 4 }}><Text t={c.content} /></div>

                  {(c.replies || []).map((r) => (
                    <div key={r.id} style={{ marginTop: 8, paddingLeft: 10, borderLeft: '2px solid var(--ac)' }}>
                      <div className="row" style={{ justifyContent: 'space-between', margin: 0 }}>
                        <div><span className="tag" style={{ borderColor: 'var(--ac)', color: 'var(--ac)' }}>Admin</span> <span className="mut small">· {shortDate(r.created_at)}</span></div>
                        <button className="bt d" onClick={() => confirm('Hapus balasan ini?') && act({ action: 'delnotice_comment', id: r.id }, 'Balasan dihapus')}>Hapus</button>
                      </div>
                      <div className="pre" style={{ marginTop: 2 }}><Text t={r.content} /></div>
                    </div>
                  ))}

                  <form className="row" style={{ marginTop: 8, marginBottom: 0 }} onSubmit={(e) => sendReply(e, c.id)}>
                    <input
                      className="in"
                      maxLength={500}
                      value={replies[c.id] || ''}
                      onChange={(e) => setReplies((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder={`Balas ${c.author} (${c.nis || '-'})…`}
                    />
                    <button className="pill" disabled={!(replies[c.id] || '').trim()}>Balas</button>
                  </form>
                </div>
              ))}
            </div>
          )}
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
    const tick = () => { if (!document.hidden) load(); };
    const i = setInterval(tick, 2500);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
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
  const [blockTarget, setBlockTarget] = useState(null), [days, setDays] = useState(7), [reason, setReason] = useState(''), [busy, setBusy] = useState(false);
  if (!data) return <div className="sp" />;
  const term = q.trim().toLowerCase();
  const list = data.accounts.filter((a) => !term || a.nis.includes(term) || a.username.includes(term));

  const editNis = (a) => {
    const n = prompt(`NIS baru untuk ${a.username} (sekarang ${a.nis}). Password tidak berubah.`, a.nis);
    if (n && n !== a.nis) act({ action: 'set_nis', id: a.id, text: n }, 'NIS diubah');
  };
  const openBlockNis = (value, username = '') => {
    setBlockTarget({ nis: value, username });
    setDays(7);
    setReason('');
  };
  const submitBlockNis = async (e) => {
    e.preventDefault();
    if (!blockTarget || busy) return;
    setBusy(true);
    const ok = await act({ action: 'block_nis', id: blockTarget.nis, days, text: reason }, 'NIS diblokir & akun dihapus');
    setBusy(false);
    if (ok) {
      if (nis === blockTarget.nis) setNis('');
      setBlockTarget(null);
    }
  };

  return (
    <>
      <div className="reply"><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari NIS atau username" aria-label="Cari akun" /></div>
      {list.length === 0 && <div className="empty">Tidak ada akun.</div>}
      <div className="grid">
        {list.map((a) => (
          <div className="card" key={a.id}>
            <div><b>{a.username}</b> <span className="mut small">({a.nis})</span> {a.is_testing && <span className="tag ok">Testing</span>}</div>
            <div className="mut small">Dibuat {shortDate(a.created_at)} · Aktif {shortDate(a.last_seen)} · {a.posts} postingan</div>
            <div className="row">
              <button className="bt" onClick={() => editNis(a)}>Ubah NIS</button>
              <button className="bt" onClick={() => confirm(`Reset password ${a.username} (${a.nis}) menjadi NIS?`) && act({ action: 'reset_password', id: a.id }, 'Password direset ke NIS')}>Reset password</button>
              <button className="bt" onClick={() => confirm('Ganti username sekarang?') && act({ action: 'new_username', id: a.id }, 'Username diganti')}>Ganti username</button>
              <button className="bt" onClick={() => act({ action: 'toggle_testing', id: a.id }, a.is_testing ? 'Status testing dicabut' : 'Dijadikan akun testing')}>
                {a.is_testing ? 'Cabut Testing' : 'Jadikan Testing'}
              </button>
              <button className="bt d" onClick={() => openBlockNis(a.nis, a.username)}>Blokir NIS</button>
              <button className="bt d" onClick={() => confirm(`Hapus akun ${a.username} (${a.nis}) beserta semua postingan dan komentarnya? Tidak bisa dibatalkan.`) && act({ action: 'delete_account', id: a.id }, 'Akun dihapus')}>Hapus akun</button>
            </div>
          </div>
        ))}
      </div>
      <div className="pg">
        <h3>NIS diblokir ({data.blocked.length})</h3>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (nis.length === 6) openBlockNis(nis); }}>
          <input className="in" inputMode="numeric" maxLength={6} value={nis} onChange={(e) => setNis(e.target.value.replace(/\D/g, ''))} placeholder="NIS yang mau diblokir" aria-label="NIS" />
          <button className="pill" disabled={nis.length !== 6}>Blokir</button>
        </form>
        {data.blocked.map((b) => (
          <div className="card" key={b.nis}>
            <div>
              <b>{b.nis}</b>{' '}
              <span className="mut small">
                · {shortDate(b.created_at)} · {b.expires_at ? `Sampai ${shortDate(b.expires_at)}` : 'Permanen'}{b.reason && ' · ' + b.reason}
              </span>
            </div>
            <div className="row"><button className="bt" onClick={() => act({ action: 'unblock_nis', id: b.nis }, 'Blokir NIS dibuka')}>Buka blokir</button></div>
          </div>
        ))}
      </div>

      {blockTarget && (
        <div className="bd" onClick={() => !busy && setBlockTarget(null)}>
          <form className="md" onClick={(e) => e.stopPropagation()} onSubmit={submitBlockNis}>
            <h3>Blokir NIS {blockTarget.nis}{blockTarget.username ? ` (${blockTarget.username})` : ''}</h3>
            <p className="mut small">Akun dengan NIS ini akan otomatis terhapus dan NIS tidak dapat dipakai membuat akun baru sampai durasi blokir berakhir atau dibuka oleh admin.</p>
            <div className="dur">
              <span className="mut">Pilih durasi blokir:</span>
              {BLOCK_DURATIONS.map(([val, lbl]) => (
                <button key={lbl} type="button" className={'chip' + (days === val ? ' on' : '')} onClick={() => setDays(val)}>
                  {lbl}
                </button>
              ))}
            </div>
            <input className="in full" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Alasan blokir (opsional)" />
            <div className="mf">
              <button type="button" className="bt" disabled={busy} onClick={() => setBlockTarget(null)}>Batal</button>
              <button type="submit" className="pill red" disabled={busy}>Blokir NIS</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
