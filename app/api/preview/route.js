import { json, fail, withUser } from '@/lib/server';
export const dynamic = 'force-dynamic';

const cache = new Map();
const TTL = 6 * 3600 * 1000;

const isPrivateHost = (host) => {
  const h = host.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h === '0.0.0.0' || h === '::1') return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
};

const decodeEntities = (s) =>
  String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

const extractMeta = (html, baseUrl) => {
  const metas = [...html.matchAll(/<meta\s+[^>]*>/gi)].map((m) => m[0]);
  const get = (keys) => {
    for (const k of keys) {
      for (const tag of metas) {
        const keyMatch = tag.match(/(?:property|name)=["']([^"']+)["']/i);
        if (keyMatch && keyMatch[1].toLowerCase() === k) {
          const valMatch = tag.match(/content=["']([^"']*)["']/i);
          if (valMatch && valMatch[1].trim()) return decodeEntities(valMatch[1]);
        }
      }
    }
    return '';
  };

  let title = get(['og:title', 'twitter:title']);
  if (!title) {
    const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (t) title = decodeEntities(t[1]);
  }
  const description = get(['og:description', 'twitter:description', 'description']);
  let image = get(['og:image', 'twitter:image', 'twitter:image:src']);
  if (image) {
    try { image = new URL(image, baseUrl).toString(); } catch { image = ''; }
  }
  if (!title && !description && !image) return null;
  return {
    url: baseUrl,
    domain: new URL(baseUrl).hostname.replace(/^www\./, ''),
    title: title.slice(0, 140),
    description: description.slice(0, 220),
    image: /^https?:\/\//i.test(image) ? image : '',
  };
};

export const GET = withUser(async (req) => {
  const raw = (new URL(req.url).searchParams.get('url') || '').trim();
  if (!raw || raw.length > 500) return fail('URL tidak valid');
  const normalized = /^www\./i.test(raw) ? 'https://' + raw : raw;

  let parsed;
  try { parsed = new URL(normalized); } catch { return fail('URL tidak valid'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateHost(parsed.hostname)) {
    return json({ preview: null });
  }

  const key = parsed.toString();
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return json({ preview: hit.data });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(key, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BSCMAN1TABot/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('text/html')) {
      cache.set(key, { data: null, exp: Date.now() + TTL });
      return json({ preview: null });
    }
    const html = (await res.text()).slice(0, 180000);
    const preview = extractMeta(html, res.url || key);
    if (cache.size > 300) cache.clear();
    cache.set(key, { data: preview, exp: Date.now() + TTL });
    return json({ preview });
  } catch {
    cache.set(key, { data: null, exp: Date.now() + 600000 });
    return json({ preview: null });
  } finally {
    clearTimeout(timer);
  }
});
