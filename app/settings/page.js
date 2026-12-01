'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Avatar, PageTitle } from '@/components/ui';
import { api, emit, toast, shortDate } from '@/lib/client';

const THEMES = [
  ['dark', 'Dark Mode (Bawaan)'],
  ['light', 'Light Mode'],
  ['system', 'System Default'],
];

export default function Settings() {
  const [me, setMe] = useState(null);
  const [theme, setTheme] = useState('dark');
  const [f, setF] = useState({ old: '', next: '', again: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/api/me').then((d) => d.username && setMe(d));
    try { setTheme(localStorage.getItem('bscTheme') || 'dark'); } catch {}
  }, []);

  const changeTheme = (val) => {
    setTheme(val);
    document.documentElement.dataset.theme = val;
    try { localStorage.setItem('bscTheme', val); } catch {}
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (f.next !== f.again) return setErr('Ulangan password baru tidak sama');
    setBusy(true); setErr('');
    const r = await api('/api/password', { old: f.old, next: f.next });
    setBusy(false);
    if (r.error) return setErr(r.error);
    setF({ old: '', next: '', again: '' }); toast('Password berhasil diganti'); emit('bsc-password');
  };
  const logout = async () => { await api('/api/auth', null, 'DELETE'); emit('bsc-auth', { state: 'guest' }); };

  return (
    <>
      <PageTitle title="Pengaturan" />
      <div className="pg">
        {me && (
          <div className="card who">
            <Avatar name={me.username} />
            <div>
              <b>{me.username}</b> {me.is_testing && <span className="tag ok">Akun Testing</span>}
              <div className="mut small">Username berganti otomatis {shortDate(me.next_rotation)} WIB</div>
            </div>
          </div>
        )}

        <div className="card">
          <h3>Tampilan Tema</h3>
          <div className="row" style={{ marginBottom: 0 }}>
            {THEMES.map(([val, label]) => (
              <button key={val} type="button" className={'chip' + (theme === val ? ' on' : '')} onClick={() => changeTheme(val)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <form className="card form" onSubmit={save}>
          <h3>Ganti password</h3>
          <label>Password lama<input className="in" type="password" autoComplete="current-password" value={f.old} onChange={set('old')} required /></label>
          <label>Password baru<input className="in" type="password" autoComplete="new-password" minLength={6} maxLength={100} value={f.next} onChange={set('next')} required /></label>
          <label>Ulangi password baru<input className="in" type="password" autoComplete="new-password" value={f.again} onChange={set('again')} required /></label>
          <p className="mut small">Minimal 6 karakter dan tidak boleh sama dengan NIS. Jika belum pernah diganti, password lama adalah NIS-mu.</p>
          {err && <p className="err">{err}</p>}
          <button className="pill" disabled={busy}>Simpan password</button>
        </form>
        <button className="bt d wide" onClick={logout}><Icon n="logout" s={16} /> Keluar dari akun</button>
      </div>
    </>
  );
}
