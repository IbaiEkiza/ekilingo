// EKILINGO móvil: funciona sin conexión.
// HTML y datos: primero la red (máx. 3 s) y si no, la copia guardada. PDF, Word e iconos: copia guardada y se refresca por detrás.
const CACHE = "ekilingo-v22";
const CORE = ["./", "index.html", "data.json", "data_ja.json", "data_laura.json", "audios_ex/ejercicios.json", "sfx/ok.wav", "sfx/fallo.wav", "audio_ja/index.json", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png",
              "icon-512.png", "favicon.png"];
const BIG = ["apuntes.pdf", "apuntes.docx", "apuntes_ja.pdf", "apuntes_ja.docx", "apuntes_laura.pdf", "apuntes_laura.docx"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(CORE);
    try { await c.addAll(BIG); } catch (_) { /* se guardan luego */ }
  }));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)); }

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req, { cache: "no-store" }), timeout(3000)]);
    if (res && res.ok) { c.put(req, res.clone()); return res; }
    throw new Error("bad");
  } catch (_) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === "navigate") return (await c.match("index.html")) || Response.error();
    return Response.error();
  }
}

async function cacheFirst(req, ev) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req, { cache: "no-store" }).then((res) => { if (res.ok) c.put(req, res.clone()); return res; })
    .catch(() => null);
  if (hit) { ev.waitUntil(net); return hit; }
  return (await net) || Response.error();
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const p = url.pathname;
  if (req.mode === "navigate" || p.endsWith("/") || p.endsWith(".html") || p.endsWith(".json") || p.endsWith(".js")
      || p.endsWith(".webmanifest")) {
    e.respondWith(networkFirst(req));
  } else {
    e.respondWith(cacheFirst(req, e));
  }
});
