import { json, fail, safe, withUser, isAdmin } from '@/lib/server';
export const dynamic = 'force-dynamic';

const cache = new Map();
const TTL = 6 * 3600 * 1000;
const FAIL_TTL = 60 * 1000;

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

const isYoutubeHost = (host) => {
  const h = host.toLowerCase().replace(/^www\./, '');
  return h === 'youtube.com' || h === 'm.youtube.com' || h === 'music.youtube.com' || h === 'youtu.be';
};

const getYoutubeVideoId = (parsed) => {
  const h = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const parts = parsed.pathname.split('/').filter(Boolean);
  let id = '';

  if (h === 'youtu.be') {
    id = parts[0] || '';
  } else if (h.endsWith('youtube.com')) {
    if (parts[0] === 'watch') id = parsed.searchParams.get('v') || '';
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1] || '';
  }

  return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
};

const fetchYoutubePreview = async (parsed) => {
  const videoId = getYoutubeVideoId(parsed);
  const targetUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : parsed.toString();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);

  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(targetUrl)}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      const title = decodeEntities(data.title || '');
      const author = decodeEntities(data.author_name || '');
      const image = data.thumbnail_url || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '');
      if (title || image) {
        return {
          url: parsed.toString(),
          domain: 'youtube.com',
          title: (title || 'Video YouTube').slice(0, 140),
          description: (author ? `Channel: ${author}` : 'YouTube').slice(0, 220),
          image: /^https?:\/\//i.test(image) ? image : '',
        };
      }
    }
  } catch {} finally {
    clearTimeout(timer);
  }

  if (videoId) {
    return {
      url: parsed.toString(),
      domain: 'youtube.com',
      title: 'Video YouTube',
      description: 'Tonton video di YouTube',
      image: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }
  return null;
};

const getAttr = (tag, attr) => {
  const m = tag.match(new RegExp(`(?:^|\\s)${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[1] ?? m[2] ?? '') : '';
};

const extractMeta = (html, baseUrl) => {
  const metas = [...html.matchAll(/<meta\s+[^>]*>/gi)].map((m) => m[0]);
  const get = (keys) => {
    for (const k of keys) {
      for (const tag of metas) {
        const key = (getAttr(tag, 'property') || getAttr(tag, 'name')).toLowerCase();
        if (key === k) {
          const val = getAttr(tag, 'content').trim();
          if (val) return decodeEntities(val);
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

const handlePreview = async (req) => {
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

  if (isYoutubeHost(parsed.hostname)) {
    const ytPreview = await fetchYoutubePreview(parsed);
    if (ytPreview) {
      if (cache.size > 300) cache.clear();
      cache.set(key, { data: ytPreview, exp: Date.now() + TTL });
      return json({ preview: ytPreview });
    }
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(key, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('text/html')) {
      cache.set(key, { data: null, exp: Date.now() + FAIL_TTL });
      return json({ preview: null });
    }
    const html = (await res.text()).slice(0, 500000);
    const preview = extractMeta(html, res.url || key);
    if (cache.size > 300) cache.clear();
    cache.set(key, { data: preview, exp: Date.now() + (preview ? TTL : FAIL_TTL) });
    return json({ preview });
  } catch {
    cache.set(key, { data: null, exp: Date.now() + FAIL_TTL });
    return json({ preview: null });
  } finally {
    clearTimeout(timer);
  }
};

export const GET = safe(async (req) => {
  if (isAdmin()) return handlePreview(req);
  return withUser((r) => handlePreview(r))(req);
});
