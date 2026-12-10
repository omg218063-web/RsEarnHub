// offers-api.js - কোম্পানির অফার/অ্যাড নেটওয়ার্ক সংযোগ (অফারওয়াল ও পোস্টব্যাক)
// নিয়ম: ইউজার অফার সম্পূর্ণ করলে নেটওয়ার্ক আমাদের পোস্টব্যাক লিংকে খবর পাঠায়, সিক্রেট মিললে ইউজার রেড ডায়মন্ড পায়।
const crypto = require('crypto');

const CATS = ['high', 'low', 'soft', 'app', 'insta', 'video', 'survey'];
const OK_STATUS = ['1', 'ok', 'approved', 'completed', 'complete', 'success', 'credit', 'credited', 'paid'];

function safeEq(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}
function cookieOf(req, name) {
  const parts = (req.headers.cookie || '').split(';').map((s) => s.trim());
  for (const p of parts) { const i = p.indexOf('='); if (i > 0 && p.slice(0, i) === name) return decodeURIComponent(p.slice(i + 1)); }
  return '';
}
// অ্যাডমিন লগইন যাচাই (সার্ভারের একই নিয়মে, শুধু পাসওয়ার্ড দিয়ে ঢুকলে চলে)
function isAdmin(req) {
  const secret = process.env.SESSION_SECRET || crypto.createHash('sha256').update('earnhub:' + (process.env.ADMIN_PASS || 'x')).digest('hex');
  const t = cookieOf(req, 'eh_admin');
  if (!t) return false;
  const i = t.indexOf('.');
  if (i < 0) return false;
  const exp = t.slice(0, i), sig = t.slice(i + 1);
  const good = crypto.createHmac('sha256', secret).update('admin:' + exp).digest('hex');
  return safeEq(sig, good) && Number(exp) > Date.now();
}
// নেটওয়ার্ক যা পাঠায় তা থেকে ইউজারের রিওয়ার্ড (রেড ডায়মন্ড) হিসাব
function calcReward(p, amt, cfg) {
  const per = Number(cfg.ex && cfg.ex.redPer) || 1;
  let r = p.unit === 'pts' ? amt * (Number(p.ptsMult) || 0) : amt * (Number(cfg.rate) || 125) * per * (Number(p.share) || 0) / 100;
  r = Math.round(r * 100) / 100;
  return Math.min(r, Number(p.maxReward) || 5000);
}
// AdGem-এর যাচাই-চিহ্ন (verifier): লিংকের শেষের &verifier=… বাদ দিয়ে বাকি পুরো লিংকের HMAC-SHA256, Postback Key দিয়ে
function verifyAdgem(originalUrl, host, key) {
  const u = String(originalUrl), i = u.lastIndexOf('&verifier=');
  if (i < 0) return false;
  const given = u.slice(i + 10).split('&')[0].toLowerCase(), base = u.slice(0, i);
  return ['https://', 'http://'].some((pre) => {
    const mac = crypto.createHmac('sha256', key).update(pre + host + base).digest('hex');
    return mac.length === given.length && safeEq(mac, given);
  });
}

// ফোনে (Free Income-এর টাস্ক পেজে) ক্যাটাগরি বার ও অফার তালিকা বসানোর স্ক্রিপ্ট
function uiFn() {
  var view = document.getElementById('view');
  if (!view) return;
  var CATS = { easy: ['⚡', 'সহজ টাস্ক'], high: ['💎', 'দামি টাস্ক'], low: ['🪙', 'কম দামি টাস্ক'], soft: ['💻', 'সফটওয়্যার'], app: ['📱', 'অ্যাপ ডাউনলোড'], insta: ['📸', 'ইনস্টাগ্রাম'], video: ['▶️', 'ভিডিও'], survey: ['📝', 'সার্ভে'] };
  var cat = 'easy', offers = null;
  var st = document.createElement('style');
  st.textContent = '.oc{display:flex;gap:8px;overflow-x:auto;margin:10px 0 12px;padding-bottom:2px;scrollbar-width:none}.oc::-webkit-scrollbar{display:none}.oc button{flex:none;border:1px solid var(--line);background:var(--card);color:var(--mut);font:600 14px "Hind Siliguri",sans-serif;padding:8px 14px;border-radius:99px;cursor:pointer;white-space:nowrap}.oc button.on{background:linear-gradient(135deg,#6a2cc9,#c2268a);color:#fff;border-color:transparent;box-shadow:0 4px 14px #c2268a66}.ocard{animation:in .4s ease both}';
  document.head.appendChild(st);
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(cb) {
    if (offers) return cb();
    fetch('/api/offers/list', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) { offers = d.items || []; cb(); }).catch(function () { offers = []; cb(); });
  }
  function paint() {
    var box = document.getElementById('ob');
    if (!box) return;
    var kids = [].slice.call(view.children).filter(function (e) { return e.id !== 'oui' && e.id !== 'ob'; });
    kids.forEach(function (e) { e.style.display = cat === 'easy' ? '' : 'none'; });
    box.style.display = cat === 'easy' ? 'none' : '';
    if (cat === 'easy') return;
    var list = offers.filter(function (o) { return o.cat === cat; });
    box.innerHTML = '<div class="mut" style="margin-bottom:10px">কাজ সম্পূর্ণ হলে সাধারণত কয়েক মিনিটে ♦ রেড ডায়মন্ড নিজে যোগ হয়। শর্ত ঠিকমতো পূরণ করুন।</div>' +
      (list.length ? list.map(function (o) { return '<div class="card tk ocard"><div class="ti">' + esc(o.icon) + '</div><div><b>' + esc(o.name) + '</b><div class="mut">' + esc(o.desc) + '</div></div><a class="btn sm" href="' + esc(o.url) + '" target="_blank" rel="noopener">শুরু</a></div>'; }).join('') : '<div class="card mut">এই ক্যাটাগরিতে এখন কোনো অফার নেই।</div>');
  }
  function enhance() {
    if (!view.querySelector('[data-tt]')) { cat = 'easy'; return; }
    if (view.querySelector('#oui')) return;
    load(function () {
      if (view.querySelector('#oui') || !view.querySelector('[data-tt]')) return;
      var present = { easy: 1 };
      offers.forEach(function (o) { present[o.cat] = 1; });
      var keys = Object.keys(CATS).filter(function (k) { return present[k]; });
      if (keys.length < 2) return;
      var nav = document.createElement('div');
      nav.id = 'oui'; nav.className = 'oc';
      nav.innerHTML = keys.map(function (k) { return '<button data-oc="' + k + '" class="' + (k === cat ? 'on' : '') + '">' + CATS[k][0] + ' ' + CATS[k][1] + '</button>'; }).join('');
      var box = document.createElement('div');
      box.id = 'ob';
      view.insertBefore(box, view.firstChild);
      view.insertBefore(nav, view.firstChild);
      nav.onclick = function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        cat = b.dataset.oc;
        [].forEach.call(nav.children, function (x) { x.classList.toggle('on', x === b); });
        paint();
      };
      paint();
    });
  }
  new MutationObserver(enhance).observe(view, { childList: true });
  enhance();
}

module.exports = function (app, d) {
  const { mongoose, User, Ledger, getCfg, auth, onlySite, limit, needDb, ah } = d;
  const ObjectId = mongoose.Schema.Types.ObjectId;
  const path = require('path');
  const adminApi = (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ ok: false, msg: 'অ্যাডমিন হিসেবে আবার লগইন করুন।' }));

  const Provider = mongoose.models.OfferProvider || mongoose.model('OfferProvider', new mongoose.Schema({
    slug: { type: String, unique: true }, name: String, cat: String, icon: String, desc: String,
    wallUrl: String, key: String, secret: String,
    unit: { type: String, default: 'usd' }, share: { type: Number, default: 50 }, ptsMult: { type: Number, default: 1 }, maxReward: { type: Number, default: 5000 },
    on: { type: Boolean, default: true },
    mode: { type: String, default: 'secret' }, txPerUser: { type: Boolean, default: false },
    uidParam: { type: String, default: 'uid' }, amountParam: { type: String, default: 'amount' }, txParam: { type: String, default: 'txid' }, statusParam: { type: String, default: 'status' }, secretParam: { type: String, default: 'secret' },
    createdAt: { type: Date, default: Date.now }
  }));
  const convS = new mongoose.Schema({ provider: String, txid: String, user: ObjectId, raw: Number, reward: Number, at: { type: Date, default: Date.now } });
  convS.index({ provider: 1, txid: 1 }, { unique: true });
  const Conv = mongoose.models.OfferConv || mongoose.model('OfferConv', convS);
  const Log = mongoose.models.OfferLog || mongoose.model('OfferLog', new mongoose.Schema({
    provider: String, ok: Boolean, reason: String, uid: String, txid: String, amount: String, at: { type: Date, default: Date.now, expires: 604800 }
  }));

  app.get('/offers-ui.js', (req, res) => { res.set('Content-Type', 'application/javascript'); res.set('Cache-Control', 'no-cache'); res.send('(' + uiFn.toString() + ')();'); });

  // ---------- ইউজার: অফারের তালিকা (সিক্রেট কখনো যায় না) ----------
  app.get('/api/offers/list', needDb, auth, onlySite('free'), limit(60, 60000), ah(async (req, res) => {
    const list = await Provider.find({ on: true }).sort({ createdAt: 1 });
    const uid = String(req.user._id);
    res.json({
      ok: true,
      items: list.map((p) => ({
        id: p.slug, name: p.name, cat: p.cat, icon: p.icon || '🎁', desc: p.desc || '',
        url: String(p.wallUrl || '').replace(/\{uid\}/g, encodeURIComponent(uid)).replace(/\{key\}/g, encodeURIComponent(p.key || ''))
      }))
    });
  }));

  // ---------- নেটওয়ার্কের পোস্টব্যাক (অফার সম্পূর্ণ হলে এখানে খবর আসে) ----------
  app.all('/api/offers/postback/:pid', needDb, limit(300, 60000), ah(async (req, res) => {
    const slug = String(req.params.pid || '').slice(0, 40);
    const q = Object.assign({}, req.query, req.body && typeof req.body === 'object' ? req.body : {});
    const p = await Provider.findOne({ slug });
    const g = (k, def) => String(q[(p && p[k]) || def] == null ? '' : q[(p && p[k]) || def]);
    const note = (ok, reason) => Log.create({ provider: slug, ok, reason, uid: g('uidParam', 'uid').slice(0, 40), txid: g('txParam', 'txid').slice(0, 80), amount: g('amountParam', 'amount').slice(0, 20) }).catch(() => {});
    if (!p || !p.on) { await note(false, 'কোম্পানি পাওয়া যায়নি বা বন্ধ আছে'); return res.status(404).send('NOT FOUND'); }
    if (!p.secret) { await note(false, 'সিক্রেট বসানো হয়নি'); return res.status(403).send('FORBIDDEN'); }
    if (p.mode === 'adgem') {
      if (!verifyAdgem(req.originalUrl, req.get('host'), p.secret)) { await note(false, 'AdGem verifier নেই বা মেলেনি (Postback Key ঠিক আছে কিনা দেখুন)'); return res.status(403).send('FORBIDDEN'); }
    } else if (!safeEq(g('secretParam', 'secret'), p.secret)) { await note(false, 'সিক্রেট মেলেনি'); return res.status(403).send('FORBIDDEN'); }
    const st = g('statusParam', 'status').toLowerCase();
    if (st && OK_STATUS.indexOf(st) < 0) { await note(false, 'অবস্থা "' + st + '", তাই ডায়মন্ড জমা হয়নি'); return res.send('OK'); }
    const uid = g('uidParam', 'uid'), rawTx = g('txParam', 'txid'), amt = Number(g('amountParam', 'amount'));
    const txid = p.txPerUser && rawTx ? uid + ':' + rawTx : rawTx;
    if (!uid || !txid || !Number.isFinite(amt) || amt <= 0) { await note(false, 'ইউজার আইডি, লেনদেন নম্বর বা পরিমাণ ঠিক নেই'); return res.status(400).send('BAD REQUEST'); }
    // আসল অফারওয়ালে ইউজারের আইডি আসে; পরীক্ষার জন্য ইউজারনেমও চলে
    const u = mongoose.isValidObjectId(uid) ? await User.findById(uid) : await User.findOne({ username: uid.toLowerCase() });
    if (!u || u.site !== 'free') { await note(false, 'ইউজার পাওয়া যায়নি'); return res.status(404).send('NO USER'); }
    const cfg = await getCfg();
    const reward = calcReward(p, amt, cfg);
    if (!(reward > 0)) { await note(false, 'রিওয়ার্ড ০ হয়েছে (শেয়ার % বা পয়েন্ট গুণক দেখুন)'); return res.send('OK'); }
    try { await Conv.create({ provider: slug, txid, user: u._id, raw: amt, reward }); }
    catch (e) { if (e.code === 11000) { await note(true, 'ডুপ্লিকেট, আগেই জমা হয়েছে'); return res.send('OK'); } throw e; }
    const per = Number(cfg.ex && cfg.ex.redPer) || 1;
    await User.updateOne({ _id: u._id }, { $inc: { red: reward, earn: reward / per } });
    await Ledger.create({ user: u._id, delta: reward, kind: 'offer', note: p.name + ' ' + txid, earn: true, cur: 'red' });
    if (u.referredBy) {
      const c = Math.round(reward * (Number(cfg.ref && cfg.ref.pct) || 0)) / 100;
      if (c > 0) {
        await User.updateOne({ _id: u.referredBy }, { $inc: { red: c, earn: c / per } });
        await Ledger.create({ user: u.referredBy, delta: c, kind: 'refcom', note: u.username, earn: true, cur: 'red' });
      }
    }
    await note(true, '♦ ' + reward + ' জমা হয়েছে');
    res.send('OK');
  }));

  // ---------- অ্যাডমিন: কোম্পানি যোগ, বদল, মুছা ----------
  app.get(['/admin-offers', '/admin-offers.html'], (req, res) => (isAdmin(req) ? res.sendFile(path.join(__dirname, 'public', 'admin-offers.html')) : res.redirect('/')));

  app.get('/api/admin/offers', needDb, adminApi, ah(async (req, res) => {
    const list = await Provider.find({}).sort({ createdAt: 1 });
    const cnt = await Conv.aggregate([{ $group: { _id: '$provider', n: { $sum: 1 }, t: { $sum: '$reward' } } }]);
    const cm = {};
    cnt.forEach((x) => { cm[x._id] = x; });
    const logs = await Log.find({}).sort({ at: -1 }).limit(30);
    res.json({
      ok: true,
      items: list.map((p) => ({
        slug: p.slug, name: p.name, cat: p.cat, icon: p.icon, desc: p.desc, wallUrl: p.wallUrl, key: p.key, hasSecret: !!p.secret,
        unit: p.unit, share: p.share, ptsMult: p.ptsMult, maxReward: p.maxReward, on: p.on, mode: p.mode || 'secret', txPerUser: !!p.txPerUser,
        uidParam: p.uidParam, amountParam: p.amountParam, txParam: p.txParam, statusParam: p.statusParam, secretParam: p.secretParam,
        conversions: cm[p.slug] ? cm[p.slug].n : 0, paid: cm[p.slug] ? cm[p.slug].t : 0
      })),
      logs: logs.map((l) => ({ provider: l.provider, ok: l.ok, reason: l.reason, uid: l.uid, txid: l.txid, amount: l.amount, at: l.at }))
    });
  }));

  app.post('/api/admin/offers', needDb, adminApi, ah(async (req, res) => {
    const b = req.body || {};
    const S = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
    const N = (v, min, max, name) => { const n = Number(v); if (v === '' || !Number.isFinite(n) || n < min || n > max) throw Object.assign(new Error(name + ' ঠিক নেই।'), { bad: true }); return n; };
    const P = (v, def) => { const s = S(v, 20) || def; if (!/^[A-Za-z0-9_]{1,20}$/.test(s)) throw Object.assign(new Error('প্যারামিটারের নামে শুধু ইংরেজি অক্ষর, সংখ্যা ও _ চলবে।'), { bad: true }); return s; };
    try {
      const name = S(b.name, 40);
      if (!name) throw Object.assign(new Error('কোম্পানির নাম লিখুন।'), { bad: true });
      if (CATS.indexOf(b.cat) < 0) throw Object.assign(new Error('ক্যাটাগরি বেছে নিন।'), { bad: true });
      const wallUrl = S(b.wallUrl, 800);
      if (!/^https:\/\/\S+$/.test(wallUrl)) throw Object.assign(new Error('অফারওয়াল লিংক https:// দিয়ে শুরু হতে হবে।'), { bad: true });
      const doc = {
        name, cat: b.cat, icon: S(b.icon, 4) || '🎁', desc: S(b.desc, 100), wallUrl, key: S(b.key, 200),
        unit: b.unit === 'pts' ? 'pts' : 'usd', share: N(b.share, 0, 100, 'শেয়ার %'), ptsMult: N(b.ptsMult, 0, 1e6, 'পয়েন্ট গুণক'), maxReward: N(b.maxReward, 1, 1e6, 'সর্বোচ্চ রিওয়ার্ড'),
        on: b.on !== false, mode: b.mode === 'adgem' ? 'adgem' : 'secret', txPerUser: b.txPerUser === true,
        uidParam: P(b.uidParam, 'uid'), amountParam: P(b.amountParam, 'amount'), txParam: P(b.txParam, 'txid'), statusParam: P(b.statusParam, 'status'), secretParam: P(b.secretParam, 'secret')
      };
      const sec = S(b.secret, 200);
      if (sec) { if (sec.length < 8) throw Object.assign(new Error('সিক্রেট কমপক্ষে ৮ অক্ষরের হতে হবে।'), { bad: true }); doc.secret = sec; }
      let slug = S(b.slug, 30).toLowerCase();
      if (slug && !/^[a-z0-9-]{3,30}$/.test(slug)) throw Object.assign(new Error('লিংকের নাম ৩–৩০ অক্ষর, শুধু ছোট ইংরেজি অক্ষর, সংখ্যা ও - চলবে।'), { bad: true });
      if (!slug) slug = 'p' + crypto.randomBytes(3).toString('hex');
      await Provider.updateOne({ slug }, { $set: doc, $setOnInsert: { slug, createdAt: new Date() } }, { upsert: true });
      res.json({ ok: true, slug });
    } catch (e) {
      if (e.bad) return res.status(400).json({ ok: false, msg: e.message });
      throw e;
    }
  }));

  app.post('/api/admin/offers/delete', needDb, adminApi, ah(async (req, res) => {
    await Provider.deleteOne({ slug: String((req.body || {}).slug || '') });
    res.json({ ok: true });
  }));

  console.log('অফার API প্রস্তুত');
};
module.exports.helpers = { calcReward, isAdmin, safeEq, verifyAdgem, OK_STATUS, CATS };
