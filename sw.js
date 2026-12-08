/* YUDAI service worker: chơi offline.
   - CORE (html/js/css/icon): nạp mạng trước, rớt mạng thì dùng bản đã lưu. Đổi CORE_V khi muốn ép làm mới.
   - MEDIA (assets/): lưu một lần, dùng mãi (cache riêng nên cập nhật code không phải tải lại nhạc/ảnh).
   - Hỗ trợ Range để <audio> tua/phát được từ cache. */
const CORE_V = 'daikai-core-v10';
const MEDIA_V = 'daikai-media-v1';
const CORE = ['./', 'index.html', 'style.css', 'compat.js', 'assets.js', 'firebase-config.js', 'script.js', 'pwa.js', 'firebase.js',
  'manifest.json','apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'icons/favicon-32.png', 'icons/favicon-64.png'];
const MEDIA = ['assets/images/bg_tour_tile.png',
  'assets/sounds/sfx_reload.mp3', 'assets/sounds/sfx_shot.mp3', 'assets/sounds/sfx_shot_jin.mp3', 'assets/sounds/menu.mp3',
  'assets/sounds/stage.m4a', 'assets/sounds/stage2.mp3', 'assets/sounds/stage3.mp3', 'assets/sounds/tour.mp3',
  'assets/sounds/boss_stage2.mp3', 'assets/sounds/boss_stage3.mp3', 'assets/sounds/boss_phase2.mp3'];
const EXT = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com\/firebasejs)\//;
const abs = p => new URL(p, self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE_V);
    await Promise.all(CORE.map(p => c.add(new Request(abs(p), { cache: 'reload' })).catch(() => {})));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('daikai-core-') && k !== CORE_V) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function ranged(req, res) {
  const r = req.headers.get('range');
  if (!r || !res || res.status !== 200) return res;
  const m = /bytes=(\d*)-(\d*)/.exec(r);
  if (!m) return res;
  const buf = await res.arrayBuffer(), len = buf.byteLength;
  let s, en;
  if (m[1] === '') { s = Math.max(0, len - +m[2]); en = len - 1; }
  else { s = +m[1]; en = m[2] === '' ? len - 1 : Math.min(+m[2], len - 1); }
  if (s >= len || s > en) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + len } });
  return new Response(buf.slice(s, en + 1), { status: 206, statusText: 'Partial Content', headers: {
    'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
    'Content-Length': String(en - s + 1), 'Content-Range': 'bytes ' + s + '-' + en + '/' + len, 'Accept-Ranges': 'bytes' } });
}

async function media(req) {
  const c = await caches.open(MEDIA_V);
  const hit = await c.match(req.url);
  if (hit) return ranged(req, hit);
  try {
    const res = await fetch(req.headers.get('range') ? new Request(req.url) : req);
    if (res.ok && res.status === 200) { c.put(req.url, res.clone()).catch(() => {}); return ranged(req, res); }
    return res;
  } catch (_) { return new Response('offline', { status: 503 }); }
}

async function core(req) {
  const c = await caches.open(CORE_V);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch(req, { signal: ctl.signal });
    clearTimeout(t);
    if (res.ok) c.put(req, res.clone()).catch(() => {});
    return res;
  } catch (_) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') return (await c.match(abs('index.html'))) || (await c.match(abs('./'))) || new Response('offline', { status: 503 });
    return new Response('offline', { status: 503 });
  }
}

async function ext(req) {
  const c = await caches.open(CORE_V);
  const hit = await c.match(req);
  const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()).catch(() => {}); return res; }).catch(() => null);
  return hit || (await net) || new Response('', { status: 503 });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (EXT.test(req.url)) { e.respondWith(ext(req)); return; }
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.startsWith(new URL(self.registration.scope).pathname + 'assets/')) {
    e.respondWith(media(req)); return;
  }
  e.respondWith(core(req));
});

async function missing() {
  const c = await caches.open(MEDIA_V), out = [];
  for (const p of MEDIA) if (!(await c.match(abs(p)))) out.push(p);
  return out;
}
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.t === 'status') {
    e.waitUntil(missing().then(m => e.ports[0] && e.ports[0].postMessage({ total: MEDIA.length, done: MEDIA.length - m.length })));
  } else if (d.t === 'precache') {
    e.waitUntil((async () => {
      const c = await caches.open(MEDIA_V), todo = await missing(), say = async (x) => {
        for (const cl of await self.clients.matchAll()) cl.postMessage(Object.assign({ t: 'prog', total: MEDIA.length }, x));
      };
      let done = MEDIA.length - todo.length, fail = 0;
      await say({ done });
      for (const p of todo) {
        try { const r = await fetch(abs(p)); if (r.ok && r.status === 200) { await c.put(abs(p), r); done++; } else fail++; } catch (_) { fail++; }
        await say({ done });
      }
      await say({ done, fin: 1, fail });
    })());
  }
});
