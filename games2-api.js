// games2-api.js - নতুন গেম: বাবল শুটার, লুডো, ক্যারম, সাপ
// খেলার পয়েন্ট = ব্ল্যাক ডায়মন্ড (দৈনিক সীমা আছে), সাপ্তাহিক টুর্নামেন্টের পুরস্কার = রেড ডায়মন্ড। এন্ট্রি ফ্রি, কোনো বাজি নেই।
const crypto = require('crypto');

const NEW = {
  bubble: { name: 'বাবল শুটার', icon: '🫧' },
  ludo: { name: 'লুডো', icon: '🎲' },
  carrom: { name: 'ক্যারম বোর্ড', icon: '🎯' },
  snake: { name: 'সাপ', icon: '🐍' }
};
const DEF = {
  on: true, attempts: 5, minPlays: 3,
  prizes: [100, 60, 40, 20, 20, 10, 10, 10, 10, 10],
  games: {},
  blackCap: 10          // একজন ইউজার দিনে সর্বোচ্চ কত ব্ল্যাক ডায়মন্ড পাবে
};

function weekStart(ts) {
  const d = new Date((ts || Date.now()) + 6 * 36e5);
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5);
}
const weekKey = (ts) => weekStart(ts).toISOString().slice(0, 10);
const weekEndMs = (ts) => weekStart(ts).getTime() + 7 * 864e5 - 6 * 36e5;

// সার্ভার স্কোর হিসাব করে ও অসম্ভব বা সন্দেহজনক ফলাফল বাদ দেয়
function judge2(g, b, el) {
  const bad = { err: 'খেলার ফলাফল ঠিক নেই, স্কোর গ্রহণ হয়নি।' };
  const fast = { err: 'খেলার সময় সন্দেহজনক, স্কোর গ্রহণ হয়নি।' };
  const I = (v, min, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
  if (g === 'bubble') {
    const shots = I(b.shots, 0, 150), pop = I(b.popped, 0, 600);
    if (shots === null || pop === null || pop > 70 + shots * 3) return bad;
    if (el < Math.max(8, shots * 0.5) || el > 200) return fast;
    return { score: pop * 10 + (b.cleared === true ? 300 + Math.max(0, 400 - shots * 8) : 0) };
  }
  if (g === 'snake') {
    const ate = I(b.ate, 0, 80);
    if (ate === null) return bad;
    if (el < ate * 1.1 + 3 || el > 120) return fast;
    return { score: ate * 10 };
  }
  if (g === 'carrom') {
    const st = I(b.strikes, 0, 14), pw = I(b.pw, 0, 9), pb = I(b.pb, 0, 9), q = I(b.q, 0, 1), fl = I(b.fouls, 0, 14);
    if ([st, pw, pb, q, fl].indexOf(null) >= 0 || pw + pb + q > st * 5 || fl > st) return bad;
    if (el < st * 2.5 || el > 900) return fast;
    return { score: Math.max(0, pw * 10 + pb * 20 + q * 50 - fl * 10) };
  }
  if (g === 'ludo') {
    const home = I(b.home, 0, 4), turns = I(b.turns, 0, 400);
    if (home === null || turns === null || (b.won === true && home !== 4)) return bad;
    if (el < Math.max(20, turns * 1.2) || el > 1800) return fast;
    return { score: b.won === true ? 500 + Math.max(0, 300 - turns * 2) : home * 100 };
  }
  return bad;
}
function blackFor(g, s, b) {
  const t = (a) => a.filter((x) => s >= x).length;
  if (g === 'bubble') return t([300, 700, 1200]);
  if (g === 'carrom') return t([100, 200, 280]);
  if (g === 'snake') return t([50, 120, 200]);
  if (g === 'ludo') return b.won === true ? 3 : (Math.floor(Number(b.home)) >= 2 ? 1 : 0);
  return 0;
}

module.exports = function (app, d) {
  const { mongoose, User, Ledger, Config, getCfg, auth, onlySite, limit, needDb, ah, dayKey, mask } = d;
  const ObjectId = mongoose.Schema.Types.ObjectId;
  const Play = mongoose.model('GamePlay'), Day = mongoose.model('GameDay'), Score = mongoose.model('GameScore'), Settled = mongoose.model('GameSettled');
  const GameImage = mongoose.models.GameImage;
  const bS = new mongoose.Schema({ user: ObjectId, day: String, n: { type: Number, default: 0 } });
  bS.index({ user: 1, day: 1 }, { unique: true });
  const BlackDay = mongoose.models.GameBlack || mongoose.model('GameBlack', bS);

  let gc = null, gcAt = 0;
  async function gcfg() {
    if (gc && Date.now() - gcAt < 30000) return gc;
    const row = await Config.findOne({ key: 'games' });
    gc = Object.assign({}, DEF, row && row.data ? row.data : {});
    gcAt = Date.now();
    return gc;
  }
  const enabled = (g, c) => NEW[g] && c.on && c.games[g] !== false;
  const rankOf = async (g, wk, best) => (await Score.countDocuments({ game: g, week: wk, best: { $gt: best } })) + 1;

  async function grantBlack(uid, want, c, cfg, note) {
    if (want <= 0) return 0;
    const day = dayKey(), cap = Number(c.blackCap) || 0;
    const row = await BlackDay.findOne({ user: uid, day });
    const used = row ? row.n : 0;
    const give = Math.min(want, cap - used);
    if (give <= 0) return 0;
    try {
      if (row) { if (!(await BlackDay.findOneAndUpdate({ user: uid, day, n: used }, { $inc: { n: give } }))) return 0; }
      else await BlackDay.create({ user: uid, day, n: give });
    } catch (e) { return 0; }
    await User.updateOne({ _id: uid }, { $inc: { black: give, earn: give / (Number(cfg.ex.blackPer) || 1) } });
    await Ledger.create({ user: uid, delta: give, kind: 'gameplay', note, earn: true, cur: 'black' });
    return give;
  }

  app.get('/api/game2/info', needDb, auth, onlySite('free'), limit(60, 60000), ah(async (req, res) => {
    settle2().catch(() => {});
    const c = await gcfg(), day = dayKey(), wk = weekKey();
    const imgs = {};
    (await GameImage.find({}).select('game kind v')).forEach((x) => { (imgs[x.game] = imgs[x.game] || {})[x.kind] = x.v || 1; });
    const out = [];
    for (const g of Object.keys(NEW)) {
      if (!enabled(g, c)) continue;
      const dd = await Day.findOne({ user: req.user._id, game: g, day });
      const mine = await Score.findOne({ game: g, week: wk, user: req.user._id });
      out.push({ id: g, name: NEW[g].name, icon: NEW[g].icon, left: Math.max(0, c.attempts - (dd ? dd.n : 0)), best: mine ? mine.best : 0, plays: mine ? mine.plays : 0, rank: mine ? await rankOf(g, wk, mine.best) : null, img: imgs[g] || {} });
    }
    res.json({ ok: true, games: out });
  }));

  app.get('/api/game2/board', needDb, auth, onlySite('free'), limit(60, 60000), ah(async (req, res) => {
    const g = String(req.query.game || '');
    if (!NEW[g]) return res.status(400).json({ ok: false, msg: 'গেম পাওয়া যায়নি।' });
    const wk = weekKey();
    const top = await Score.find({ game: g, week: wk }).sort({ best: -1, at: 1 }).limit(10);
    const mine = await Score.findOne({ game: g, week: wk, user: req.user._id });
    res.json({
      ok: true,
      top: top.map((x) => ({ name: mask(x.username), best: x.best, plays: x.plays, me: String(x.user) === String(req.user._id) })),
      me: mine ? { best: mine.best, plays: mine.plays, rank: await rankOf(g, wk, mine.best) } : null
    });
  }));

  app.get('/api/game2/ranking', needDb, auth, onlySite('free'), limit(60, 60000), ah(async (req, res) => {
    const scope = req.query.scope === 'all' ? 'all' : 'week', g = String(req.query.game || '');
    if (!NEW[g]) return res.status(400).json({ ok: false, msg: 'গেম পাওয়া যায়নি।' });
    const m = { game: g };
    if (scope === 'week') m.week = weekKey();
    const grp = { $group: { _id: '$user', total: { $sum: '$best' }, plays: { $sum: '$plays' }, games: { $addToSet: '$game' } } };
    const rows = await Score.aggregate([{ $match: m }, grp, { $sort: { total: -1 } }, { $limit: 20 }]);
    const us = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select('username');
    const nm = {};
    us.forEach((u) => { nm[String(u._id)] = u.username; });
    const mine = await Score.aggregate([{ $match: Object.assign({ user: req.user._id }, m) }, grp]);
    let me = null;
    if (mine.length) {
      const above = await Score.aggregate([{ $match: m }, grp, { $match: { total: { $gt: mine[0].total } } }, { $count: 'n' }]);
      me = { total: mine[0].total, plays: mine[0].plays, rank: (above.length ? above[0].n : 0) + 1 };
    }
    res.json({ ok: true, scope, game: g, top: rows.map((r) => ({ name: nm[String(r._id)] ? mask(nm[String(r._id)]) : '—', total: r.total, plays: r.plays, games: 1, me: String(r._id) === String(req.user._id) })), me });
  }));

  app.post('/api/game2/start', needDb, auth, onlySite('free'), limit(30, 60000), ah(async (req, res) => {
    const g = String((req.body || {}).game || '');
    const c = await gcfg();
    if (!enabled(g, c)) return res.status(400).json({ ok: false, msg: 'এই গেম এখন বন্ধ আছে।' });
    let left;
    try {
      const r = await Day.findOneAndUpdate({ user: req.user._id, game: g, day: dayKey(), n: { $lt: c.attempts } }, { $inc: { n: 1 } }, { upsert: true, new: true });
      left = c.attempts - r.n;
    } catch (e) {
      if (e.code === 11000) return res.status(400).json({ ok: false, msg: 'আজকের খেলার সুযোগ শেষ, কাল আবার খেলুন।' });
      throw e;
    }
    const token = crypto.randomBytes(16).toString('hex');
    await Play.create({ user: req.user._id, game: g, week: weekKey(), token, startedAt: new Date(), key: {} });
    res.json({ ok: true, token, left, secs: g === 'bubble' ? 90 : g === 'snake' ? 60 : 0 });
  }));

  app.post('/api/game2/finish', needDb, auth, onlySite('free'), limit(30, 60000), ah(async (req, res) => {
    const b = req.body || {};
    const play = await Play.findOneAndUpdate({ token: String(b.token || ''), user: req.user._id, done: { $ne: true }, game: { $in: Object.keys(NEW) } }, { $set: { done: true } });
    if (!play) return res.status(400).json({ ok: false, msg: 'এই খেলা আগেই শেষ হয়েছে বা পাওয়া যায়নি।' });
    const v = judge2(play.game, b, (Date.now() - play.startedAt.getTime()) / 1000);
    if (v.err) return res.status(400).json({ ok: false, msg: v.err });
    const wk = weekKey();
    const sc = await Score.findOneAndUpdate(
      { game: play.game, week: wk, user: req.user._id },
      { $max: { best: v.score }, $inc: { plays: 1 }, $set: { username: req.user.username, at: new Date() } },
      { upsert: true, new: true }
    );
    const c = await gcfg(), cfg = await getCfg();
    const black = await grantBlack(req.user._id, blackFor(play.game, v.score, b), c, cfg, play.game + ' ' + v.score);
    res.json({ ok: true, game: play.game, score: v.score, best: sc.best, plays: sc.plays, rank: await rankOf(play.game, wk, sc.best), black });
  }));

  // সপ্তাহ শেষে সেরাদের রেড ডায়মন্ড পুরস্কার (প্রতি গেম ও সপ্তাহে একবারই)
  async function settle2() {
    if (mongoose.connection.readyState !== 1) return;
    const cur = weekKey();
    const weeks = (await Score.distinct('week')).filter((w) => w < cur);
    if (!weeks.length) return;
    const c = await gcfg(), cfg = await getCfg();
    for (const wk of weeks) {
      for (const g of Object.keys(NEW)) {
        if (await Settled.exists({ game: g, week: wk })) continue;
        const list = await Score.find({ game: g, week: wk, plays: { $gte: c.minPlays } }).sort({ best: -1, at: 1 }).limit(c.prizes.length);
        const session = await mongoose.startSession();
        try {
          await session.withTransaction(async () => {
            await Settled.create([{ game: g, week: wk, paid: list.map((s, i) => ({ user: s.user, rank: i + 1, prize: c.prizes[i] })) }], { session });
            for (let i = 0; i < list.length; i++) {
              const prize = Number(c.prizes[i]) || 0;
              if (prize <= 0 || !(list[i].best > 0)) continue;
              await User.updateOne({ _id: list[i].user }, { $inc: { red: prize, earn: prize / (Number(cfg.ex.redPer) || 1) } }, { session });
              await Ledger.create([{ user: list[i].user, delta: prize, kind: 'tournament', note: g + ' ' + wk + ' #' + (i + 1), earn: true, cur: 'red' }], { session });
            }
          });
        } catch (e) { if (e.code !== 11000) console.error('[টুর্নামেন্ট২] পুরস্কার দেওয়া যায়নি: ' + e.message); }
        finally { session.endSession(); }
      }
    }
  }
  setInterval(() => settle2().catch(() => {}), 10 * 60 * 1000);
  setTimeout(() => settle2().catch(() => {}), 25000);
  console.log('নতুন গেম API প্রস্তুত');
};
module.exports.helpers = { judge2, blackFor, NEW, weekKey };
