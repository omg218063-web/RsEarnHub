(function () {
  window.GMETA = {
    bubble: { name: '🫧 বাবল শুটার', icon: '🫧', desc: 'রঙিন বাবল ছুড়ে একই রঙের ৩টা মিলিয়ে ফাটান। ৯০ সেকেন্ড, বোর্ড পরিষ্কার করলে বোনাস।', col: ['#0f8a5a', '#164a6a'] },
    ludo: { name: '🎲 লুডো', icon: '🎲', desc: 'কম্পিউটারের বিরুদ্ধে লুডো। আগে ৪টা গুটি ঘরে তুললে জয়।', col: ['#c2410c', '#a31d5c'] },
    carrom: { name: '🎯 ক্যারম বোর্ড', icon: '🎯', desc: 'স্ট্রাইকার টেনে ছেড়ে গুটি পকেটে ফেলুন। ১২ স্ট্রাইকে সর্বোচ্চ পয়েন্ট।', col: ['#8a5a34', '#3a210f'] },
    snake: { name: '🐍 সাপ', icon: '🐍', desc: '৬০ সেকেন্ডে খাবার খেয়ে সাপ বড় করুন, নিজের গায়ে লাগলে শেষ।', col: ['#1ec878', '#0f5a3a'] }
  };
  window.GMORE = { bubble: bubble, ludo: ludo, carrom: carrom, snake: snake };

  function once(f) { var d = false; return function () { if (d) return; d = true; f.apply(null, arguments); }; }

  /* ================= 🫧 বাবল শুটার ================= */
  function bubble(S, K) {
    K.shell('bubble');
    var $ = K.$;
    $('#gb').innerHTML = '<div class="cvw" id="cw"><canvas id="cv" width="300" height="420"></canvas></div><div class="hud" id="cs" style="justify-content:center;margin-top:10px"></div>';
    var cv = $('#cv'), x = cv.getContext('2d'), W = 300, H = 420, R = 15, RH = 26, COLS = 10, MAXR = 12, par = 0;
    var CL = ['#ff5a7a', '#ffc93c', '#4be38a', '#2de2e6', '#a678ff'];
    var g = [], ps = [], fall = [], over = false, cleared = false, shots = 0, popped = 0, miss = 0, fly = null, started = false, ang = -Math.PI / 2, stars = [];
    var done = once(function () { K.TO(setTimeout(function () { K.finish(S, { shots: shots, popped: popped, cleared: cleared }); }, 700)); });
    function rc() { return Math.floor(Math.random() * CL.length); }
    var cur = rc(), nxt = rc();
    function odd(r) { return (r + par) % 2; }
    function cols(r) { return odd(r) ? COLS - 1 : COLS; }
    function px(r, c) { return R + c * 2 * R + (odd(r) ? R : 0); }
    function py(r) { return R + r * RH; }
    var r0, c0, s0;
    for (r0 = 0; r0 < 5; r0++) { g[r0] = []; for (c0 = 0; c0 < cols(r0); c0++) g[r0][c0] = rc(); }
    for (s0 = 0; s0 < 30; s0++) stars.push({ x: Math.random() * W, y: Math.random() * H, p: Math.random() * 6 });
    function get(r, c) { return g[r] && g[r][c] !== undefined ? g[r][c] : -1; }
    function nb(r, c) {
      var o = odd(r) ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]] : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
      return o.map(function (d) { return [r + d[0], c + d[1]]; }).filter(function (p) { return p[0] >= 0 && p[0] < MAXR && p[1] >= 0 && p[1] < cols(p[0]); });
    }
    function cluster(r, c, col) {
      var seen = {}, st = [[r, c]], out = [];
      seen[r + ',' + c] = 1;
      while (st.length) {
        var p = st.pop(); out.push(p);
        nb(p[0], p[1]).forEach(function (q) { var k = q[0] + ',' + q[1]; if (!seen[k] && get(q[0], q[1]) === col) { seen[k] = 1; st.push(q); } });
      }
      return out;
    }
    function anchored() {
      var seen = {}, st = [], c;
      for (c = 0; c < cols(0); c++) if (get(0, c) >= 0) { seen['0,' + c] = 1; st.push([0, c]); }
      while (st.length) {
        var p = st.pop();
        nb(p[0], p[1]).forEach(function (q) { var k = q[0] + ',' + q[1]; if (!seen[k] && get(q[0], q[1]) >= 0) { seen[k] = 1; st.push(q); } });
      }
      return seen;
    }
    function popCells(list, rain) {
      list.forEach(function (p) {
        var col = g[p[0]][p[1]]; g[p[0]][p[1]] = -1; popped++;
        for (var i = 0; i < 6; i++) ps.push({ x: px(p[0], p[1]), y: py(p[0]), vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, l: 1, c: CL[col] });
        if (rain) fall.push({ x: px(p[0], p[1]), y: py(p[0]), v: 0, c: col });
      });
    }
    function empty() { return !g.some(function (row) { return row.some(function (v) { return v >= 0; }); }); }
    function lowOver() { for (var r = MAXR - 1; r < g.length; r++) if (g[r].some(function (v) { return v >= 0; })) return true; return false; }
    function addRow() {
      par = (par + 1) % 2;
      var row = [], c;
      for (c = 0; c < cols(0); c++) row.push(rc());
      g.unshift(row);
      if (lowOver()) over = true;
    }
    function place(bx, by, col) {
      var r = Math.max(0, Math.round((by - R) / RH)), c;
      if (r >= MAXR) { over = true; return; }
      c = Math.max(0, Math.min(cols(r) - 1, Math.round((bx - R - (odd(r) ? R : 0)) / (2 * R))));
      if (get(r, c) >= 0) {
        var best = null, bd = 1e9;
        nb(r, c).forEach(function (q) { if (get(q[0], q[1]) >= 0) return; var d = Math.hypot(px(q[0], q[1]) - bx, py(q[0]) - by); if (d < bd) { bd = d; best = q; } });
        if (!best) { over = true; return; }
        r = best[0]; c = best[1];
      }
      while (g.length <= r) g.push([]);
      g[r][c] = col;
      var cl = cluster(r, c, col);
      if (cl.length >= 3) {
        popCells(cl, false);
        var an = anchored(), fl = [], rr, cc;
        for (rr = 0; rr < g.length; rr++) for (cc = 0; cc < cols(rr); cc++) if (get(rr, cc) >= 0 && !an[rr + ',' + cc]) fl.push([rr, cc]);
        popCells(fl, true);
        miss = 0;
      } else { miss++; }
      if (miss >= 5) { miss = 0; addRow(); }
      if (lowOver()) over = true;
      if (empty()) { cleared = true; over = true; }
    }
    function shoot() {
      if (fly || over || !started) return;
      fly = { x: W / 2, y: H - 34, vx: Math.cos(ang) * 0.55, vy: Math.sin(ang) * 0.55, c: cur };
      cur = nxt; nxt = rc(); shots++;
    }
    function aim(e) {
      var r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * W, my = (e.clientY - r.top) / r.height * H;
      ang = Math.max(-Math.PI + .15, Math.min(-.15, Math.atan2(my - (H - 34), mx - W / 2)));
    }
    cv.addEventListener('pointermove', aim);
    cv.addEventListener('pointerdown', aim);
    cv.addEventListener('pointerup', function (e) { aim(e); shoot(); });
    function dot(bx, by, col, rad) {
      var gr = x.createRadialGradient(bx - rad * .35, by - rad * .35, rad * .1, bx, by, rad);
      gr.addColorStop(0, '#fff'); gr.addColorStop(.3, col); gr.addColorStop(1, 'rgba(0,0,0,.45)');
      x.fillStyle = gr; x.beginPath(); x.arc(bx, by, rad - 1, 0, 6.283); x.fill();
    }
    function update(dt) {
      if (!fly) return;
      var steps = Math.max(1, Math.ceil(Math.hypot(fly.vx, fly.vy) * dt / 6)), s;
      for (s = 0; s < steps && fly; s++) {
        fly.x += fly.vx * dt / steps; fly.y += fly.vy * dt / steps;
        if (fly.x < R) { fly.x = R; fly.vx = -fly.vx; } else if (fly.x > W - R) { fly.x = W - R; fly.vx = -fly.vx; }
        var hit = fly.y <= R, r, c;
        for (r = 0; r < g.length && !hit; r++) for (c = 0; c < cols(r); c++) if (get(r, c) >= 0 && Math.hypot(px(r, c) - fly.x, py(r) - fly.y) < 2 * R - 4) { hit = true; break; }
        if (hit) { var f = fly; fly = null; place(f.x, f.y, f.c); }
      }
    }
    K.countdown(function () {
      var last = performance.now(), t0 = Date.now(), dur = S.secs * 1000;
      started = true;
      function loop(now) {
        var dt = Math.min(40, now - last); last = now;
        var el = Date.now() - t0;
        if (!over && el >= dur) over = true;
        if (over) done();
        else update(dt);
        var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1c0b40'); gr.addColorStop(1, '#0b2a4a');
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
        stars.forEach(function (s) { x.globalAlpha = .3 + .4 * Math.sin(now / 500 + s.p); x.fillStyle = '#fff'; x.fillRect(s.x, s.y, 2, 2); });
        x.globalAlpha = 1;
        var r, c;
        for (r = 0; r < g.length; r++) for (c = 0; c < cols(r); c++) if (get(r, c) >= 0) dot(px(r, c), py(r), CL[g[r][c]], R);
        x.strokeStyle = 'rgba(255,90,122,.5)'; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(0, H - 62); x.lineTo(W, H - 62); x.stroke(); x.setLineDash([]);
        if (!fly && !over) {
          x.fillStyle = 'rgba(255,255,255,.55)';
          for (var d = 1; d <= 7; d++) { x.beginPath(); x.arc(W / 2 + Math.cos(ang) * d * 20, H - 34 + Math.sin(ang) * d * 20, 2.2, 0, 6.283); x.fill(); }
        }
        dot(W / 2, H - 34, CL[cur], R);
        dot(W / 2 - 52, H - 22, CL[nxt], R * .6);
        x.fillStyle = '#fff'; x.font = '11px sans-serif'; x.textAlign = 'center'; x.fillText('পরের', W / 2 - 52, H - 4);
        if (fly) dot(fly.x, fly.y, CL[fly.c], R);
        for (var i = fall.length - 1; i >= 0; i--) { var f2 = fall[i]; f2.v += dt * .0012; f2.y += f2.v * dt; dot(f2.x, f2.y, CL[f2.c], R); if (f2.y > H + 20) fall.splice(i, 1); }
        for (var p = ps.length - 1; p >= 0; p--) { var a = ps[p]; a.x += a.vx * dt; a.y += a.vy * dt; a.l -= dt / 500; if (a.l <= 0) { ps.splice(p, 1); continue; } x.globalAlpha = a.l; x.fillStyle = a.c; x.beginPath(); x.arc(a.x, a.y, 3, 0, 6.283); x.fill(); }
        x.globalAlpha = 1;
        var cs = $('#cs'), gt = $('#gt');
        if (cs) cs.innerHTML = '<span>🫧 ' + popped + '</span><span style="margin-left:22px">⭐ ' + popped * 10 + '</span>';
        if (gt) gt.textContent = Math.max(0, Math.ceil((dur - el) / 1000)) + ' সেকেন্ড';
        K.setLoop(requestAnimationFrame(loop));
      }
      K.setLoop(requestAnimationFrame(loop));
    });
  }

  /* ================= 🐍 সাপ ================= */
  function snake(S, K) {
    K.shell('snake');
    var $ = K.$;
    $('#gb').innerHTML = '<div class="cvw"><canvas id="cv" width="300" height="300"></canvas></div><div class="hud" id="cs" style="justify-content:center;margin:10px 0"></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:240px;margin:0 auto"><span></span><button class="btn ghost" data-d="u">▲</button><span></span><button class="btn ghost" data-d="l">◀</button><button class="btn ghost" data-d="d">▼</button><button class="btn ghost" data-d="r">▶</button></div>';
    var cv = $('#cv'), x = cv.getContext('2d'), N = 15, C = 20;
    var sn = [{ x: 7, y: 7 }, { x: 6, y: 7 }, { x: 5, y: 7 }], dir = { x: 1, y: 0 }, nd = { x: 1, y: 0 }, food = null, ate = 0, over = false, delay = 150, dur = S.secs * 1000, t0 = 0, ps = [];
    var fin = once(function () { K.TO(setTimeout(function () { K.finish(S, { ate: ate }); }, 600)); });
    function newFood() { var ok = false; while (!ok) { food = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; ok = !sn.some(function (s) { return s.x === food.x && s.y === food.y; }); } }
    function setDir(d) {
      var m = { u: { x: 0, y: -1 }, d: { x: 0, y: 1 }, l: { x: -1, y: 0 }, r: { x: 1, y: 0 } }[d];
      if (m && !(m.x === -dir.x && m.y === -dir.y)) nd = m;
    }
    document.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { setDir(b.dataset.d); }; });
    var sx = 0, sy = 0;
    cv.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    cv.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      setDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'));
    }, { passive: true });
    function step() {
      if (over) return;
      dir = nd;
      var h = { x: (sn[0].x + dir.x + N) % N, y: (sn[0].y + dir.y + N) % N };
      if (sn.some(function (s) { return s.x === h.x && s.y === h.y; })) { over = true; fin(); return; }
      sn.unshift(h);
      if (h.x === food.x && h.y === food.y) {
        ate++; delay = Math.max(75, 150 - ate * 4);
        var r = cv.getBoundingClientRect();
        K.burst(r.left + (h.x + .5) * C * r.width / 300, r.top + (h.y + .5) * C * r.height / 300, ['✨', '🍎', '⭐'], 8);
        for (var i = 0; i < 8; i++) ps.push({ x: (h.x + .5) * C, y: (h.y + .5) * C, vx: (Math.random() - .5) * .2, vy: (Math.random() - .5) * .2, l: 1 });
        newFood();
      } else sn.pop();
      K.TO(setTimeout(step, delay));
    }
    newFood();
    K.countdown(function () {
      t0 = Date.now();
      K.TO(setTimeout(step, delay));
      var last = performance.now();
      function loop(now) {
        var dt = Math.min(50, now - last); last = now;
        var el = Date.now() - t0;
        if (!over && el >= dur) { over = true; fin(); }
        var gr = x.createLinearGradient(0, 0, 300, 300); gr.addColorStop(0, '#0b2a4a'); gr.addColorStop(1, '#1c0b40');
        x.fillStyle = gr; x.fillRect(0, 0, 300, 300);
        x.strokeStyle = 'rgba(255,255,255,.05)';
        for (var i = 0; i <= N; i++) { x.beginPath(); x.moveTo(i * C, 0); x.lineTo(i * C, 300); x.moveTo(0, i * C); x.lineTo(300, i * C); x.stroke(); }
        var pulse = 1 + .15 * Math.sin(now / 150);
        x.font = (16 * pulse) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.shadowColor = '#ff5a7a'; x.shadowBlur = 12; x.fillText('🍎', (food.x + .5) * C, (food.y + .5) * C); x.shadowBlur = 0;
        for (var k = sn.length - 1; k >= 0; k--) {
          var s = sn[k], t = k / sn.length;
          x.fillStyle = 'hsl(' + (150 - t * 70) + ',80%,' + (58 - t * 14) + '%)';
          x.beginPath(); x.arc((s.x + .5) * C, (s.y + .5) * C, C / 2 - 1 - (k ? 0 : -1), 0, 6.283); x.fill();
        }
        var hd = sn[0]; x.fillStyle = '#fff';
        x.beginPath(); x.arc((hd.x + .5) * C - 4 + dir.x * 2, (hd.y + .5) * C - 3 + dir.y * 2, 2.5, 0, 6.283); x.arc((hd.x + .5) * C + 4 + dir.x * 2, (hd.y + .5) * C - 3 + dir.y * 2, 2.5, 0, 6.283); x.fill();
        for (var p = ps.length - 1; p >= 0; p--) { var a = ps[p]; a.x += a.vx * dt; a.y += a.vy * dt; a.l -= dt / 500; if (a.l <= 0) { ps.splice(p, 1); continue; } x.globalAlpha = a.l; x.fillStyle = '#ffe28a'; x.beginPath(); x.arc(a.x, a.y, 3, 0, 6.283); x.fill(); }
        x.globalAlpha = 1;
        var cs = $('#cs'), gt = $('#gt');
        if (cs) cs.innerHTML = '<span>🍎 ' + ate + '</span><span style="margin-left:22px">⭐ ' + ate * 10 + '</span>';
        if (gt) gt.textContent = Math.max(0, Math.ceil((dur - el) / 1000)) + ' সেকেন্ড';
        K.setLoop(requestAnimationFrame(loop));
      }
      K.setLoop(requestAnimationFrame(loop));
    });
  }

  /* ================= 🎯 ক্যারম বোর্ড ================= */
  function carrom(S, K) {
    K.shell('carrom');
    var $ = K.$;
    $('#gb').innerHTML = '<div class="cvw" id="cw"><canvas id="cv" width="300" height="300"></canvas></div><div class="hud" id="cs" style="justify-content:center;margin-top:8px"></div><div class="mut" style="text-align:center">স্ট্রাইকার সরান ↔ তারপর বোর্ডে টেনে ছেড়ে দিন</div><input type="range" id="sx" min="70" max="230" value="150" style="width:100%;margin-top:6px">';
    var cv = $('#cv'), x = cv.getContext('2d'), W = 300, MAXS = 12;
    var cs = [], st = { x: 150, y: 262, vx: 0, vy: 0, r: 11, m: 1.6, sunk: false }, sc = 0, strikes = 0, pw = 0, pb = 0, q = 0, fouls = 0, drag = null, moving = false, ps = [], POCK = [[0, 0], [W, 0], [0, W], [W, W]];
    var fin = once(function () { K.TO(setTimeout(function () { K.finish(S, { strikes: strikes, pw: pw, pb: pb, q: q, fouls: fouls }); }, 800)); });
    function mk(px, py, t) { cs.push({ x: px, y: py, vx: 0, vy: 0, r: 8, m: 1, t: t, on: true }); }
    var i, a;
    mk(150, 150, 'q');
    for (i = 0; i < 6; i++) { a = i * Math.PI / 3; mk(150 + Math.cos(a) * 17, 150 + Math.sin(a) * 17, i % 2 ? 'b' : 'w'); }
    for (i = 0; i < 12; i++) { a = i * Math.PI / 6; mk(150 + Math.cos(a) * 34, 150 + Math.sin(a) * 34, i % 2 ? 'b' : 'w'); }
    function col(p, o) {
      var dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy), min = p.r + o.r;
      if (d >= min || d === 0) return;
      var nx = dx / d, ny = dy / d, ov = min - d, tm = p.m + o.m;
      p.x -= nx * ov * o.m / tm; p.y -= ny * ov * o.m / tm; o.x += nx * ov * p.m / tm; o.y += ny * ov * p.m / tm;
      var vn = (o.vx - p.vx) * nx + (o.vy - p.vy) * ny;
      if (vn >= 0) return;
      var j = -1.9 * vn / (1 / p.m + 1 / o.m);
      p.vx -= j * nx / p.m; p.vy -= j * ny / p.m; o.vx += j * nx / o.m; o.vy += j * ny / o.m;
    }
    function sparkle(px, py, c) { for (var k = 0; k < 10; k++) ps.push({ x: px, y: py, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, l: 1, c: c }); }
    function pocket(o) {
      for (var k = 0; k < 4; k++) {
        if (Math.hypot(o.x - POCK[k][0], o.y - POCK[k][1]) < 18) {
          sparkle(o.x, o.y, '#ffe28a');
          if (o === st) { st.sunk = true; st.vx = st.vy = 0; st.x = -60; st.y = -60; fouls++; sc = Math.max(0, sc - 10); }
          else { o.on = false; if (o.t === 'w') { pw++; sc += 10; } else if (o.t === 'b') { pb++; sc += 20; } else { q = 1; sc += 50; } o.x = -60; o.y = -60; o.vx = o.vy = 0; }
          return;
        }
      }
    }
    function phys(dt) {
      var all = [st].concat(cs.filter(function (c) { return c.on; })), f = Math.pow(0.9991, dt), n, m;
      all.forEach(function (o) {
        if (o.x < -30) return;
        o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= f; o.vy *= f;
        if (Math.hypot(o.vx, o.vy) < 0.004) { o.vx = 0; o.vy = 0; }
        if (o.x < o.r) { o.x = o.r; o.vx = Math.abs(o.vx) * .85; } if (o.x > W - o.r) { o.x = W - o.r; o.vx = -Math.abs(o.vx) * .85; }
        if (o.y < o.r) { o.y = o.r; o.vy = Math.abs(o.vy) * .85; } if (o.y > W - o.r) { o.y = W - o.r; o.vy = -Math.abs(o.vy) * .85; }
      });
      for (n = 0; n < all.length; n++) for (m = n + 1; m < all.length; m++) if (all[n].x > -30 && all[m].x > -30) col(all[n], all[m]);
      all.forEach(function (o) { if (o.x > -30) pocket(o); });
    }
    function anyMove() { return Math.hypot(st.vx, st.vy) > 0 || cs.some(function (c) { return c.on && Math.hypot(c.vx, c.vy) > 0; }); }
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * W }; }
    cv.addEventListener('pointerdown', function (e) { if (moving || strikes >= MAXS) return; drag = pos(e); });
    cv.addEventListener('pointermove', function (e) { if (drag) drag = pos(e); });
    cv.addEventListener('pointerup', function () {
      if (!drag) return;
      var vx = st.x - drag.x, vy = st.y - drag.y, mag = Math.hypot(vx, vy);
      drag = null;
      if (mag < 12) return;
      var p = Math.min(mag, 110) / 110 * 1.5;
      st.vx = vx / mag * p; st.vy = vy / mag * p;
      strikes++; moving = true;
    });
    K.countdown(function () {
      var last = performance.now();
      function loop(now) {
        var dt = Math.min(32, now - last); last = now;
        var sl = $('#sx');
        if (!moving && !st.sunk && sl) { st.x = Number(sl.value); st.y = 262; }
        if (moving) {
          for (var s = 0; s < 4; s++) phys(dt / 4);
          if (!anyMove()) {
            moving = false;
            if (st.sunk) { st.sunk = false; st.x = 150; st.y = 262; if (sl) sl.value = 150; }
            if (strikes >= MAXS || cs.every(function (c) { return !c.on; })) fin();
          }
        }
        var bg = x.createLinearGradient(0, 0, W, W); bg.addColorStop(0, '#e9b872'); bg.addColorStop(1, '#c98e4a');
        x.fillStyle = bg; x.fillRect(0, 0, W, W);
        x.strokeStyle = 'rgba(90,50,20,.55)'; x.lineWidth = 2; x.strokeRect(22, 22, W - 44, W - 44);
        x.beginPath(); x.arc(150, 150, 38, 0, 6.283); x.stroke();
        x.beginPath(); x.moveTo(60, 262); x.lineTo(240, 262); x.moveTo(60, 276); x.lineTo(240, 276); x.stroke();
        POCK.forEach(function (p) { var g2 = x.createRadialGradient(p[0], p[1], 2, p[0], p[1], 20); g2.addColorStop(0, '#000'); g2.addColorStop(1, '#2a1a0a'); x.fillStyle = g2; x.beginPath(); x.arc(p[0], p[1], 19, 0, 6.283); x.fill(); });
        cs.forEach(function (c) {
          if (!c.on) return;
          var gr = x.createRadialGradient(c.x - 2, c.y - 2, 1, c.x, c.y, c.r);
          if (c.t === 'w') { gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#d8cdb8'); }
          else if (c.t === 'b') { gr.addColorStop(0, '#666'); gr.addColorStop(1, '#111'); }
          else { gr.addColorStop(0, '#ffb3c8'); gr.addColorStop(1, '#d6205a'); }
          x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 4; x.fillStyle = gr; x.beginPath(); x.arc(c.x, c.y, c.r, 0, 6.283); x.fill(); x.shadowBlur = 0;
        });
        if (!st.sunk) {
          var sg = x.createRadialGradient(st.x - 3, st.y - 3, 1, st.x, st.y, st.r);
          sg.addColorStop(0, '#fff'); sg.addColorStop(1, '#4aa8ff');
          x.shadowColor = '#4aa8ff'; x.shadowBlur = moving ? 4 : 14; x.fillStyle = sg; x.beginPath(); x.arc(st.x, st.y, st.r, 0, 6.283); x.fill(); x.shadowBlur = 0;
        }
        if (drag && !moving) {
          var dx = st.x - drag.x, dy = st.y - drag.y, mg = Math.min(Math.hypot(dx, dy), 110);
          if (mg > 1) {
            var ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
            x.fillStyle = 'rgba(255,255,255,.9)';
            for (var k = 1; k <= 9; k++) { x.beginPath(); x.arc(st.x + ux * k * 14, st.y + uy * k * 14, 2.4, 0, 6.283); x.fill(); }
            x.fillStyle = 'rgba(255,61,154,.9)'; x.fillRect(10, 10, mg / 110 * 80, 8);
          }
        }
        for (var p = ps.length - 1; p >= 0; p--) { var pp = ps[p]; pp.x += pp.vx * dt; pp.y += pp.vy * dt; pp.l -= dt / 500; if (pp.l <= 0) { ps.splice(p, 1); continue; } x.globalAlpha = pp.l; x.fillStyle = pp.c; x.beginPath(); x.arc(pp.x, pp.y, 3, 0, 6.283); x.fill(); }
        x.globalAlpha = 1;
        var cse = $('#cs'), gt = $('#gt');
        if (cse) cse.innerHTML = '<span>🎯 ' + (MAXS - strikes) + ' স্ট্রাইক বাকি</span><span style="margin-left:18px">⭐ ' + sc + '</span>';
        if (gt) gt.textContent = 'পয়েন্ট ' + sc;
        K.setLoop(requestAnimationFrame(loop));
      }
      K.setLoop(requestAnimationFrame(loop));
    });
  }

  /* ================= 🎲 লুডো (কম্পিউটারের বিরুদ্ধে) ================= */
  function ludo(S, K) {
    K.shell('ludo');
    var $ = K.$;
    $('#gb').innerHTML = '<div class="cvw"><canvas id="cv" width="300" height="300"></canvas></div><div style="text-align:center;margin-top:10px"><div id="dice" style="font-size:54px;line-height:1;height:62px;transition:transform .08s">🎲</div><div class="mut" id="msg" style="min-height:22px">আপনার পালা</div><button class="btn mg" id="roll" style="margin-top:8px">🎲 গুটি চালুন</button></div>';
    var cv = $('#cv'), x = cv.getContext('2d');
    var RING = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
    var SAFE = { 0: 1, 13: 1, 26: 1, 39: 1, 8: 1, 21: 1, 34: 1, 47: 1 }, PL = [0, 2], SC = ['#ff5a7a', '#4be38a', '#4aa8ff', '#ffc93c'], TC = ['#ff5a7a', '#4aa8ff'];
    var tok = [[{ p: -1 }, { p: -1 }, { p: -1 }, { p: -1 }], [{ p: -1 }, { p: -1 }, { p: -1 }, { p: -1 }]];
    var turn = 0, phase = 'roll', rv = 0, turns = 0, over = false, busy = false, mov = [], ps = [], t0 = Date.now();
    var fin = once(function () {
      var won = tok[0].every(function (t) { return t.p === 56; }), home = tok[0].filter(function (t) { return t.p === 56; }).length;
      K.TO(setTimeout(function () { K.finish(S, { won: won, home: home, turns: turns }); }, 900));
    });
    function rot(r, c, k) { for (var i = 0; i < k; i++) { var t = r; r = c; c = 14 - t; } return [r, c]; }
    function cellOf(pi, t) {
      var p = tok[pi][t].p, k = PL[pi];
      if (p < 0) { var y = [[2, 2], [2, 4], [4, 2], [4, 4]][t]; return rot(y[0], y[1], k); }
      if (p <= 50) return RING[(13 * k + p) % 52];
      if (p <= 55) return rot(7, p - 50, k);
      return [7, 7];
    }
    function say(m) { var e = $('#msg'); if (e) e.textContent = m; }
    function legal(pi, r) { var o = []; tok[pi].forEach(function (t, i) { if (t.p < 0) { if (r === 6) o.push(i); } else if (t.p + r <= 56) o.push(i); }); return o; }
    function target(pi, i, r) { var p = tok[pi][i].p; return p < 0 ? 0 : p + r; }
    function victims(pi, i, r) {
      var np = target(pi, i, r);
      if (np > 50) return [];
      var ab = (13 * PL[pi] + np) % 52;
      if (SAFE[ab]) return [];
      var oi = 1 - pi, v = [];
      tok[oi].forEach(function (t, j) { if (t.p >= 0 && t.p <= 50 && (13 * PL[oi] + t.p) % 52 === ab) v.push(j); });
      return v;
    }
    function burstAt(c, col) { for (var k = 0; k < 14; k++) ps.push({ x: (c[1] + .5) * 20, y: (c[0] + .5) * 20, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, l: 1, c: col }); }
    function moveTok(pi, i, r, cb) {
      busy = true; phase = 'busy';
      var t = tok[pi][i], np = target(pi, i, r), vic = victims(pi, i, r), steps = [], q;
      if (t.p < 0) steps.push(0); else for (q = t.p + 1; q <= np; q++) steps.push(q);
      var k = 0;
      (function nx() {
        if (k >= steps.length) { land(); return; }
        t.p = steps[k++];
        K.TO(setTimeout(nx, steps.length === 1 ? 260 : 110));
      })();
      function land() {
        var cap = vic.length > 0;
        vic.forEach(function (j) { burstAt(cellOf(1 - pi, j), '#ff3d9a'); tok[1 - pi][j].p = -1; });
        if (t.p === 56) burstAt([7, 7], '#ffe28a');
        if (tok[pi].every(function (z) { return z.p === 56; })) { over = true; say(pi === 0 ? '🎉 আপনি জিতেছেন!' : 'কম্পিউটার জিতেছে'); fin(); return; }
        cb(r === 6 || cap || t.p === 56);
      }
    }
    function nextTurn(extra) {
      if (over) return;
      if (!extra) turn = 1 - turn;
      phase = 'roll'; busy = false;
      if (turns >= 120) { over = true; fin(); return; }
      if (turn === 0) { say(extra ? 'আবার আপনার পালা!' : 'আপনার পালা'); $('#roll').disabled = false; }
      else { say('কম্পিউটারের পালা...'); $('#roll').disabled = true; K.TO(setTimeout(rollNow, 800)); }
    }
    function diceAnim(cb) {
      var el = $('#dice'), n = 0, F = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
      var iv = setInterval(function () {
        if (!el) { clearInterval(iv); return; }
        el.textContent = F[Math.floor(Math.random() * 6)];
        el.style.transform = 'rotate(' + (n * 60) + 'deg) scale(' + (1 + .15 * Math.sin(n)) + ')';
        n++;
        if (n >= 9) { clearInterval(iv); var r = 1 + Math.floor(Math.random() * 6); el.textContent = F[r - 1]; el.style.transform = 'none'; cb(r); }
      }, 75);
    }
    function rollNow() {
      if (over) return;
      phase = 'rolling'; busy = true;
      if (turn === 0) turns++;
      diceAnim(function (r) { rv = r; afterRoll(); });
    }
    function pickBot(o) {
      var best = o[0], bs = -1;
      o.forEach(function (i) {
        var np = target(1, i, rv), ab = np <= 50 ? (13 * PL[1] + np) % 52 : -1, s = np * .3;
        if (np === 56) s += 100;
        if (victims(1, i, rv).length) s += 80;
        if (tok[1][i].p < 0) s += 60;
        if (ab >= 0 && SAFE[ab]) s += 25;
        if (s > bs) { bs = s; best = i; }
      });
      return best;
    }
    function afterRoll() {
      var o = legal(turn, rv);
      if (!o.length) { say(turn === 0 ? rv + ' এসেছে, কোনো চাল নেই' : 'কম্পিউটারের চাল নেই'); K.TO(setTimeout(function () { nextTurn(false); }, 1000)); return; }
      if (turn === 1) { var b = pickBot(o); say('কম্পিউটার ' + rv + ' চেলেছে'); K.TO(setTimeout(function () { moveTok(1, b, rv, nextTurn); }, 500)); return; }
      if (o.length === 1) { K.TO(setTimeout(function () { moveTok(0, o[0], rv, nextTurn); }, 450)); return; }
      phase = 'pick'; busy = false; mov = o; say(rv + ' এসেছে, একটা গুটি বেছে নিন');
    }
    $('#roll').onclick = function () { if (turn !== 0 || phase !== 'roll' || busy || over) return; $('#roll').disabled = true; rollNow(); };
    cv.addEventListener('pointerdown', function (e) {
      if (phase !== 'pick' || turn !== 0) return;
      var r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * 300, my = (e.clientY - r.top) / r.height * 300, best = -1, bd = 1e9;
      mov.forEach(function (i) { var c = cellOf(0, i), d = Math.hypot((c[1] + .5) * 20 - mx, (c[0] + .5) * 20 - my); if (d < bd) { bd = d; best = i; } });
      if (best >= 0 && bd < 34) { phase = 'busy'; var m = best; mov = []; moveTok(0, m, rv, nextTurn); }
    });
    function drawBoard() {
      x.fillStyle = '#f4f1ff'; x.fillRect(0, 0, 300, 300);
      [[SC[0], 0, 0], [SC[1], 9, 0], [SC[2], 9, 9], [SC[3], 0, 9]].forEach(function (y) { x.fillStyle = y[0]; x.fillRect(y[1] * 20, y[2] * 20, 120, 120); x.fillStyle = '#fff'; x.fillRect(y[1] * 20 + 20, y[2] * 20 + 20, 80, 80); });
      function cell(c, fill) { x.fillStyle = fill; x.fillRect(c[1] * 20, c[0] * 20, 20, 20); x.strokeStyle = '#c9c4e8'; x.lineWidth = 1; x.strokeRect(c[1] * 20 + .5, c[0] * 20 + .5, 19, 19); }
      RING.forEach(function (c, i) { cell(c, i % 13 === 0 ? SC[i / 13] : '#fff'); });
      for (var k = 0; k < 4; k++) for (var j = 1; j <= 5; j++) cell(rot(7, j, k), SC[k]);
      [8, 21, 34, 47].forEach(function (i) { var c = RING[i]; x.fillStyle = '#b8b2d8'; x.font = '15px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('★', (c[1] + .5) * 20, (c[0] + .5) * 20 + 1); });
      var tri = [[[120, 120], [180, 120], [150, 150]], [[180, 120], [180, 180], [150, 150]], [[180, 180], [120, 180], [150, 150]], [[120, 180], [120, 120], [150, 150]]], cc = [SC[1], SC[2], SC[3], SC[0]];
      tri.forEach(function (t, i) { x.fillStyle = cc[i]; x.beginPath(); x.moveTo(t[0][0], t[0][1]); x.lineTo(t[1][0], t[1][1]); x.lineTo(t[2][0], t[2][1]); x.fill(); });
      [[2, 2], [2, 4], [4, 2], [4, 4]].forEach(function (y) { [0, 1, 2, 3].forEach(function (kk) { var c = rot(y[0], y[1], kk); x.fillStyle = 'rgba(0,0,0,.08)'; x.beginPath(); x.arc((c[1] + .5) * 20, (c[0] + .5) * 20, 8, 0, 6.283); x.fill(); }); });
    }
    function drawTokens(now) {
      var seen = {};
      for (var pi = 0; pi < 2; pi++) for (var t = 0; t < 4; t++) {
        var c = cellOf(pi, t), key = c[0] + ',' + c[1], n = seen[key] = (seen[key] || 0) + 1;
        var cx = (c[1] + .5) * 20 + (n - 1) * 3 - (tok[pi][t].p === 56 ? 4 + t * 3 : 0), cy = (c[0] + .5) * 20 - (n - 1) * 3 + (tok[pi][t].p === 56 ? (pi ? 6 : -6) : 0), can = pi === 0 && phase === 'pick' && mov.indexOf(t) >= 0;
        var bob = can ? Math.sin(now / 120) * 2 : 0;
        x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 4;
        var gr = x.createRadialGradient(cx - 2, cy - 2 + bob, 1, cx, cy + bob, 8); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, TC[pi]); gr.addColorStop(1, 'rgba(0,0,0,.5)');
        x.fillStyle = gr; x.beginPath(); x.arc(cx, cy + bob, 8, 0, 6.283); x.fill(); x.shadowBlur = 0;
        if (can) { x.strokeStyle = '#ffe28a'; x.lineWidth = 2.5; x.beginPath(); x.arc(cx, cy + bob, 11 + Math.sin(now / 150) * 1.5, 0, 6.283); x.stroke(); }
      }
    }
    K.countdown(function () {
      K.setTick(setInterval(function () {
        var gt = $('#gt'); if (gt) gt.textContent = 'চাল ' + turns;
        if (!over && Date.now() - t0 > 8 * 60 * 1000) { over = true; fin(); }
      }, 500));
      var last = performance.now();
      function loop(now) {
        var dt = Math.min(40, now - last); last = now;
        drawBoard(); drawTokens(now);
        for (var p = ps.length - 1; p >= 0; p--) { var a = ps[p]; a.x += a.vx * dt; a.y += a.vy * dt; a.l -= dt / 600; if (a.l <= 0) { ps.splice(p, 1); continue; } x.globalAlpha = a.l; x.fillStyle = a.c; x.beginPath(); x.arc(a.x, a.y, 3, 0, 6.283); x.fill(); }
        x.globalAlpha = 1;
        K.setLoop(requestAnimationFrame(loop));
      }
      K.setLoop(requestAnimationFrame(loop));
      nextTurn(true);
      turn = 0; $('#roll').disabled = false; say('আপনার পালা, গুটি চালুন (গুটি বের করতে ৬ লাগবে)');
    });
  }
})();
