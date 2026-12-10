// pwa.js - সাইটকে ফোনে অ্যাপের মতো ইনস্টল করার ব্যবস্থা (PWA), APK ডাউনলোড, নতুন গেম/অফার যুক্ত করার হুক
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ---------- আইকন (কোনো ছবির ফাইল লাগে না, সার্ভার নিজে PNG বানায়) ----------
const T = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = T[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(w) {
  const row = w * 4 + 1, raw = Buffer.alloc(row * w);
  for (let y = 0; y < w; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * row + 1 + x * 4, t = (x + y) / (2 * w);
      let r = 106 + (255 - 106) * t, g = 44 + (61 - 44) * t, b = 201 + (154 - 201) * t;
      const d = Math.abs(x - w / 2) / (w / 2) + Math.abs(y - w / 2) / (w / 2);
      if (d < 0.62) { const s = d / 0.62; r = 255; g = 226 - 60 * s; b = 138 - 100 * s; }
      if (d < 0.34) { r = 255; g = 255; b = 255 - 60 * d; }
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(w, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const MANIFEST = {
  name: 'EarnHub', short_name: 'EarnHub', start_url: '/?source=pwa', scope: '/', display: 'standalone', orientation: 'portrait',
  background_color: '#0a0b1e', theme_color: '#0a0b1e', lang: 'bn',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ],
  shortcuts: [{ name: 'গেম টুর্নামেন্ট', url: '/games.html' }]
};

function swFn() {
  self.addEventListener('install', function () { self.skipWaiting(); });
  self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
  self.addEventListener('fetch', function (e) {
    if (e.request.mode !== 'navigate') return;
    e.respondWith(fetch(e.request).catch(function () {
      return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;background:#0a0b1e;color:#eef0ff;display:grid;place-items:center;height:100vh;text-align:center"><div><h2>ইন্টারনেট নেই</h2><p>সংযোগ ফিরলে আবার চেষ্টা করুন।</p></div>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }));
  });
}

function clientFn() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  if (standalone) return;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  // ল্যান্ডিং পেজে APK ডাউনলোডের বাটন (APK ফাইল বসানো থাকলে)
  function apkBtn() {
    var h = document.querySelector('.hero');
    if (ios || !h || h.querySelector('#eh-apk')) return;
    fetch('/app.apk', { method: 'HEAD' }).then(function (r) {
      if (!r.ok || h.querySelector('#eh-apk')) return;
      var w = document.createElement('div');
      w.id = 'eh-apk';
      w.style.cssText = 'margin-top:20px';
      w.innerHTML = '<a href="/app.apk" download="EarnHub.apk" style="display:inline-block;text-decoration:none;font-weight:700;font-size:17px;font-family:inherit;color:#06112a;background:linear-gradient(180deg,#6ff3f5,#2de2e6);padding:14px 30px;border-radius:14px;box-shadow:0 6px 0 #138a90,0 12px 24px #2de2e644">📲 অ্যাপ ডাউনলোড করুন (APK)</a><div style="color:#9aa0cf;font-size:13px;margin-top:10px">ডাউনলোড শেষে ফাইলটা খুলে "ইনস্টল" চাপুন। "অজানা উৎস" অনুমতি চাইলে অনুমতি দিন।</div>';
      h.appendChild(w);
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apkBtn); else apkBtn();

  var dp = null, btn = null;
  function show() {
    if (btn || !document.body) return;
    try { if (localStorage.getItem('eh_pwa_no')) return; } catch (e) {}
    btn = document.createElement('div');
    btn.style.cssText = 'position:fixed;left:12px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:40;display:flex;gap:6px;align-items:center;background:linear-gradient(180deg,#6ff3f5,#2de2e6);color:#06112a;font:700 14px "Hind Siliguri",sans-serif;padding:10px 14px;border-radius:99px;box-shadow:0 4px 0 #138a90,0 8px 18px #0008;cursor:pointer';
    btn.innerHTML = '<span>📲 অ্যাপ ইনস্টল করুন</span><b id="eh-x" style="margin-left:6px;opacity:.7">×</b>';
    btn.onclick = function (e) {
      if (e.target.id === 'eh-x') { try { localStorage.setItem('eh_pwa_no', '1'); } catch (x) {} btn.remove(); btn = null; return; }
      if (dp) { dp.prompt(); dp.userChoice.then(function () { dp = null; if (btn) { btn.remove(); btn = null; } }); }
      else alert(ios ? 'Safari-তে নিচের শেয়ার বাটন চেপে "Add to Home Screen" বেছে নিন।' : 'ব্রাউজারের মেনু (⋮) খুলে "Install app" বা "হোম স্ক্রিনে যোগ করুন" চাপুন।');
    };
    document.body.appendChild(btn);
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); dp = e; show(); });
  window.addEventListener('appinstalled', function () { if (btn) { btn.remove(); btn = null; } });
  if (ios) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show(); }
}

// games.html-এ নতুন গেম জোড়ার হুক (সার্ভার পাতা পাঠানোর সময় বসায়, ফাইল বদলাতে হয় না)
const GK = "window.GK={shell:shell,finish:finish,burst:burst,confetti:confetti,countdown:countdown,TO:TO,$:$,esc:esc,fm:fm,toast:toast,setTick:function(v){tick=v},setLoop:function(v){loopId=v}};\nnav('lobby',null,true);\n})();";
const PATCHES = [
  ['</head>', '<script src="/games-more.js"></script>\n</head>'],
  ['function esc(s){return String(s==null', "Object.keys(window.GMETA||{}).forEach(function(k){var m=window.GMETA[k];NM[k]=m.name;EM[k]=m.icon;DESC[k]=m.desc;COL[k]=m.col});\nfunction esc(s){return String(s==null"],
  ["INFO=await api('/api/game/info');return true;", "INFO=await api('/api/game/info');try{var i2=await api('/api/game2/info');INFO.games=INFO.games.concat(i2.games)}catch(e){}return true;"],
  ["var b=await api('/api/game/board?game='+g);", "var b=await api((window.GMETA&&window.GMETA[g]?'/api/game2/board?game=':'/api/game/board?game=')+g);"],
  ["var S=await api('/api/game/start',{game:g});", "var S=await api((window.GMETA&&window.GMETA[g]?'/api/game2/start':'/api/game/start'),{game:g});"],
  ["({memory:gMemory,quiz:gQuiz,coin:gCoin,tap:gTap})[g](S);", "(({memory:gMemory,quiz:gQuiz,coin:gCoin,tap:gTap})[g]||(window.GMORE||{})[g])(S,window.GK);"],
  ["var r=await api('/api/game/finish',body);", "var r=await api((window.GMETA&&window.GMETA[S.game]?'/api/game2/finish':'/api/game/finish'),body);"],
  ["var res=await Promise.all([api('/api/game/ranking?scope='+scope+'&game='+game),", "var ep=(window.GMETA&&window.GMETA[game])?'/api/game2/ranking':'/api/game/ranking';var res=await Promise.all([api(ep+'?scope='+scope+'&game='+game),"],
  ["এই সপ্তাহে খেলেছেন '+r.plays+' বার</div></div>'+", "এই সপ্তাহে খেলেছেন '+r.plays+' বার</div>'+(r.black?'<div class=\"tier\" style=\"margin-top:10px\">⚫ +'+r.black+' ব্ল্যাক ডায়মন্ড পেয়েছেন</div>':'')+'</div>'+"],
  ['<div class="grid g3"><div class="mini"><b style="color:#ff6b8a">♦ \'+fm(ME.red)+\'</b><span>রেড ডায়মন্ড</span></div>', '<div class="grid"><div class="mini"><b style="color:#fff">⚫ \'+fm(ME.black)+\'</b><span>ব্ল্যাক ডায়মন্ড</span></div><div class="mini"><b style="color:#ff6b8a">♦ \'+fm(ME.red)+\'</b><span>রেড ডায়মন্ড</span></div>'],
  ["nav('lobby',null,true);\n})();", GK]
];
function patchGames(html) {
  let n = 0;
  PATCHES.forEach(function (p) { if (html.indexOf(p[0]) >= 0) { html = html.replace(p[0], function () { return p[1]; }); n++; } });
  if (n < PATCHES.length) console.error('[PWA] games.html-এর ' + (PATCHES.length - n) + 'টা হুক বসেনি (ফাইল আগের মতো আছে কিনা দেখুন)');
  return html;
}

module.exports = function (app, d) {
  const pub = path.join(__dirname, 'public');
  const icons = {};
  [192, 512].forEach(function (s) {
    app.get('/icon-' + s + '.png', function (req, res) {
      icons[s] = icons[s] || png(s);
      res.set('Content-Type', 'image/png'); res.set('Cache-Control', 'public, max-age=86400'); res.send(icons[s]);
    });
  });
  app.get('/manifest.json', function (req, res) { res.set('Content-Type', 'application/manifest+json'); res.send(JSON.stringify(MANIFEST)); });
  app.get('/sw.js', function (req, res) {
    res.set('Content-Type', 'application/javascript'); res.set('Service-Worker-Allowed', '/'); res.set('Cache-Control', 'no-cache');
    res.send('(' + swFn.toString() + ')();');
  });
  app.get('/pwa-client.js', function (req, res) { res.set('Content-Type', 'application/javascript'); res.set('Cache-Control', 'no-cache'); res.send('(' + clientFn.toString() + ')();'); });

  // APK ডাউনলোড: public/earnhub.apk ফাইল বসালেই চালু হয়
  const apk = path.join(pub, 'earnhub.apk');
  app.get('/app.apk', function (req, res) {
    if (!fs.existsSync(apk)) return res.status(404).type('text/plain; charset=utf-8').send('অ্যাপ ফাইল এখনো বসানো হয়নি।');
    res.set('Cache-Control', 'no-cache');
    res.download(apk, 'EarnHub.apk');
  });
  // অ্যাপ পুরো পর্দায় (ব্রাউজারের ঠিকানা বার ছাড়া) খোলার যাচাই-ফাইল (PWABuilder-এর দেওয়া assetlinks.json)
  app.get('/.well-known/assetlinks.json', function (req, res, next) {
    const f = path.join(pub, 'assetlinks.json');
    if (!fs.existsSync(f)) return next();
    res.set('Content-Type', 'application/json');
    res.sendFile(f);
  });

  // কোম্পানির অফার (অফারওয়াল ও পোস্টব্যাক) ব্যবস্থা
  try { require('./offers-api')(app, d); } catch (e) { console.error('[অফার] চালু হয়নি: ' + e.message); }

  function serve(file, o) {
    return function (req, res, next) {
      fs.readFile(path.join(pub, file), 'utf8', function (err, html) {
        if (err) return next();
        if (o.games) html = patchGames(html);
        html = html.replace('</head>', function () { return '<link rel="manifest" href="/manifest.json"><meta name="theme-color" content="#0a0b1e"><link rel="apple-touch-icon" href="/icon-192.png">\n</head>'; });
        html = html.replace('</body>', function () { return (o.gate ? '<script src="/admin-gate.js"></script>' : '') + (o.offers ? '<script src="/offers-ui.js"></script>' : '') + '<script src="/pwa-client.js"></script></body>'; });
        res.type('html').send(html);
      });
    };
  }
  app.get(['/', '/index.html'], serve('index.html', {}));
  app.get('/games.html', serve('games.html', { games: true }));
  app.get(['/free', '/free.html'], serve('free.html', { gate: true, offers: true }));
  app.get(['/smm', '/smm.html'], serve('smm.html', { gate: true }));
  console.log('PWA প্রস্তুত (অ্যাপ ইনস্টল ও APK ডাউনলোড চালু)');
};
module.exports.helpers = { png, patchGames, PATCHES };
