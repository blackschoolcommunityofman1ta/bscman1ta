'use client';

export const emit = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
export const toast = (message) => emit('bsc-toast', message);

export async function api(url, body, method) {
  try {
    const r = await fetch(url, body ? { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : method ? { method } : undefined);
    const d = await r.json();
    if (d.needVerify) emit('bsc-auth', { state: 'guest' });
    else if (d.banned) emit('bsc-auth', { state: 'banned', message: d.error });
    return d;
  } catch { return { error: 'Gagal terhubung ke server' }; }
}

export const ago = (d) => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'baru saja';
  if (s < 3600) return Math.floor(s / 60) + ' menit yang lalu';
  if (s < 86400) return Math.floor(s / 3600) + ' jam yang lalu';
  return Math.floor(s / 86400) + ' hari yang lalu';
};

const TZ = 'Asia/Jakarta';
export const fullDate = (d) =>
  new Date(d).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }) +
  ' · ' + new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: TZ }) + ' WIB';
export const shortDate = (d) => (d ? new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '-');
