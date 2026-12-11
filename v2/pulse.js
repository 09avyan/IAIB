/* MoneyWise v2 "Pulse": rings, river, treemap, bubbles, goal tracks. Shares only the data layer (core, storage, sample) with the classic view. */
(function () {
  'use strict';
  var C = window.MW.core, ST = window.MW.storage;
  var NS = 'http://www.w3.org/2000/svg';
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var GP = {
    food: 'M6 3v6a2 2 0 0 0 4 0V3M8 11v10M17 3c-2 1.5-3 4-3 7h3v11',
    travel: 'M5 4h14a1 1 0 0 1 1 1v11H4V5a1 1 0 0 1 1-1zM4 11h16M8 20v-4M16 20v-4',
    books: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zM8 17h11',
    fun: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.3l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    shopping: 'M6 8h12l1 12H5L6 8zM9 8V6a3 3 0 0 1 6 0v2',
    recharge: 'M13 2 5 13.5h6L10 22l8-11.5h-6z',
    other_out: 'M5 12h.01M12 12h.01M19 12h.01',
    savings: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    pocket: 'M4 7h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7zM4 7V6a2 2 0 0 1 2-2h11M16 13h2',
    gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-3 0-4-3.5-1.5-3.5C12 3.5 12 7 12 7zm0 0c3 0 4-3.5 1.5-3.5C12 3.5 12 7 12 7z',
    earned: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 8.5h6M9 12h6M10 8.5c3.5 0 4 3.5 0 3.5l4 4',
    other_in: 'M12 5v14M5 12h14',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01', warn: 'M12 3.5 21 19H3zM12 10v4M12 16.5v.01', good: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l3 3 5-6',
    flag: 'M5 21V4M5 5h13l-3 4.5 3 4.5H5', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.3l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'
  };
  var HUES = ['var(--h0)', 'var(--h1)', 'var(--h2)', 'var(--h3)'];

  function $(id) { return document.getElementById(id); }
  function E(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function S(tag, a) { var n = document.createElementNS(NS, tag); for (var k in a) n.setAttribute(k, a[k]); return n; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function today() { return C.todayISO(); }
  function inr(p) { return C.formatINR(p); }
  function dlabel(d) { return WD[C.parseISO(d).getDay()] + ' ' + C.formatDate(d, today()); }
  function svgIcon(path, extra) { var s = S('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': extra || 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }); s.appendChild(S('path', { d: path })); return s; }
  function gl(id, color) { var s = E('span', 'gl'); s.style.setProperty('--gc', color || 'var(--c-' + id + ')'); s.appendChild(svgIcon(GP[id] || GP.other_out, id === 'other_out' ? 3.6 : 2)); return s; }
  function catOf(id) { return C.CAT[id] || { label: id, id: id }; }
  function plain(label) { return label.replace(' (for a goal)', '').replace(' (part-time)', ''); }

  var state, editingId = null, editingGoalId = null, limit = 30, lastFocus = null, expanded = null, selCat = null, streamIdx = 11, entryType = 'out';
  var filters = { preset: 'all', q: '', type: 'all', category: 'all', from: '', to: '' };

  // ---------- state ----------
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function mutate(fn, undoMsg) {
    var prev = clone(state); fn(state); ST.save(state); render();
    if (undoMsg) toast(undoMsg, 'Undo', function () { state = prev; ST.save(state); render(); });
  }
  var tt;
  function toast(msg, label, fn) {
    var t = $('toast'), a = $('toast-action'); $('toast-msg').textContent = msg; a.hidden = !label; a.textContent = label || '';
    a.onclick = function () { t.hidden = true; if (fn) fn(); }; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, label ? 7000 : 3000);
  }

  // ---------- data helpers ----------
  function spendIn(from, to) { return state.entries.filter(function (e) { return C.isSpend(e) && e.date >= from && e.date <= to; }); }
  function sum(list) { return list.reduce(function (a, e) { return a + e.amountPaise; }, 0); }
  function weekBuckets() {
    var t = today(), out = [];
    for (var k = 11; k >= 0; k--) out.push({ from: C.addDays(t, -(k * 7 + 6)), to: C.addDays(t, -k * 7), by: {}, total: 0, inP: 0, outP: 0 });
    state.entries.forEach(function (e) {
      out.forEach(function (w) {
        if (e.date < w.from || e.date > w.to) return;
        if (e.type === 'in') w.inP += e.amountPaise; else w.outP += e.amountPaise;
        if (C.isSpend(e)) { w.by[e.category] = (w.by[e.category] || 0) + e.amountPaise; w.total += e.amountPaise; }
      });
    });
    return out;
  }
  function mono(xs, ys) {
    var n = xs.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; } else { var a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { var t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } } }
    return function (j) { var dx = xs[j + 1] - xs[j]; return 'C' + (xs[j] + dx / 3).toFixed(1) + ' ' + (ys[j] + m[j] * dx / 3).toFixed(1) + ' ' + (xs[j + 1] - dx / 3).toFixed(1) + ' ' + (ys[j + 1] - m[j + 1] * dx / 3).toFixed(1) + ' ' + xs[j + 1].toFixed(1) + ' ' + ys[j + 1].toFixed(1); };
  }
  function squarify(vals, W, H) {
    var tot = vals.reduce(function (a, b) { return a + b; }, 0), areas = vals.map(function (v) { return v * W * H / tot; }), rects = [], x = 0, y = 0, w = W, h = H, i = 0;
    function add(a, b) { return a + b; }
    while (i < areas.length) {
      var side = Math.min(w, h), row = [areas[i]], j = i + 1;
      var worst = function (r) { var s = r.reduce(add, 0), mx = Math.max.apply(null, r), mn = Math.min.apply(null, r); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
      while (j < areas.length && worst(row.concat(areas[j])) <= worst(row)) { row.push(areas[j]); j++; }
      var s = row.reduce(add, 0);
      if (w >= h) { var cw = s / h, cy = y; row.forEach(function (a) { var ch = a / cw; rects.push({ x: x, y: cy, w: cw, h: ch }); cy += ch; }); x += cw; w -= cw; }
      else { var rh = s / w, cx = x; row.forEach(function (a) { var cw2 = a / rh; rects.push({ x: cx, y: y, w: cw2, h: rh }); cx += cw2; }); y += rh; h -= rh; }
      i = j;
    }
    return rects;
  }

  // ---------- NOW ----------
  function ringSvg(rings, center) {
    var s = S('svg', { viewBox: '0 0 320 320', role: 'img', 'aria-label': center.aria });
    rings.forEach(function (r) {
      s.appendChild(S('circle', { cx: 160, cy: 160, r: r.r, fill: 'none', 'stroke-width': 20, class: 'ring-track' }));
      if (r.pct > 0) { var c = S('circle', { cx: 160, cy: 160, r: r.r, fill: 'none', 'stroke-width': 20, pathLength: 100, 'stroke-dasharray': Math.min(r.pct, 100) + ' 100', 'stroke-linecap': 'round', transform: 'rotate(-90 160 160)', class: 'ring-arc', 'data-tip': r.tip }); c.style.stroke = r.color; c.style.color = r.color; s.appendChild(c); }
    });
    var l1 = S('text', { x: 160, y: 126, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, opacity: '.7' }); l1.textContent = center.label; s.appendChild(l1);
    var len = center.value.length, fs = len <= 6 ? 31 : len <= 8 ? 25 : len <= 10 ? 20 : 16;
    var v = S('text', { x: 160, y: 168, 'text-anchor': 'middle', 'font-size': fs, 'font-weight': 700, style: 'font-family:var(--display);letter-spacing:-.04em' }); v.textContent = center.value; s.appendChild(v);
    var l2 = S('text', { x: 160, y: 192, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 600, opacity: '.7' }); l2.textContent = center.sub; s.appendChild(l2);
    return s;
  }
  function renderNow() {
    var t = today(), tot = C.totals(state.entries), sts = C.goalStatuses(state, t);
    var hasData = state.entries.length > 0;
    $('h-now').textContent = !hasData ? 'Welcome. Add your first entry.' : tot.balancePaise >= 0 ? inr(tot.balancePaise) + ' left to spend.' : 'You are ' + inr(-tot.balancePaise) + ' over.';
    var al = C.buildAlerts(state, t)[0];
    $('s-now').textContent = al ? al.text : 'Add money in and money out to see your rings fill.';
    // rings
    var used, budLabel, budSub;
    if (state.budget) { used = C.monthSpend(state.entries, t); var bp = used * 100 / state.budget.monthlyPaise; budLabel = 'Monthly budget used'; budSub = Math.floor(bp) + '% · ' + inr(used) + ' of ' + inr(state.budget.monthlyPaise); var outer = bp; }
    else { var recv = tot.inPaise; var op = recv ? tot.spentPaise * 100 / recv : 0; budLabel = 'Spent of money received'; budSub = Math.floor(op) + '% · ' + inr(tot.spentPaise) + ' of ' + inr(recv); outer = op; }
    var g = sts.filter(function (s) { return s.state !== 'reached'; })[0] || sts[0];
    var gp = g ? g.pctExact : 0;
    var wk = C.dailySpend(state.entries, C.lastNDays(7, t).from, t), still = wk.filter(function (d) { return d.paise === 0; }).length;
    var rings = [
      { r: 140, pct: outer, color: '#ff7a45', tip: budLabel + ': ' + budSub },
      { r: 114, pct: gp, color: '#8b6dff', tip: g ? g.goal.name + ': ' + Math.floor(gp) + '% saved' : 'No goal yet' },
      { r: 88, pct: still * 100 / 7, color: '#3ce0a8', tip: 'No-spend days this week: ' + still + ' of 7' }
    ];
    var box = $('rings'); clear(box);
    box.appendChild(ringSvg(rings, { label: 'in your pocket', value: inr(tot.balancePaise), sub: inr(sum(spendIn(C.lastNDays(7, t).from, t))) + ' spent this week', aria: 'Three rings: ' + budLabel + ' ' + Math.floor(outer) + ' percent; ' + (g ? g.goal.name + ' ' + Math.floor(gp) + ' percent' : 'no goal') + '; ' + still + ' no-spend days this week of 7' }));
    var key = $('ring-key'); clear(key);
    [['#ff7a45', budLabel, budSub], ['#8b6dff', g ? g.goal.name : 'Goal', g ? Math.floor(gp) + '% · ' + inr(g.savedPaise) + ' of ' + inr(g.goal.targetPaise) : 'None yet. Add a goal in Goals.'], ['#3ce0a8', 'No-spend days this week', still + ' of 7']].forEach(function (r) {
      var li = E('li'); var i = E('i'); i.style.background = r[0]; li.appendChild(i); var l = E('span', 'l'); l.appendChild(document.createTextNode(r[1])); li.appendChild(l); li.appendChild(E('span', 'v', r[2])); key.appendChild(li);
    });
    // trio
    var tr = $('trio'); clear(tr);
    [['Received', tot.inPaise, '#3ce0a8'], ['Spent', tot.spentPaise, '#ff7a45'], ['Saved', tot.savedPaise, '#8b6dff']].forEach(function (x) { var d = E('div'); d.style.setProperty('--tc', x[2]); d.appendChild(E('dt', '', x[0])); d.appendChild(E('dd', '', inr(x[1]))); tr.appendChild(d); });
    // alerts
    var cards = $('alerts'); clear(cards);
    var L = { info: 'Info', warn: 'Heads up', good: 'Good news' };
    C.buildAlerts(state, t).forEach(function (a) {
      var c = E('div', 'card ' + a.level); c.setAttribute('role', 'listitem');
      var ic = E('span', 'ic'); ic.appendChild(svgIcon(GP[a.level])); c.appendChild(ic);
      var b = E('div'); var tx = E('div', 't'); tx.appendChild(E('span', 'sr', L[a.level] + ': ')); tx.appendChild(document.createTextNode(a.text)); b.appendChild(tx); if (a.detail) b.appendChild(E('div', 'd', a.detail)); c.appendChild(b); cards.appendChild(c);
    });
  }

  // ---------- FLOW ----------
  function renderFlow() {
    var weeks = weekBuckets(), n = 12, box = $('stream'); clear(box);
    var tot = {}; weeks.forEach(function (w) { for (var k in w.by) tot[k] = (tot[k] || 0) + w.by[k]; });
    var cats = Object.keys(tot).sort(function (a, b) { return tot[b] - tot[a]; });
    var last = weeks[11].total, prevW = weeks.slice(0, 11).filter(function (w) { return w.total > 0; }), avg = prevW.length ? prevW.reduce(function (a, w) { return a + w.total; }, 0) / prevW.length : 0;
    var h = $('h-flow'), p = $('s-flow');
    if (!cats.length) { h.textContent = 'No spending to chart yet.'; p.textContent = 'Once you log some spending, it flows here week by week.'; box.appendChild(E('p', 'empty', 'Nothing in the last 12 weeks.')); clear($('stream-read')); clear($('stream-key')); renderNet(weeks); return; }
    if (avg > 0) { var pc = Math.round((last - avg) * 100 / avg); h.textContent = pc === 0 ? 'About your usual week.' : 'You spent ' + Math.abs(pc) + '% ' + (pc < 0 ? 'less' : 'more') + ' than your usual week.'; } else h.textContent = 'This is your spending, week by week.';
    p.textContent = 'Each colour is a category and the river is thicker in heavier weeks. Drag across it, or use the arrow keys, to read a week.';
    var order = [], k; cats.forEach(function (c, i) { if (i % 2 === 0) order.push(c); else order.unshift(c); });
    var W = 360, H = 250, padX = 10, padY = 22, xs = [], i;
    for (i = 0; i < n; i++) xs.push(padX + i * (W - 2 * padX) / (n - 1));
    var maxT = Math.max.apply(null, weeks.map(function (w) { return w.total; }).concat([1])), sc = (H - 2 * padY - 18) / maxT, mid = (H - 18) / 2;
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', tabindex: 0, 'aria-label': 'Spending river for the last 12 weeks. Use left and right arrow keys to read each week.' });
    var tops = weeks.map(function (w) { return mid - w.total * sc / 2; }), cum = weeks.map(function () { return 0; });
    order.forEach(function (cat) {
      var yt = [], yb = [];
      weeks.forEach(function (w, j) { var v = (w.by[cat] || 0) * sc; yt.push(tops[j] + cum[j]); yb.push(tops[j] + cum[j] + v); cum[j] += v; });
      var ft = mono(xs, yt), d = 'M' + xs[0].toFixed(1) + ' ' + yt[0].toFixed(1), j;
      for (j = 0; j < n - 1; j++) d += ft(j);
      var rx = xs.slice().reverse(), ry = yb.slice().reverse(), fb = mono(rx, ry);
      d += 'L' + rx[0].toFixed(1) + ' ' + ry[0].toFixed(1);
      for (j = 0; j < n - 1; j++) d += fb(j);
      var pth = S('path', { d: d + 'Z', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }); pth.style.fill = 'var(--c-' + cat + ')'; pth.style.stroke = 'var(--s1)'; s.appendChild(pth);
    });
    [0, 4, 8, 11].forEach(function (j, q) { var t = S('text', { x: xs[j], y: H - 4, 'text-anchor': q === 0 ? 'start' : q === 3 ? 'end' : 'middle', 'font-size': 11, opacity: '.65', 'font-weight': 600 }); t.textContent = j === 11 ? 'This week' : C.formatDate(weeks[j].from, today()); s.appendChild(t); });
    var cur = S('line', { x1: 0, x2: 0, y1: 6, y2: H - 20, class: 'cursor' }); s.appendChild(cur);
    function setIdx(j) {
      streamIdx = Math.max(0, Math.min(n - 1, j)); cur.setAttribute('x1', xs[streamIdx]); cur.setAttribute('x2', xs[streamIdx]);
      var w = weeks[streamIdx], rd = $('stream-read'); clear(rd);
      var hd = E('div'); hd.appendChild(E('b', '', (streamIdx === 11 ? 'Last 7 days' : C.formatDate(w.from, today()) + ' to ' + C.formatDate(w.to, today())) + ': ' + inr(w.total))); rd.appendChild(hd);
      var ch = E('div', 'chips'); Object.keys(w.by).sort(function (a, b) { return w.by[b] - w.by[a]; }).slice(0, 4).forEach(function (c) { var sp = E('span'); var dot = E('i'); dot.style.background = 'var(--c-' + c + ')'; sp.appendChild(dot); sp.appendChild(document.createTextNode(plain(catOf(c).label) + ' ' + inr(w.by[c]))); ch.appendChild(sp); });
      if (!w.total) ch.appendChild(E('span', '', 'No spending this week')); rd.appendChild(ch);
    }
    function fromEvent(ev) { var r = s.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W; setIdx(Math.round((x - padX) / (W - 2 * padX) * (n - 1))); }
    s.addEventListener('pointerdown', fromEvent); s.addEventListener('pointermove', function (ev) { if (ev.pointerType !== 'mouse' || ev.buttons || true) fromEvent(ev); });
    s.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowLeft') { ev.preventDefault(); setIdx(streamIdx - 1); } else if (ev.key === 'ArrowRight') { ev.preventDefault(); setIdx(streamIdx + 1); } });
    box.appendChild(s); setIdx(streamIdx);
    var key = $('stream-key'); clear(key); order.slice().reverse().forEach(function (c) { var li = E('li'); var i2 = E('i'); i2.style.background = 'var(--c-' + c + ')'; li.appendChild(i2); li.appendChild(document.createTextNode(plain(catOf(c).label))); key.appendChild(li); });
    renderNet(weeks);
  }
  function renderNet(weeks) {
    var box = $('net'); clear(box);
    var nets = weeks.map(function (w) { return w.inP - w.outP; }), mx = Math.max.apply(null, nets.map(Math.abs).concat([1]));
    if (!state.entries.length) { box.appendChild(E('p', 'empty', 'No entries yet.')); return; }
    var W = 360, H = 200, mid = 100, bw = 20, gap = (W - 12 * bw) / 13;
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Money in minus money out for each of the last 12 weeks' });
    s.appendChild(S('line', { x1: 0, x2: W, y1: mid, y2: mid, stroke: 'currentColor', 'stroke-opacity': '.35', 'stroke-width': 1 }));
    weeks.forEach(function (w, i) {
      var v = nets[i], x = gap + i * (bw + gap), hh = Math.max(Math.abs(v) / mx * 80, v ? 3 : 0);
      var r = S('rect', { x: x, y: v >= 0 ? mid - hh : mid, width: bw, height: hh, rx: 6, 'data-tip': C.formatDate(w.from, today()) + ' to ' + C.formatDate(w.to, today()) + ': ' + (v >= 0 ? 'net +' : 'net -') + inr(Math.abs(v)) });
      r.style.fill = v >= 0 ? 'var(--pos)' : 'var(--neg)'; s.appendChild(r);
    });
    [0, 11].forEach(function (j) { var t = S('text', { x: j === 0 ? gap : W - gap, y: H - 6, 'text-anchor': j === 0 ? 'start' : 'end', 'font-size': 11, opacity: '.65', 'font-weight': 600 }); t.textContent = j === 11 ? 'This week' : C.formatDate(weeks[j].from, today()); s.appendChild(t); });
    var m = S('text', { x: 2, y: 12, 'font-size': 11, opacity: '.65', 'font-weight': 700 }); m.textContent = '+' + inr(mx); s.appendChild(m);
    var m2 = S('text', { x: 2, y: 192 - 14, 'font-size': 11, opacity: '.65', 'font-weight': 700 }); m2.textContent = '−' + inr(mx); s.appendChild(m2);
    box.appendChild(s);
  }

  // ---------- WHERE ----------
  function renderWhere() {
    var t = today(), r = C.lastNDays(30, t), pr = { from: C.addDays(r.from, -30), to: C.addDays(r.from, -1) };
    var cur = C.spendByCategory(spendIn(r.from, r.to)), prevMap = {}; C.spendByCategory(spendIn(pr.from, pr.to)).list.forEach(function (x) { prevMap[x.category] = x.paise; });
    var map = $('treemap'); clear(map);
    var h = $('h-where'), p = $('s-where');
    if (!cur.list.length) { h.textContent = 'No spending in the last 30 days.'; p.textContent = 'Spend something (or load the sample data) and the biggest categories become the biggest blocks.'; map.style.aspectRatio = 'auto'; map.appendChild(E('p', 'empty', 'Nothing to show yet.')); clear($('where-detail')); renderBubbles(); return; }
    map.style.aspectRatio = '';
    var top = cur.list[0]; h.textContent = plain(top.label) + ' ' + (top.plural ? 'are ' : 'is ') + top.pct + '% of what you spend.'; p.textContent = 'Last 30 days: ' + inr(cur.totalPaise) + ' spent across ' + cur.list.length + ' ' + (cur.list.length === 1 ? 'category' : 'categories') + '.';
    if (!selCat || !cur.list.some(function (x) { return x.category === selCat; })) selCat = top.category;
    var rects = squarify(cur.list.map(function (x) { return x.paise; }), 100, 86);
    cur.list.forEach(function (x, i) {
      var q = rects[i], b = E('button', 'tile'); b.type = 'button'; b.setAttribute('aria-pressed', String(x.category === selCat)); b.setAttribute('aria-label', plain(x.label) + ' ' + inr(x.paise) + ', ' + x.pct + ' percent');
      b.style.left = q.x + '%'; b.style.top = (q.y / 86 * 100) + '%'; b.style.width = q.w + '%'; b.style.height = (q.h / 86 * 100) + '%'; b.style.setProperty('--tc', 'var(--c-' + x.category + ')');
      var big = q.w > 22 && q.h > 22 * .86;
      if (big) b.appendChild(svgIcon(GP[x.category] || GP.other_out));
      b.appendChild(E('span', 'nm', plain(x.label))); if (q.h > 14) b.appendChild(E('span', 'am', inr(x.paise))); if (big) b.appendChild(E('span', 'pc', x.pct + '%'));
      b.addEventListener('click', function () { selCat = x.category; renderWhere(); });
      map.appendChild(b);
    });
    var sel = cur.list.filter(function (x) { return x.category === selCat; })[0], d = $('where-detail'); clear(d);
    var dh = E('div', 'dh'); dh.appendChild(gl(sel.category)); dh.appendChild(E('span', '', plain(sel.label))); d.appendChild(dh);
    var cnt = spendIn(r.from, r.to).filter(function (e) { return e.category === sel.category; });
    var fa = E('dl', 'facts'), pcg = prevMap[sel.category] ? Math.round((sel.paise - prevMap[sel.category]) * 100 / prevMap[sel.category]) : null;
    [['Total', inr(sel.paise), ''], ['Entries', String(cnt.length) + ' · avg ' + inr(Math.round(sel.paise / cnt.length)), ''], ['vs previous 30 days', pcg === null ? 'New' : pcg === 0 ? 'Same' : (pcg > 0 ? 'Up ' : 'Down ') + Math.abs(pcg) + '%', pcg === null || pcg === 0 ? '' : pcg > 0 ? 'up' : 'dn']].forEach(function (f) { var dv = E('div'); dv.appendChild(E('dt', '', f[0])); dv.appendChild(E('dd', f[2], f[1])); fa.appendChild(dv); });
    d.appendChild(fa);
    var ul = E('ul', 'minilist'); cnt.sort(function (a, b) { return b.amountPaise - a.amountPaise; }).slice(0, 3).forEach(function (e) { var li = E('li'); li.appendChild(E('span', '', (e.note || plain(sel.label)) + ' · ' + dlabel(e.date))); li.appendChild(E('span', '', inr(e.amountPaise))); ul.appendChild(li); }); d.appendChild(ul);
    var go = E('button', 'btn sm', 'Show all ' + plain(sel.label) + ' in Feed'); go.type = 'button'; go.addEventListener('click', function () { setFilters({ category: sel.category, from: r.from, to: t }); }); d.appendChild(go);
    renderBubbles();
  }
  function renderBubbles() {
    var box = $('bubbles'); clear(box); var t = today();
    var start = C.addDays(t, -34); start = C.addDays(start, -((C.parseISO(start).getDay() + 6) % 7));
    var rows = Math.ceil((C.daysBetween(start, t) + 1) / 7), cell = 46, W = 7 * cell, TOP = 20, H = TOP + rows * cell;
    var byDay = {}; state.entries.forEach(function (e) { if (!C.isSpend(e) || e.date < start) return; var o = byDay[e.date] || (byDay[e.date] = { total: 0, by: {} }); o.total += e.amountPaise; o.by[e.category] = (o.by[e.category] || 0) + e.amountPaise; });
    var mx = 1; for (var k in byDay) if (byDay[k].total > mx) mx = byDay[k].total;
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Daily spending for the last five weeks. Bigger bubbles mean more spent.' });
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (d, i) { var tx = S('text', { x: i * cell + cell / 2, y: 12, 'text-anchor': 'middle', 'font-size': 11, opacity: '.6', 'font-weight': 700 }); tx.textContent = d; s.appendChild(tx); });
    for (var r = 0; r < rows; r++) for (var c = 0; c < 7; c++) {
      var d = C.addDays(start, r * 7 + c); if (d > t || d < C.addDays(t, -34)) continue;
      var o = byDay[d], cx = c * cell + cell / 2, cy = TOP + r * cell + cell / 2;
      if (!o) { var dot = S('circle', { cx: cx, cy: cy, r: 2.6, 'data-day': d, 'data-tip': dlabel(d) + ': no spending', class: 'bub' }); dot.style.fill = 'var(--line2)'; s.appendChild(dot); continue; }
      var dom = Object.keys(o.by).sort(function (a, b) { return o.by[b] - o.by[a]; })[0], rad = 5 + Math.sqrt(o.total / mx) * 17;
      var bub = S('circle', { cx: cx, cy: cy, r: rad.toFixed(1), class: 'bub', 'data-day': d, 'data-tip': dlabel(d) + ': ' + inr(o.total) + ' (mostly ' + plain(catOf(dom).label) + ')' });
      bub.style.fill = 'var(--c-' + dom + ')'; bub.style.fillOpacity = '.92'; if (d === t) { bub.style.stroke = 'var(--text)'; bub.style.strokeWidth = '2'; } s.appendChild(bub);
    }
    box.appendChild(s);
  }

  // ---------- GOALS ----------
  function pace(st) {
    var t = today(), from = C.addDays(t, -29), saved = 0;
    state.entries.forEach(function (e) { if (C.isSaving(e) && e.goalId === st.goal.id && e.date >= from) saved += e.amountPaise; });
    var rate = saved / 30; if (!rate || st.neededPaise <= 0) return null;
    var days = Math.ceil(st.neededPaise / rate), proj = C.addDays(t, days), diff = C.daysBetween(proj, st.goal.deadline);
    return { rate: rate, proj: proj, diff: diff };
  }
  function renderGoals() {
    var t = today(), sts = C.goalStatuses(state, t), box = $('tracks'); clear(box);
    var act = sts.filter(function (s) { return s.state === 'active'; })[0];
    $('h-goals').textContent = !sts.length ? 'Pick something to save for.' : act ? act.goal.name + ' is ' + act.pct + '% there.' : sts[0].state === 'reached' ? 'Goal reached. Nicely done.' : sts[0].goal.name + ' needs attention.';
    $('s-goals').textContent = act ? 'Save ' + inr(act.perDayRupees * 100) + ' a day and you reach it by ' + C.formatDate(act.goal.deadline, t) + '.' : 'Each goal gets its own track. Savings you add are not counted as spending.';
    if (!sts.length) box.appendChild(E('p', 'empty', 'No goals yet. Tap "New goal" and MoneyWise works out how much to save each day.'));
    sts.forEach(function (st, i) {
      var g = st.goal, hue = HUES[i % 4], card = E('article', 'track'); card.style.setProperty('--th', hue);
      var hd = E('div', 't-head'); hd.appendChild(E('h3', '', g.name));
      hd.appendChild(E('span', 't-when', st.state === 'active' ? st.daysLeft + ' days left' : st.state === 'reached' ? 'Reached' : st.state === 'due' ? 'Due today' : 'Overdue')); card.appendChild(hd);
      var lane = E('div', 'lane'); lane.setAttribute('role', 'img'); lane.setAttribute('aria-label', g.name + ': ' + st.pct + '% saved');
      var f = E('div', 'fill'); f.style.width = Math.max(st.pctExact, 0) + '%'; lane.appendChild(f);
      [25, 50, 75].forEach(function (m) { var tk = E('i', 'tick'); tk.style.left = m + '%'; lane.appendChild(tk); var tl = E('span', 'tl', m + '%'); tl.style.left = m + '%'; lane.appendChild(tl); });
      var rn = E('span', 'runner', Math.floor(st.pctExact) + '%'); rn.style.left = Math.min(Math.max(st.pctExact, 3), 97) + '%'; lane.appendChild(rn);
      var fl = E('span', 'flag'); fl.appendChild(svgIcon(GP.flag)); lane.appendChild(fl); card.appendChild(lane);
      var nums = E('dl', 't-nums'); [['Saved', inr(st.savedPaise)], ['Target', inr(g.targetPaise)], [st.state === 'active' ? 'Per day' : 'To go', st.state === 'active' ? inr(st.perDayRupees * 100) : inr(st.neededPaise)]].forEach(function (x) { var d = E('div'); d.appendChild(E('dt', '', x[0])); d.appendChild(E('dd', '', x[1])); nums.appendChild(d); }); card.appendChild(nums);
      var pc = pace(st), pe = E('p', 'pace');
      if (st.state === 'reached') pe.textContent = 'Target met. By ' + C.formatDate(g.deadline, t) + ' was the plan.';
      else if (pc) { var b = E('b', '', C.formatDate(pc.proj, t)); pe.appendChild(document.createTextNode('At your last 30 days pace (' + inr(Math.round(pc.rate)) + '/day) you would finish on ')); pe.appendChild(b); pe.appendChild(document.createTextNode(pc.diff >= 0 ? ', ' + pc.diff + ' days early.' : ', ' + (-pc.diff) + ' days late.')); }
      else pe.textContent = 'Add savings to see when you would finish at your own pace.';
      card.appendChild(pe);
      var ac = E('div', 't-acts'); [['Add savings', 'btn lit sm', function () { openEntry(null, { savingsFor: g.id }); }, 'Add savings for ' + g.name], ['Edit', 'btn sm', function () { openGoal(g.id); }, 'Edit goal ' + g.name], ['Delete', 'btn sm danger', function () { deleteGoal(g.id); }, 'Delete goal ' + g.name]].forEach(function (a) { var bt = E('button', a[1], a[0]); bt.type = 'button'; bt.setAttribute('aria-label', a[3]); bt.addEventListener('click', a[2]); ac.appendChild(bt); });
      card.appendChild(ac); box.appendChild(card);
    });
    // budget
    var bd = $('budget'); clear(bd); $('budget-clear').hidden = !state.budget;
    if (state.budget) {
      var used = C.monthSpend(state.entries, t), B = state.budget.monthlyPaise, mr = C.monthRange(t, 0), dim = C.daysBetween(mr.from, mr.to) + 1, dom = C.parseISO(t).getDate(), expect = B * dom / dim;
      var bar = E('div', 'bud'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', inr(used) + ' of ' + inr(B) + ' spent this month; pace line at ' + inr(Math.round(expect/100)*100));
      var bf = E('div', 'bf'); bf.style.width = Math.min(used * 100 / B, 100) + '%'; bf.style.background = used > B ? 'var(--neg)' : used > expect ? 'var(--warn)' : 'var(--pos)'; if (used > expect && used <= B) bf.style.background = '#ffc24d'; bar.appendChild(bf);
      var pm = E('i', 'pm'); pm.style.left = Math.min(expect * 100 / B, 100) + '%'; bar.appendChild(pm); var pl = E('span', 'pl', 'Pace ' + inr(Math.round(expect/100)*100)); pl.style.left = Math.min(Math.max(expect * 100 / B, 10), 90) + '%'; bar.appendChild(pl); bd.appendChild(bar);
      bd.appendChild(E('p', 'pace', used > B ? 'Over budget by ' + inr(used - B) + '.' : used > expect ? inr(Math.round((used - expect)/100)*100) + ' over today’s pace. ' + inr(used) + ' of ' + inr(B) + ' used.' : inr(Math.round((expect - used)/100)*100) + ' under today’s pace. ' + inr(used) + ' of ' + inr(B) + ' used.'));
    } else bd.appendChild(E('p', 'pace', 'Set a monthly budget and a pace line shows whether you are ahead or behind for the month.'));
    // medals
    var bs = C.badges(state, t), ml = $('medals'); clear(ml); $('medal-sub').textContent = bs.filter(function (b) { return b.earned; }).length + ' of ' + bs.length;
    bs.forEach(function (b) { var li = E('li', 'medal' + (b.earned ? ' on' : '')); var i = E('i'); i.appendChild(svgIcon(GP.star)); li.appendChild(i); li.appendChild(E('span', '', b.label + (b.earned ? '' : ' (locked)'))); ml.appendChild(li); });
    var st2 = C.noSpendStreak(state.entries, t); $('streak').textContent = st2 + (st2 === 1 ? ' no-spend day' : ' no-spend days') + ' in a row.';
  }

  // ---------- FEED ----------
  function fillCatSelect() { var sel = $('q-category'); clear(sel); var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a); [['Money in', C.IN_CATS], ['Money out', C.OUT_CATS]].forEach(function (g) { var og = E('optgroup'); og.label = g[0]; g[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); }); }
  function syncFilters() {
    $('q-search').value = filters.q; $('q-category').value = filters.category; $('q-from').value = filters.from; $('q-to').value = filters.to;
    document.querySelectorAll('#q-type-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === filters.type)); });
    document.querySelectorAll('.chip[data-preset]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === filters.preset)); });
    limit = 30; renderFeed();
  }
  function setFilters(o) { filters = { preset: '', q: '', type: 'all', category: 'all', from: '', to: '' }; for (var k in o) filters[k] = o[k]; if (filters.from || filters.category !== 'all') $('more-f').open = true; syncFilters(); $('feed').scrollIntoView(); }
  function readFilters() {
    filters.q = $('q-search').value; filters.category = $('q-category').value; filters.from = $('q-from').value; filters.to = $('q-to').value; filters.preset = '';
    var t = today(); if (!filters.from && !filters.to) filters.preset = 'all'; else if (filters.from === C.lastNDays(7, t).from && filters.to === t) filters.preset = 'week'; else if (filters.from === C.monthRange(t, 0).from && filters.to === C.monthRange(t, 0).to) filters.preset = 'month';
    document.querySelectorAll('.chip[data-preset]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === filters.preset)); });
    limit = 30; renderFeed();
  }
  function renderFeed() {
    var f = { q: filters.q, type: filters.type, category: filters.category, from: filters.from, to: filters.to }, t = today(), y = C.addDays(t, -1);
    var v = C.validateFilter(f); $('err-filter').textContent = v.errors.range || v.errors.from || v.errors.to || ''; if (!v.ok) { f.from = ''; f.to = ''; }
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), ul = $('history'); clear(ul);
    var inP = 0, outP = 0, svP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else if (C.isSaving(e)) svP += e.amountPaise; else outP += e.amountPaise; });
    $('h-feed').textContent = !state.entries.length ? 'Nothing here yet.' : rows.length + (rows.length === 1 ? ' entry' : ' entries') + (rows.length !== state.entries.length ? ' match.' : ', newest first.');
    $('s-feed').textContent = state.entries.length ? 'Tap an entry to edit or delete it. Deleting can be undone.' : 'Tap Add to log your first entry.';
    var sl = $('f-sum'); clear(sl);
    if (state.entries.length) {
      var tot = inP + outP + svP, sb = E('div', 'stackbar'); [[inP, 'var(--pos)', 'In'], [outP, '#ff7a45', 'Spent'], [svP, '#8b6dff', 'Saved']].forEach(function (p) { if (p[0] > 0 && tot > 0) { var sp = E('span'); sp.style.width = p[0] * 100 / tot + '%'; sp.style.background = p[1]; sp.setAttribute('data-tip', p[2] + ': ' + inr(p[0])); sb.appendChild(sp); } });
      sl.appendChild(sb); var line = E('div'); [['In ', inP], ['  ·  Spent ', outP], ['  ·  Saved ', svP]].forEach(function (p) { line.appendChild(document.createTextNode(p[0])); line.appendChild(E('b', '', inr(p[1]))); }); sl.appendChild(line);
    }
    if (!state.entries.length) return; if (!rows.length) { ul.appendChild(E('li', 'empty', 'No entries match these filters. Try clearing them.')); return; }
    var goalName = {}; state.goals.forEach(function (g) { goalName[g.id] = g.name; }); var cur = null;
    rows.slice(0, limit).forEach(function (e) {
      if (e.date !== cur) { cur = e.date; var net = 0; rows.forEach(function (x) { if (x.date === cur) net += x.type === 'in' ? x.amountPaise : -x.amountPaise; }); var dh = E('li', 'day'); dh.appendChild(E('span', '', cur === t ? 'Today' : cur === y ? 'Yesterday' : dlabel(cur))); dh.appendChild(E('span', '', 'Net ' + (net >= 0 ? '+' : '−') + inr(Math.abs(net)))); ul.appendChild(dh); }
      var cat = catOf(e.category), li = E('li', 'entry' + (e.id === editingId ? ' editing' : '')), open = expanded === e.id;
      var b = E('button', 'e-main'); b.type = 'button'; b.setAttribute('aria-expanded', String(open));
      b.appendChild(gl(e.category)); var tx = E('div', 'e-t'); tx.appendChild(E('b', '', plain(cat.label) + (e.goalId && goalName[e.goalId] ? ' → ' + goalName[e.goalId] : ''))); if (e.note) tx.appendChild(E('small', '', e.note)); b.appendChild(tx);
      b.appendChild(E('span', 'e-a ' + (e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out'), (e.type === 'in' ? '+' : '−') + inr(e.amountPaise)));
      b.addEventListener('click', function () { expanded = open ? null : e.id; renderFeed(); }); li.appendChild(b);
      if (open) {
        var lab = plain(cat.label) + ' ' + inr(e.amountPaise) + ' on ' + C.formatDate(e.date, t), ac = E('div', 'e-acts');
        var ed = E('button', 'btn sm', 'Edit'); ed.type = 'button'; ed.setAttribute('aria-label', 'Edit ' + lab); ed.addEventListener('click', function () { openEntry(e.id); });
        var de = E('button', 'btn sm danger', 'Delete'); de.type = 'button'; de.setAttribute('aria-label', 'Delete ' + lab); de.addEventListener('click', function () { expanded = null; mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== e.id; }); }, 'Entry deleted.'); });
        ac.appendChild(ed); ac.appendChild(de); li.appendChild(ac);
      }
      ul.appendChild(li);
    });
    if (rows.length > limit) { var m = E('li', 'more'); var mb = E('button', 'btn', 'Show 30 more (' + (rows.length - limit) + ' left)'); mb.type = 'button'; mb.addEventListener('click', function () { limit += 30; renderFeed(); }); m.appendChild(mb); ul.appendChild(m); }
  }

  // ---------- entry sheet ----------
  function openSheet(id, focusId) { lastFocus = document.activeElement; $(id).hidden = false; document.body.classList.add('noscroll'); setTimeout(function () { var f = $(focusId); if (f) f.focus(); }, 30); }
  function closeSheets() { ['scrim-entry', 'scrim-goal'].forEach(function (i) { $(i).hidden = true; }); document.body.classList.remove('noscroll'); editingId = null; editingGoalId = null; if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } } renderFeed(); }
  function setErr(id, msg, fid) { var p = $(id); if (p) p.textContent = msg || ''; var f = fid && $(fid); if (f) { if (msg) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid'); } }
  function curCat() { var c = document.querySelector('input[name=cat]:checked'); return c ? c.value : ''; }
  function setType(t, sel) { entryType = t; document.querySelectorAll('#type-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === t)); }); fillCats(t, sel); }
  function fillCats(type, sel) {
    var row = $('cat-row'); clear(row);
    (type === 'in' ? C.IN_CATS : C.OUT_CATS).forEach(function (c) {
      var w = E('div', 'cb'); var i = E('input'); i.type = 'radio'; i.name = 'cat'; i.id = 'cat-' + c.id; i.value = c.id; if (c.id === sel) i.checked = true;
      var l = E('label'); l.setAttribute('for', i.id); l.style.setProperty('--gc', 'var(--c-' + c.id + ')'); l.appendChild(gl(c.id)); l.appendChild(E('span', '', plain(c.label).replace('Savings', 'Saving').replace('Books & stationery', 'Books').replace('Food & snacks', 'Food').replace('Mobile recharge', 'Recharge').replace('Entertainment', 'Fun')));
      w.appendChild(i); w.appendChild(l); row.appendChild(w); i.addEventListener('change', toggleGoal);
    });
    toggleGoal();
  }
  function toggleGoal() { $('goal-field').hidden = !(entryType === 'out' && curCat() === 'savings'); }
  function fillGoalSelect(val) { var sel = $('f-goal'); clear(sel); if (!state.goals.length) { var n = E('option', '', 'No goals yet. Add one in Goals'); n.value = ''; sel.appendChild(n); return; } var ph = E('option', '', 'Choose a goal'); ph.value = ''; sel.appendChild(ph); state.goals.forEach(function (g) { var o = E('option', '', g.name); o.value = g.id; sel.appendChild(o); }); sel.value = val || ''; }
  function clearEntryErrors() { [['err-amount', 'f-amount'], ['err-category'], ['err-goalId', 'f-goal'], ['err-date', 'f-date'], ['err-note', 'f-note']].forEach(function (p) { setErr(p[0], '', p[1]); }); }
  function openEntry(id, opts) {
    opts = opts || {}; editingId = id || null; var e = id ? state.entries.filter(function (x) { return x.id === id; })[0] : null;
    $('entry-form').reset(); clearEntryErrors(); setType(e ? e.type : 'out', e ? e.category : opts.savingsFor ? 'savings' : ''); fillGoalSelect(e ? e.goalId : opts.savingsFor);
    $('f-date').max = today(); $('f-date').value = e ? e.date : today(); $('f-amount').value = e ? String(e.amountPaise / 100) : ''; $('f-note').value = e ? e.note || '' : '';
    $('entry-title').textContent = e ? 'Edit entry' : 'New entry'; $('entry-submit').textContent = e ? 'Save changes' : 'Save entry'; toggleGoal(); openSheet('scrim-entry', 'f-amount');
  }
  function keypad() {
    var kp = $('keypad'); clear(kp);
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].forEach(function (k) {
      var b = E('button', k === '.' || k === 'del' ? 'fn' : '', k === 'del' ? 'Delete' : k); b.type = 'button'; if (k === 'del') b.setAttribute('aria-label', 'Delete last digit'); if (k === '.') b.setAttribute('aria-label', 'Decimal point');
      b.addEventListener('click', function () {
        var inp = $('f-amount'), v = inp.value;
        if (k === 'del') v = v.slice(0, -1);
        else if (k === '.') { if (v.indexOf('.') === -1) v = (v || '0') + '.'; }
        else if (!(v.indexOf('.') !== -1 && v.split('.')[1].length >= 2) && v.length < 10) v = (v === '0' ? '' : v) + k;
        inp.value = v; setErr('err-amount', '', 'f-amount');
      });
      kp.appendChild(b);
    });
  }
  function submitEntry(ev) {
    ev.preventDefault();
    var r = C.validateEntry({ date: $('f-date').value, type: entryType, category: curCat(), goalId: $('f-goal').value, amount: $('f-amount').value, note: $('f-note').value }, today(), state.goals);
    clearEntryErrors();
    if (!r.ok) { var map = { amount: ['err-amount', 'f-amount'], category: ['err-category'], goalId: ['err-goalId', 'f-goal'], date: ['err-date', 'f-date'], note: ['err-note', 'f-note'], type: ['err-category'] }, first = null; Object.keys(r.errors).forEach(function (k) { var m = map[k]; if (!m) return; setErr(m[0], r.errors[k], m[1]); if (!first && m[1]) first = $(m[1]); }); if (first) first.focus(); return; }
    var v = r.value, was = editingId;
    mutate(function (s) {
      var now = Date.now();
      if (was) { var x = s.entries.filter(function (q) { return q.id === was; })[0]; if (!x) return; x.date = v.date; x.type = v.type; x.category = v.category; x.amountPaise = v.amountPaise; x.note = v.note; x.updatedAt = now; if (v.goalId) x.goalId = v.goalId; else delete x.goalId; }
      else { var n = { id: C.newId(), date: v.date, type: v.type, category: v.category, amountPaise: v.amountPaise, note: v.note, createdAt: now, updatedAt: now }; if (v.goalId) n.goalId = v.goalId; s.entries.push(n); }
    });
    expanded = null; closeSheets(); toast(was ? 'Entry updated.' : 'Entry added.');
  }
  function openGoal(id) {
    editingGoalId = id || null; var g = id ? state.goals.filter(function (x) { return x.id === id; })[0] : null; $('goal-form').reset();
    ['g-name', 'g-target', 'g-deadline'].forEach(function (f) { setErr('err-' + f, '', f); }); $('g-deadline').min = C.addDays(today(), 1);
    if (g) { $('g-name').value = g.name; $('g-target').value = String(g.targetPaise / 100); $('g-deadline').value = g.deadline; }
    $('goal-title').textContent = g ? 'Edit goal' : 'New goal'; $('goal-submit').textContent = g ? 'Save changes' : 'Save goal'; openSheet('scrim-goal', 'g-name');
  }
  function submitGoal(ev) {
    ev.preventDefault(); var r = C.validateGoal({ name: $('g-name').value, target: $('g-target').value, deadline: $('g-deadline').value }, today());
    ['g-name', 'g-target', 'g-deadline'].forEach(function (f) { setErr('err-' + f, '', f); });
    if (!r.ok) { var map = { name: 'g-name', target: 'g-target', deadline: 'g-deadline' }, first = null; Object.keys(r.errors).forEach(function (k) { setErr('err-' + map[k], r.errors[k], map[k]); if (!first) first = $(map[k]); }); if (first) first.focus(); return; }
    var v = r.value, was = editingGoalId;
    mutate(function (s) { if (was) { var g = s.goals.filter(function (x) { return x.id === was; })[0]; if (g) { g.name = v.name; g.targetPaise = v.targetPaise; g.deadline = v.deadline; } } else s.goals.push({ id: C.newId(), name: v.name, targetPaise: v.targetPaise, deadline: v.deadline, createdAt: Date.now() }); });
    closeSheets(); toast(was ? 'Goal updated.' : 'Goal added.');
  }
  function deleteGoal(id) {
    var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
    if (n && !window.confirm('Delete this goal? Its ' + n + ' savings ' + (n === 1 ? 'entry' : 'entries') + ' will be removed and the money returns to your balance. (You can undo right after.)')) return;
    mutate(function (s) { s.goals = s.goals.filter(function (g) { return g.id !== id; }); s.entries = s.entries.filter(function (e) { return e.goalId !== id; }); }, 'Goal deleted.');
  }

  function render() {
    $('banner-storage').hidden = ST.isOk();
    $('banner-sample').hidden = !(state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (g) { return g.sample; }));
    renderNow(); renderFlow(); renderWhere(); renderGoals(); renderFeed();
  }

  function init() {
    var loaded = ST.load(); if (loaded.state) state = loaded.state; else { state = window.MW.sample.build(today()); ST.save(state); }
    fillCatSelect(); keypad();
    $('btn-add').addEventListener('click', function () { openEntry(); });
    document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeSheets); });
    ['scrim-entry', 'scrim-goal'].forEach(function (id) { $(id).addEventListener('mousedown', function (ev) { if (ev.target === $(id)) closeSheets(); }); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { if (!$('scrim-entry').hidden || !$('scrim-goal').hidden) closeSheets(); else $('menu').open = false; }
      if (ev.key === 'Tab') {
        var open = !$('scrim-entry').hidden ? $('scrim-entry') : !$('scrim-goal').hidden ? $('scrim-goal') : null; if (!open) return;
        var f = Array.prototype.filter.call(open.querySelectorAll('button, input:not([type=radio]), select, input[type=radio]:checked'), function (x) { return !x.closest('[hidden]') && !x.disabled; });
        if (!f.length) return; var a = f[0], z = f[f.length - 1];
        if (ev.shiftKey && document.activeElement === a) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && document.activeElement === z) { ev.preventDefault(); a.focus(); }
      }
    });
    document.querySelectorAll('#type-seg button').forEach(function (b) { b.addEventListener('click', function () { setType(b.getAttribute('data-t'), ''); setErr('err-category', ''); }); });
    $('entry-form').addEventListener('submit', submitEntry); $('goal-form').addEventListener('submit', submitGoal);
    $('d-today').addEventListener('click', function () { $('f-date').value = today(); }); $('d-yday').addEventListener('click', function () { $('f-date').value = C.addDays(today(), -1); });
    $('btn-goal-new').addEventListener('click', function () { openGoal(); });
    $('budget-form').addEventListener('submit', function (ev) { ev.preventDefault(); var r = C.validateBudget($('b-amount').value); setErr('err-budget', r.ok ? '' : r.error, 'b-amount'); if (!r.ok) return; mutate(function (s) { s.budget = { monthlyPaise: r.paise }; }); $('b-amount').value = ''; toast('Budget set.'); });
    $('budget-clear').addEventListener('click', function () { mutate(function (s) { s.budget = null; }); toast('Budget removed.'); });
    ['q-search', 'q-category', 'q-from', 'q-to'].forEach(function (id) { $(id).addEventListener('input', readFilters); if (id !== 'q-search') $(id).addEventListener('change', readFilters); });
    document.querySelectorAll('#q-type-seg button').forEach(function (b) { b.addEventListener('click', function () { filters.type = b.getAttribute('data-t'); syncFilters(); }); });
    document.querySelectorAll('.chip[data-preset]').forEach(function (b) { b.addEventListener('click', function () { var p = b.getAttribute('data-preset'), t = today(); filters.preset = p; if (p === 'week') { var w = C.lastNDays(7, t); filters.from = w.from; filters.to = w.to; } else if (p === 'month') { var m = C.monthRange(t, 0); filters.from = m.from; filters.to = m.to; } else { filters.from = ''; filters.to = ''; } syncFilters(); }); });
    $('filter-clear').addEventListener('click', function () { filters = { preset: 'all', q: '', type: 'all', category: 'all', from: '', to: '' }; syncFilters(); });
    $('bubbles').addEventListener('click', function (ev) { var d = ev.target.getAttribute && ev.target.getAttribute('data-day'); if (!d) return; var rd = $('bubble-read'); clear(rd); rd.appendChild(document.createTextNode(ev.target.getAttribute('data-tip') + '. ')); var b = E('button', 'pill', 'Show in Feed'); b.type = 'button'; b.addEventListener('click', function () { setFilters({ from: d, to: d }); }); rd.appendChild(b); });
    $('m-sample').addEventListener('click', function () { $('menu').open = false; var smp = window.MW.sample.build(today()); mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }).concat(smp.entries); s.goals = s.goals.filter(function (g) { return !g.sample; }).concat(smp.goals); if (!s.budget) s.budget = smp.budget; }); toast('Sample data loaded.'); });
    $('m-export').addEventListener('click', function () { $('menu').open = false; var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); });
    $('m-import').addEventListener('click', function () { $('menu').open = false; $('file-import').click(); });
    $('m-reset').addEventListener('click', function () { $('menu').open = false; if (!window.confirm('Delete ALL entries, goals and budget from this browser? This cannot be undone.')) return; mutate(function (s) { s.entries = []; s.goals = []; s.budget = null; }); toast('All data cleared.'); });
    $('btn-clear-sample').addEventListener('click', function () { mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); }, 'Sample data cleared.'); });
    $('file-import').addEventListener('change', function (ev) { var f = ev.target.files && ev.target.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { var r = ST.importJSON(String(rd.result)); if (!r.ok) { toast(r.error); return; } if (!window.confirm('Replace the data in this browser with the backup (' + r.state.entries.length + ' entries)?')) return; mutate(function (s) { s.entries = r.state.entries; s.goals = r.state.goals; s.budget = r.state.budget; }); toast('Backup imported.'); }; rd.readAsText(f); ev.target.value = ''; });
    document.addEventListener('click', function (ev) { if (!$('menu').contains(ev.target)) $('menu').open = false; });
    var tip = $('tip');
    function showTip(t, x, y) { tip.textContent = t.getAttribute('data-tip'); tip.hidden = false; var w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8) + 'px'; var top = y - h - 14; tip.style.top = (top < 8 ? y + 20 : top) + 'px'; }
    document.addEventListener('pointerover', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t && ev.pointerType === 'mouse') showTip(t, ev.clientX, ev.clientY); });
    document.addEventListener('pointermove', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t && ev.pointerType === 'mouse') showTip(t, ev.clientX, ev.clientY); else tip.hidden = true; });
    document.addEventListener('pointerout', function () { tip.hidden = true; });
    window.addEventListener('scroll', function () { tip.hidden = true; }, { passive: true });
    // dock follows the scroll position
    var links = {}; document.querySelectorAll('.dock a').forEach(function (a) { links[a.getAttribute('data-s')] = a; });
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { for (var k in links) links[k].removeAttribute('aria-current'); links[en.target.id].setAttribute('aria-current', 'true'); } }); }, { rootMargin: '-35% 0px -60% 0px' }); document.querySelectorAll('.scene').forEach(function (s) { io.observe(s); }); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) render(); });
    ST.onExternalChange(function (st) { state = st; render(); });
    syncFilters(); render();
  }
  init();
})();
