/* MoneyWise v2: visual dashboard. Shares core/storage/sample with the classic view (same localStorage key). */
(function () {
  'use strict';
  var C = window.MW.core, ST = window.MW.storage;
  var NS = 'http://www.w3.org/2000/svg';
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var ROUTES = { overview: 'Overview', trends: 'Trends', goals: 'Goals', activity: 'Activity' };

  function $(id) { return document.getElementById(id); }
  function E(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function S(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function today() { return C.todayISO(); }
  function inr(p) { return C.formatINR(p); }
  function short(p) { var r = Math.round(p / 100); var a = Math.abs(r); var s = a >= 100000 ? (a / 100000).toFixed(a % 100000 ? 1 : 0) + 'L' : a >= 1000 ? (a / 1000).toFixed(a % 1000 ? 1 : 0) + 'k' : String(a); return (r < 0 ? '-' : '') + '₹' + s; }
  function dlabel(d) { return WD[C.parseISO(d).getDay()] + ' ' + C.formatDate(d, today()); }
  function icon(id, cls) { var s = S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); if (cls) s.setAttribute('class', cls); var u = S('use', { href: '#' + id }); s.appendChild(u); return s; }
  function tipRect(x, y, w, h, tip, extra) { var a = { x: x, y: y, width: w, height: h, fill: 'transparent', 'data-tip': tip }; for (var k in (extra || {})) a[k] = extra[k]; return S('rect', a); }
  function empty(msg) { return E('p', 'empty', msg); }

  var state, P = 30, route = 'overview', editingId = null, editingGoalId = null, limit = 30, lastFocus = null;
  var filters = { preset: 'all', q: '', type: 'all', category: 'all', from: '', to: '' };

  // ---------- state ----------
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function persist() { return ST.save(state); }
  function mutate(fn, undoMsg) {
    var prev = clone(state); fn(state); persist(); render();
    if (undoMsg) toast(undoMsg, 'Undo', function () { state = prev; persist(); render(); });
  }
  var toastTimer;
  function toast(msg, label, fn) {
    var t = $('toast'), a = $('toast-action');
    $('toast-msg').textContent = msg; a.hidden = !label; a.textContent = label || '';
    a.onclick = function () { t.hidden = true; if (fn) fn(); };
    t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, label ? 7000 : 3000);
  }

  // ---------- derived data ----------
  function range() { return C.lastNDays(P, today()); }
  function prevRange() { var r = range(); return { from: C.addDays(r.from, -P), to: C.addDays(r.from, -1) }; }
  function sumBy(entries, r, pred) { var s = 0; entries.forEach(function (e) { if (e.date >= r.from && e.date <= r.to && pred(e)) s += e.amountPaise; }); return s; }
  function inPred(e) { return e.type === 'in'; }
  function savePred(e) { return C.isSaving(e); }
  function spendPred(e) { return C.isSpend(e); }
  function balanceSeries(r) {
    var days = []; for (var d = r.from; d <= r.to; d = C.addDays(d, 1)) days.push({ date: d, bal: 0, spent: 0, delta: 0 });
    var base = 0, idx = {}; days.forEach(function (x, i) { idx[x.date] = i; });
    state.entries.forEach(function (e) {
      var v = e.type === 'in' ? e.amountPaise : -e.amountPaise;
      if (e.date < r.from) base += v; else if (idx[e.date] !== undefined) { days[idx[e.date]].delta += v; if (C.isSpend(e)) days[idx[e.date]].spent += e.amountPaise; }
    });
    var run = base; days.forEach(function (x) { run += x.delta; x.bal = run; });
    return { days: days, start: base };
  }
  function pctChange(cur, prev) { if (!prev) return cur ? null : 0; return Math.round((cur - prev) * 100 / prev); }

  // ---------- chart helpers ----------
  function spark(values, color) {
    var W = 100, H = 28, max = Math.max.apply(null, values.concat([1]));
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'spark', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
    var n = values.length, pts = values.map(function (v, i) { return [n === 1 ? W / 2 : i * W / (n - 1), H - 2 - (v / max) * (H - 5)]; });
    var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L');
    s.appendChild(S('path', { d: d + ' L' + W + ' ' + H + ' L0 ' + H + 'Z', fill: color, opacity: '.18' }));
    s.appendChild(S('path', { d: d, fill: 'none', stroke: color, 'stroke-width': '1.8', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
    return s;
  }
  function ring(pct, color, size, label, sub) {
    var s = S('svg', { viewBox: '0 0 42 42', class: 'ring', width: size, height: size, role: 'img', 'aria-label': label });
    s.appendChild(S('circle', { cx: 21, cy: 21, r: 16, fill: 'none', 'stroke-width': 5, class: 'ring-bg' }));
    if (pct > 0) { var c = S('circle', { cx: 21, cy: 21, r: 16, fill: 'none', 'stroke-width': 5, pathLength: 100, 'stroke-dasharray': Math.min(pct, 100) + ' 100', 'stroke-linecap': 'round', transform: 'rotate(-90 21 21)' }); c.style.stroke = color; s.appendChild(c); }
    var t = S('text', { x: 21, y: sub ? 20.5 : 24, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 800, class: 'num' }); t.textContent = Math.floor(pct) + '%'; s.appendChild(t);
    if (sub) { var t2 = S('text', { x: 21, y: 28, 'text-anchor': 'middle', 'font-size': 4.6, opacity: '.7' }); t2.textContent = sub; s.appendChild(t2); }
    return s;
  }

  // ---------- OVERVIEW ----------
  function renderAlerts() {
    var box = $('alerts'); clear(box);
    var L = { info: 'Info', warn: 'Heads up', good: 'Good news' }, I = { info: 'i-info', warn: 'i-warn', good: 'i-good' };
    C.buildAlerts(state, today()).forEach(function (a) {
      var c = E('div', 'chipcard ' + a.level); c.setAttribute('role', 'listitem');
      var ic = S('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }); ic.appendChild(S('use', { href: '#' + I[a.level] })); c.appendChild(ic);
      var b = E('div'); var t = E('div', 't'); t.appendChild(E('span', 'sr', L[a.level] + ': ')); t.appendChild(document.createTextNode(a.text)); b.appendChild(t);
      if (a.detail) b.appendChild(E('div', 'd', a.detail));
      c.appendChild(b); box.appendChild(c);
    });
  }
  function renderBalance() {
    var t = C.totals(state.entries);
    $('o-balance').textContent = inr(t.balancePaise);
    $('o-balance').classList.toggle('neg', t.balancePaise < 0);
    var base = Math.max(t.inPaise, t.spentPaise + t.savedPaise), left = Math.max(t.balancePaise, 0);
    var f = $('o-flow'); clear(f);
    [['f-out', t.spentPaise, 'Spent'], ['f-sv', t.savedPaise, 'Saved to goals'], ['f-left', left, 'Left']].forEach(function (p) {
      if (p[1] > 0 && base > 0) { var s = E('span', p[0]); s.style.width = (p[1] * 100 / base) + '%'; s.setAttribute('data-tip', p[2] + ': ' + inr(p[1])); f.appendChild(s); }
    });
    f.setAttribute('aria-label', base ? 'Of ' + inr(base) + ': spent ' + inr(t.spentPaise) + ', saved ' + inr(t.savedPaise) + ', left ' + inr(left) : 'No money recorded yet');
    var k = $('o-flowkey'); clear(k);
    [['in', 'Received', t.inPaise], ['out', 'Spent', t.spentPaise], ['sv', 'Saved to goals', t.savedPaise]].forEach(function (p) {
      var d = E('div', p[0]); d.appendChild(E('dt', '', p[1])); d.appendChild(E('dd', 'num', inr(p[2]))); k.appendChild(d);
    });
  }
  function renderKpis() {
    var r = range(), pr = prevRange(), box = $('o-kpis'); clear(box);
    var series = balanceSeries(r).days;
    var spent = sumBy(state.entries, r, spendPred), pspent = sumBy(state.entries, pr, spendPred);
    var inc = sumBy(state.entries, r, inPred), pinc = sumBy(state.entries, pr, inPred);
    var sav = sumBy(state.entries, r, savePred), psav = sumBy(state.entries, pr, savePred);
    var perDay = Math.round(spent / P);
    function delta(cur, prev, upGood) {
      var pc = pctChange(cur, prev), el = E('span', 'delta');
      if (pc === null) { el.textContent = 'new vs previous ' + P + ' days'; return el; }
      if (pc === 0) { el.textContent = 'same as previous ' + P + ' days'; return el; }
      var good = upGood ? pc > 0 : pc < 0;
      el.className = 'delta ' + (good ? 'good' : 'bad');
      el.textContent = (pc > 0 ? 'Up ' : 'Down ') + Math.abs(pc) + '% vs previous ' + P + ' days';
      return el;
    }
    var defs = [
      ['Spent', inr(spent), delta(spent, pspent, false), series.map(function (d) { return d.spent; }), 'var(--out)'],
      ['Per day', inr(perDay), E('span', 'delta', 'average over ' + P + ' days'), series.map(function (d) { return d.spent; }), 'var(--pen)'],
      ['Money in', inr(inc), delta(inc, pinc, true), (function () { var m = {}; state.entries.forEach(function (e) { if (e.type === 'in') m[e.date] = (m[e.date] || 0) + e.amountPaise; }); return series.map(function (d) { return m[d.date] || 0; }); })(), 'var(--in)'],
      ['Saved', inr(sav), delta(sav, psav, true), (function () { var m = {}; state.entries.forEach(function (e) { if (C.isSaving(e)) m[e.date] = (m[e.date] || 0) + e.amountPaise; }); return series.map(function (d) { return m[d.date] || 0; }); })(), 'var(--save)']
    ];
    defs.forEach(function (d) {
      var k = E('div', 'kpi'); k.appendChild(E('div', 'kl', d[0] + ' · ' + P + 'D')); k.appendChild(E('div', 'kv num', d[1])); k.appendChild(d[2]); k.appendChild(spark(d[3], d[4])); box.appendChild(k);
    });
  }
  function renderTrend() {
    var r = range(), box = $('o-trend'); clear(box);
    var ser = balanceSeries(r).days;
    $('o-trend-sub').textContent = C.formatDate(r.from, today()) + ' to today';
    if (!state.entries.length) { box.appendChild(empty('Add entries to see your balance over time.')); return; }
    var W = 420, H = 210, L = 46, R = 8, T = 12, B = 26, n = ser.length;
    var vals = ser.map(function (d) { return d.bal; }), mn = Math.min.apply(null, vals.concat([0])), mx = Math.max.apply(null, vals.concat([1]));
    var span = mx - mn || 1;
    function X(i) { return L + (n === 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)); }
    function Y(v) { return T + (mx - v) * (H - T - B) / span; }
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Balance from ' + inr(ser[0].bal) + ' to ' + inr(ser[n - 1].bal) + ' over the last ' + P + ' days' });
    [0, .5, 1].forEach(function (f) {
      var v = mn + span * f, y = Y(v);
      s.appendChild(S('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid-l', 'stroke-dasharray': '2 4' }));
      var t = S('text', { x: L - 6, y: y + 3.5, 'text-anchor': 'end', 'font-size': 12.5, class: 'axis num' }); t.textContent = short(v); s.appendChild(t);
    });
    if (mn < 0) s.appendChild(S('line', { x1: L, x2: W - R, y1: Y(0), y2: Y(0), class: 'zero-l' }));
    var pts = ser.map(function (d, i) { return X(i).toFixed(1) + ' ' + Y(d.bal).toFixed(1); });
    s.appendChild(S('path', { d: 'M' + pts.join(' L') + ' L' + X(n - 1).toFixed(1) + ' ' + Y(Math.max(mn, 0)).toFixed(1) + ' L' + X(0).toFixed(1) + ' ' + Y(Math.max(mn, 0)).toFixed(1) + 'Z', class: 'area' }));
    s.appendChild(S('path', { d: 'M' + pts.join(' L'), class: 'line', fill: 'none' }));
    s.appendChild(S('circle', { cx: X(n - 1), cy: Y(ser[n - 1].bal), r: 4.5, class: 'dot-end' }));
    [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i, k) {
      var t = S('text', { x: X(i), y: H - 6, 'text-anchor': k === 0 ? 'start' : k === 2 ? 'end' : 'middle', 'font-size': 12.5, class: 'axis' }); t.textContent = i === n - 1 ? 'Today' : C.formatDate(ser[i].date, today()); s.appendChild(t);
    });
    var bw = (W - L - R) / n;
    ser.forEach(function (d, i) { s.appendChild(tipRect(X(i) - bw / 2, T, bw, H - T - B, dlabel(d.date) + ': balance ' + inr(d.bal))); });
    box.appendChild(s);
  }
  function donut(list, total, size) {
    var s = S('svg', { viewBox: '0 0 42 42', class: 'donut', width: size, height: size, role: 'img', 'aria-label': 'Spending by category, total ' + inr(total) });
    s.appendChild(S('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', 'stroke-width': 6, class: 'ring-bg' }));
    var off = 25;
    list.forEach(function (x) {
      var len = x.exact, c = S('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', 'stroke-width': 6, 'stroke-dasharray': Math.max(len - 0.4, 0.1).toFixed(3) + ' ' + (100 - Math.max(len - 0.4, 0.1)).toFixed(3), 'stroke-dashoffset': off.toFixed(3), 'data-tip': x.label + ': ' + inr(x.paise) + ' (' + x.pct + '%)' });
      c.style.stroke = x.color; s.appendChild(c); off -= len;
    });
    var t = S('text', { x: 21, y: 21.5, 'text-anchor': 'middle', 'font-size': 5, 'font-weight': 800, class: 'num' }); t.textContent = short(total); s.appendChild(t);
    var t2 = S('text', { x: 21, y: 26.5, 'text-anchor': 'middle', 'font-size': 2.8, opacity: '.7' }); t2.textContent = 'spent'; s.appendChild(t2);
    return s;
  }
  function openCategory(cat, r) {
    filters = { preset: '', q: '', type: 'all', category: cat, from: r ? r.from : '', to: r ? r.to : '' };
    syncFilters(); go('activity');
  }
  function renderDonut() {
    var box = $('o-donut'); clear(box);
    var r = range(), sp = C.spendByCategory(state.entries.filter(function (e) { return e.date >= r.from && e.date <= r.to; }));
    if (!sp.list.length) { box.appendChild(empty('No spending in the last ' + P + ' days.')); return; }
    var wrap = E('div', 'donut-wrap'); wrap.appendChild(donut(sp.list, sp.totalPaise, 150));
    var ul = E('ul', 'legend');
    sp.list.slice(0, 6).forEach(function (x) {
      var li = E('li'), b = E('button', 'leg-btn'); b.type = 'button'; b.setAttribute('aria-label', x.label + ' ' + x.pct + '%, ' + inr(x.paise) + ', show in activity');
      var sw = E('span', 'sw'); sw.style.background = x.color; b.appendChild(sw); b.appendChild(E('span', 'nm', x.label)); b.appendChild(E('span', 'pc num', x.pct + '%'));
      b.addEventListener('click', function () { openCategory(x.category, r); });
      li.appendChild(b); ul.appendChild(li);
    });
    wrap.appendChild(ul); box.appendChild(wrap);
  }
  function renderHeat() {
    var box = $('o-heat'); clear(box);
    var t = today(), start = C.addDays(t, -83); start = C.addDays(start, -C.parseISO(start).getDay());
    var cols = Math.ceil((C.daysBetween(start, t) + 1) / 7);
    var ds = C.dailySpend(state.entries, start, t), map = {}; var mx = 1;
    ds.forEach(function (d) { map[d.date] = d.paise; if (d.paise > mx) mx = d.paise; });
    var cell = 18, gap = 4, LW = 28, TH = 16, W = LW + cols * (cell + gap), H = TH + 7 * (cell + gap);
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'heat', role: 'img', 'aria-label': 'Daily spending for the last 12 weeks; darker means more spent' });
    [1, 3, 5].forEach(function (r) { var tx = S('text', { x: 0, y: TH + r * (cell + gap) + cell - 5, 'font-size': 11, class: 'axis' }); tx.textContent = WD[r]; s.appendChild(tx); });
    var lastMonth = -1;
    for (var c = 0; c < cols; c++) {
      var wk = C.addDays(start, c * 7), m = C.parseISO(wk).getMonth();
      if (m !== lastMonth) { var mt = S('text', { x: LW + c * (cell + gap), y: 11, 'font-size': 11, class: 'axis' }); mt.textContent = C.formatDate(wk, t).split(' ')[1] || ''; s.appendChild(mt); lastMonth = m; }
      for (var r = 0; r < 7; r++) {
        var d = C.addDays(start, c * 7 + r); if (d > t) continue;
        var v = map[d] || 0, lvl = v === 0 ? 0 : Math.min(4, 1 + Math.floor(v * 4 / (mx + 1)));
        var rc = S('rect', { x: LW + c * (cell + gap), y: TH + r * (cell + gap), width: cell, height: cell, rx: 4, class: 'hc h' + lvl, 'data-tip': dlabel(d) + ': ' + (v ? inr(v) + ' spent' : 'no spending'), 'data-day': d });
        s.appendChild(rc);
      }
    }
    box.appendChild(s);
    var lg = E('div', 'heat-key'); lg.appendChild(E('span', 'small muted', 'Less'));
    for (var i = 0; i <= 4; i++) { var sq = E('i', 'hc h' + i); lg.appendChild(sq); }
    lg.appendChild(E('span', 'small muted', 'More')); box.appendChild(lg);
  }
  function renderGoalsOverview() {
    var box = $('o-goals'); clear(box);
    var sts = C.goalStatuses(state, today());
    if (!sts.length) { box.appendChild(empty('No goal yet.')); var b = E('button', 'btn primary small', 'Set a goal'); b.type = 'button'; b.addEventListener('click', function () { openGoal(); }); box.appendChild(b); return; }
    var row = E('div', 'rings');
    sts.slice(0, 4).forEach(function (s) {
      var a = E('a', 'ring-item'); a.href = '#/goals';
      a.appendChild(ring(s.pctExact, s.state === 'reached' ? 'var(--good-bar)' : 'var(--pen)', 84, s.goal.name + ': ' + s.pct + '% saved'));
      a.appendChild(E('span', 'rn', s.goal.name));
      a.appendChild(E('span', 'rs num', s.state === 'active' ? inr(s.perDayRupees * 100) + '/day' : s.state === 'reached' ? 'Done' : inr(s.neededPaise) + ' left'));
      row.appendChild(a);
    });
    box.appendChild(row);
  }
  function gauge(pct, label) {
    var s = S('svg', { viewBox: '0 0 100 58', class: 'gauge', role: 'img', 'aria-label': label });
    s.appendChild(S('path', { d: 'M10 50 A40 40 0 0 1 90 50', fill: 'none', 'stroke-width': 9, 'stroke-linecap': 'round', pathLength: 100, class: 'ring-bg' }));
    var c = S('path', { d: 'M10 50 A40 40 0 0 1 90 50', fill: 'none', 'stroke-width': 9, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': Math.min(pct, 100) + ' 100' });
    c.style.stroke = pct >= 100 ? 'var(--out)' : pct >= 80 ? 'var(--warn-bar)' : 'var(--in)'; if (pct > 0) s.appendChild(c);
    var t = S('text', { x: 50, y: 46, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 800, class: 'num' }); t.textContent = Math.floor(pct) + '%'; s.appendChild(t);
    return s;
  }
  function renderBudget() {
    var box = $('o-budget'); clear(box); var t = today();
    var wrap = E('div', 'budget-wrap');
    if (state.budget) {
      var used = C.monthSpend(state.entries, t), pct = used * 100 / state.budget.monthlyPaise;
      wrap.appendChild(gauge(pct, 'Budget used: ' + Math.floor(pct) + '%'));
      var d = E('div', 'bd'); d.appendChild(E('div', 'num', inr(used) + ' of ' + inr(state.budget.monthlyPaise))); d.appendChild(E('div', 'small muted', 'spent in ' + C.monthLabel(t))); wrap.appendChild(d);
    } else {
      var d2 = E('div', 'bd'); d2.appendChild(E('p', 'small muted', 'Set a monthly budget to get an early warning.')); var b = E('a', 'btn small', 'Set budget'); b.href = '#/goals'; d2.appendChild(b); wrap.appendChild(d2);
    }
    box.appendChild(wrap);
    var st = C.noSpendStreak(state.entries, t), bs = C.badges(state, t), earned = bs.filter(function (x) { return x.earned; }).length;
    var sk = E('div', 'streak'); sk.appendChild(icon('i-flame')); sk.appendChild(E('span', '', st + (st === 1 ? ' no-spend day' : ' no-spend days') + ' in a row'));
    box.appendChild(sk);
    var dots = E('div', 'bdots'); dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', earned + ' of ' + bs.length + ' badges earned');
    bs.forEach(function (b2) { var i = E('i', b2.earned ? 'on' : ''); i.setAttribute('data-tip', b2.label + (b2.earned ? ' (earned)' : '')); dots.appendChild(i); });
    box.appendChild(dots);
  }

  // ---------- TRENDS ----------
  function renderWeekly() {
    var box = $('t-weekly'), lg = $('t-weekly-legend'); clear(box); clear(lg);
    var t = today(), weeks = [];
    for (var k = 11; k >= 0; k--) weeks.push({ from: C.addDays(t, -(k * 7 + 6)), to: C.addDays(t, -k * 7), by: {}, total: 0 });
    var tot = {};
    state.entries.forEach(function (e) {
      if (!C.isSpend(e)) return;
      weeks.forEach(function (w) { if (e.date >= w.from && e.date <= w.to) { w.by[e.category] = (w.by[e.category] || 0) + e.amountPaise; w.total += e.amountPaise; tot[e.category] = (tot[e.category] || 0) + e.amountPaise; } });
    });
    var order = Object.keys(tot).sort(function (a, b) { return tot[b] - tot[a]; });
    if (!order.length) { box.appendChild(empty('No spending in the last 12 weeks.')); return; }
    var W = 420, H = 210, L = 46, R = 6, T = 12, B = 26, bw = (W - L - R) / 12, mx = Math.max.apply(null, weeks.map(function (w) { return w.total; }).concat([1]));
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Weekly spending by category for the last 12 weeks' });
    [0, .5, 1].forEach(function (f) { var y = T + (1 - f) * (H - T - B); s.appendChild(S('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid-l', 'stroke-dasharray': '2 4' })); var tx = S('text', { x: L - 6, y: y + 3.5, 'text-anchor': 'end', 'font-size': 12.5, class: 'axis num' }); tx.textContent = short(mx * f); s.appendChild(tx); });
    weeks.forEach(function (w, i) {
      var x = L + i * bw + bw * 0.16, ww = bw * 0.68, y = H - B;
      order.forEach(function (cat) {
        var v = w.by[cat]; if (!v) return;
        var h = v * (H - T - B) / mx; y -= h;
        var r = S('rect', { x: x, y: y, width: ww, height: Math.max(h - 0.8, 0.5), rx: 2, 'data-tip': 'Week of ' + C.formatDate(w.from, t) + ' · ' + C.CAT[cat].label + ': ' + inr(v) });
        r.style.fill = C.CAT[cat].color; s.appendChild(r);
      });
      var lt = S('text', { x: x + ww / 2, y: H - 7, 'text-anchor': 'middle', 'font-size': 11.5, class: 'axis' }); lt.textContent = (i === 11 ? 'Now' : (i % 3 === 2 ? C.formatDate(w.from, t).replace(/ \d{4}$/, '') : '')); s.appendChild(lt);
    });
    box.appendChild(s);
    order.forEach(function (cat) { var li = E('li'); var sw = E('i', 'sw'); sw.style.background = C.CAT[cat].color; li.appendChild(sw); li.appendChild(document.createTextNode(C.CAT[cat].label)); lg.appendChild(li); });
  }
  function renderMonths() {
    var box = $('t-months'), lg = $('t-months-legend'); clear(box); clear(lg);
    var t = today(), ms = [];
    for (var k = 5; k >= 0; k--) { var r = C.monthRange(t, -k); ms.push({ r: r, label: C.monthLabel(r.from).slice(0, 3), inP: sumBy(state.entries, r, inPred), out: sumBy(state.entries, r, spendPred), sv: sumBy(state.entries, r, savePred) }); }
    var mx = Math.max.apply(null, ms.map(function (m) { return Math.max(m.inP, m.out, m.sv); }).concat([1]));
    if (!state.entries.length) { box.appendChild(empty('No entries yet.')); return; }
    var W = 320, H = 190, L = 38, R = 4, T = 10, B = 22, gw = (W - L - R) / 6;
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Money in, spent and saved for the last 6 months' });
    [0, .5, 1].forEach(function (f) { var y = T + (1 - f) * (H - T - B); s.appendChild(S('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid-l', 'stroke-dasharray': '2 4' })); var tx = S('text', { x: L - 5, y: y + 3.5, 'text-anchor': 'end', 'font-size': 11.5, class: 'axis num' }); tx.textContent = short(mx * f); s.appendChild(tx); });
    ms.forEach(function (m, i) {
      var bw = gw * 0.24, x0 = L + i * gw + gw * 0.12;
      [[m.inP, 'var(--in)', 'Money in'], [m.out, 'var(--out)', 'Spent'], [m.sv, 'var(--pen)', 'Saved']].forEach(function (b, j) {
        var h = b[0] * (H - T - B) / mx; if (!b[0]) return;
        var r = S('rect', { x: x0 + j * (bw + 1), y: H - B - h, width: bw, height: Math.max(h, 1.5), rx: 2, 'data-tip': m.label + ' · ' + b[2] + ': ' + inr(b[0]) }); r.style.fill = b[1]; s.appendChild(r);
      });
      var tx = S('text', { x: L + i * gw + gw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 12, class: 'axis', 'font-weight': i === 5 ? 700 : 400 }); tx.textContent = m.label; s.appendChild(tx);
    });
    box.appendChild(s);
    [['Money in', 'var(--in)'], ['Spent', 'var(--out)'], ['Saved', 'var(--pen)']].forEach(function (p) { var li = E('li'); var sw = E('i', 'sw'); sw.style.background = p[1]; li.appendChild(sw); li.appendChild(document.createTextNode(p[0])); lg.appendChild(li); });
  }
  function hbars(box, rows, fmt) {
    var mx = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1]));
    rows.forEach(function (r) {
      var row = E(r.href ? 'button' : 'div', 'hb'); if (r.href) { row.type = 'button'; row.addEventListener('click', r.href); }
      var top = E('div', 'hb-t'); top.appendChild(E('span', 'hb-n', r.label)); top.appendChild(E('span', 'num', fmt ? fmt(r) : inr(r.v)));
      var tr = E('div', 'hb-bar'); var f = E('i'); f.style.width = Math.max(r.v * 100 / mx, 1.5) + '%'; f.style.background = r.color || 'var(--pen)'; tr.appendChild(f);
      row.appendChild(top); row.appendChild(tr); if (r.sub) row.appendChild(E('span', 'small muted', r.sub)); box.appendChild(row);
    });
  }
  function renderWeekday() {
    var box = $('t-weekday'); clear(box); var r = range();
    $('t-wd-sub').textContent = 'average, last ' + P + ' days';
    var sum = [0, 0, 0, 0, 0, 0, 0], cnt = [0, 0, 0, 0, 0, 0, 0];
    C.dailySpend(state.entries, r.from, r.to).forEach(function (d) { var w = C.parseISO(d.date).getDay(); sum[w] += d.paise; cnt[w]++; });
    var avg = sum.map(function (v, i) { return cnt[i] ? v / cnt[i] : 0; }), mx = Math.max.apply(null, avg.concat([1]));
    if (!sum.some(function (v) { return v > 0; })) { box.appendChild(empty('No spending in this period.')); return; }
    var W = 320, H = 170, T = 14, B = 22, bw = 34, gap = (W - 7 * bw) / 8, hi = avg.indexOf(Math.max.apply(null, avg));
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Average spending per weekday; busiest is ' + WD[hi] });
    var order = [1, 2, 3, 4, 5, 6, 0];
    order.forEach(function (w, i) {
      var x = gap + i * (bw + gap), h = avg[w] * (H - T - B) / mx;
      var rc = S('rect', { x: x, y: H - B - h, width: bw, height: Math.max(h, 2), rx: 5, 'data-tip': WD[w] + ': about ' + inr(Math.round(avg[w])) + ' a day' }); rc.style.fill = w === hi ? 'var(--accent)' : 'var(--bar)'; if (w === hi) { rc.style.stroke = 'var(--ink)'; rc.style.strokeWidth = '1.5'; } s.appendChild(rc);
      var v = S('text', { x: x + bw / 2, y: H - B - h - 4, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, class: 'num' }); v.textContent = short(avg[w]); s.appendChild(v);
      var l = S('text', { x: x + bw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 12, class: 'axis', 'font-weight': w === hi ? 800 : 500 }); l.textContent = WD[w]; s.appendChild(l);
    });
    box.appendChild(s);
  }
  function renderCats() {
    var box = $('t-cats'); clear(box); var r = range(), pr = prevRange();
    $('t-cat-sub').textContent = 'last ' + P + ' days';
    var cur = C.spendByCategory(state.entries.filter(function (e) { return e.date >= r.from && e.date <= r.to; }));
    var prev = {}; C.spendByCategory(state.entries.filter(function (e) { return e.date >= pr.from && e.date <= pr.to; })).list.forEach(function (x) { prev[x.category] = x.paise; });
    if (!cur.list.length) { box.appendChild(empty('No spending in this period.')); return; }
    var mx = cur.list[0].paise;
    cur.list.forEach(function (x) {
      var row = E('button', 'cat-row'); row.type = 'button'; row.setAttribute('aria-label', x.label + ' ' + inr(x.paise) + ', open in activity');
      var l = E('div', 'cr-l'); var sw = E('i', 'sw'); sw.style.background = x.color; l.appendChild(sw); l.appendChild(E('span', 'nm', x.label)); row.appendChild(l);
      var bar = E('div', 'hb-bar'); var f = E('i'); f.style.width = Math.max(x.paise * 100 / mx, 2) + '%'; f.style.background = x.color; bar.appendChild(f); row.appendChild(bar);
      row.appendChild(E('span', 'num cr-a', inr(x.paise)));
      var pc = pctChange(x.paise, prev[x.category] || 0), d = E('span', 'delta cr-d');
      if (pc === null) d.textContent = 'New'; else if (pc === 0) d.textContent = 'Same'; else { d.className = 'delta cr-d ' + (pc < 0 ? 'good' : 'bad'); d.textContent = (pc > 0 ? 'Up ' : 'Down ') + Math.abs(pc) + '%'; }
      row.appendChild(d);
      row.addEventListener('click', function () { openCategory(x.category, r); });
      box.appendChild(row);
    });
  }
  function renderTop() {
    var box = $('t-top'); clear(box); var r = range(); $('t-top-sub').textContent = 'last ' + P + ' days';
    var rows = state.entries.filter(function (e) { return C.isSpend(e) && e.date >= r.from && e.date <= r.to; }).sort(function (a, b) { return b.amountPaise - a.amountPaise; }).slice(0, 5);
    if (!rows.length) { box.appendChild(empty('No spending in this period.')); return; }
    hbars(box, rows.map(function (e) { return { label: (e.note || C.CAT[e.category].label), v: e.amountPaise, color: C.CAT[e.category].color, sub: C.CAT[e.category].label + ' · ' + dlabel(e.date) }; }));
  }
  function renderCoach() { var ul = $('t-coach'); clear(ul); C.coachTips(state, today()).forEach(function (t) { ul.appendChild(E('li', '', t)); }); }

  // ---------- GOALS ----------
  function renderGoals() {
    var box = $('g-list'); clear(box);
    var sts = C.goalStatuses(state, today());
    if (!sts.length) { var t = E('div', 'tile center'); t.appendChild(E('p', 'empty', 'No goals yet. Add one and MoneyWise works out how much to save each day.')); box.appendChild(t); }
    sts.forEach(function (s) {
      var g = s.goal, card = E('article', 'tile goal' + (s.state === 'reached' ? ' done' : ''));
      var top = E('div', 'goal-top');
      top.appendChild(ring(s.pctExact, s.state === 'reached' ? 'var(--good-bar)' : 'var(--pen)', 96, g.name + ': ' + s.pct + '% saved', 'saved'));
      var mid = E('div', 'goal-mid'); mid.appendChild(E('h3', '', g.name)); mid.appendChild(E('p', 'muted small', 'by ' + C.formatDate(g.deadline, today()) + (s.state === 'active' ? ' · ' + s.daysLeft + ' days left' : s.state === 'due' ? ' · due today' : s.state === 'overdue' ? ' · overdue' : '')));
      var big = E('p', 'goal-big num', s.state === 'active' ? inr(s.perDayRupees * 100) : s.state === 'reached' ? 'Reached' : inr(s.neededPaise));
      mid.appendChild(big); mid.appendChild(E('p', 'small muted', s.state === 'active' ? 'to save every day' : s.state === 'reached' ? 'Well saved!' : 'still to go'));
      top.appendChild(mid); card.appendChild(top);
      var bar = E('div', 'ms'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', inr(s.savedPaise) + ' of ' + inr(g.targetPaise));
      var f = E('i', 'ms-f'); f.style.width = s.pctExact + '%'; bar.appendChild(f); [25, 50, 75].forEach(function (m) { var k = E('i', 'ms-k'); k.style.left = m + '%'; bar.appendChild(k); }); card.appendChild(bar);
      var ft = E('div', 'ms-l small'); ft.appendChild(E('span', 'num', inr(s.savedPaise) + ' saved')); ft.appendChild(E('span', 'num muted', 'target ' + inr(g.targetPaise))); card.appendChild(ft);
      var acts = E('div', 'row-btns');
      var a1 = E('button', 'btn small primary', 'Add savings'); a1.type = 'button'; a1.setAttribute('aria-label', 'Add savings for ' + g.name); a1.addEventListener('click', function () { openEntry(null, { savingsFor: g.id }); });
      var a2 = E('button', 'btn small', 'Edit'); a2.type = 'button'; a2.setAttribute('aria-label', 'Edit goal ' + g.name); a2.addEventListener('click', function () { openGoal(g.id); });
      var a3 = E('button', 'btn small danger-text', 'Delete'); a3.type = 'button'; a3.setAttribute('aria-label', 'Delete goal ' + g.name); a3.addEventListener('click', function () { deleteGoal(g.id); });
      acts.appendChild(a1); acts.appendChild(a2); acts.appendChild(a3); card.appendChild(acts);
      box.appendChild(card);
    });
    var b = $('g-budget'); clear(b);
    if (state.budget) { var used = C.monthSpend(state.entries, today()), pct = used * 100 / state.budget.monthlyPaise; var w = E('div', 'budget-wrap'); w.appendChild(gauge(pct, 'Budget used: ' + Math.floor(pct) + '%')); var d = E('div', 'bd'); d.appendChild(E('div', 'num', inr(used) + ' of ' + inr(state.budget.monthlyPaise))); d.appendChild(E('div', 'small muted', 'spent in ' + C.monthLabel(today()))); w.appendChild(d); b.appendChild(w); }
    else b.appendChild(E('p', 'muted small', 'Set a monthly spending budget to get a warning before you overspend.'));
    $('budget-clear').hidden = !state.budget;
    var bs = C.badges(state, today()), ul = $('g-badges'); clear(ul);
    $('g-badge-sub').textContent = bs.filter(function (x) { return x.earned; }).length + ' of ' + bs.length;
    bs.forEach(function (x) { ul.appendChild(E('li', 'badge' + (x.earned ? ' on' : ''), x.label)); });
  }

  // ---------- ACTIVITY ----------
  function fillCatSelect() {
    var sel = $('q-category'); clear(sel); var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a);
    [['Money in', C.IN_CATS], ['Money out', C.OUT_CATS]].forEach(function (g) { var og = E('optgroup'); og.label = g[0]; g[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); });
  }
  function syncFilters() {
    $('q-search').value = filters.q; $('q-type').value = filters.type; $('q-category').value = filters.category; $('q-from').value = filters.from; $('q-to').value = filters.to;
    document.querySelectorAll('.chip[data-preset]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === filters.preset)); });
    limit = 30; renderActivity();
  }
  function readFilters() {
    filters.q = $('q-search').value; filters.type = $('q-type').value; filters.category = $('q-category').value; filters.from = $('q-from').value; filters.to = $('q-to').value;
    var t = today(); filters.preset = '';
    if (!filters.from && !filters.to) filters.preset = 'all'; else if (filters.from === C.lastNDays(7, t).from && filters.to === t) filters.preset = 'week'; else if (filters.from === C.monthRange(t, 0).from && filters.to === C.monthRange(t, 0).to) filters.preset = 'month';
    document.querySelectorAll('.chip[data-preset]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === filters.preset)); });
    limit = 30; renderActivity();
  }
  function renderActivity() {
    var f = { q: filters.q, type: filters.type, category: filters.category, from: filters.from, to: filters.to };
    var v = C.validateFilter(f); $('err-filter').textContent = v.errors.range || v.errors.from || v.errors.to || '';
    if (!v.ok) { f.from = ''; f.to = ''; }
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), ul = $('history'); clear(ul);
    var inP = 0, outP = 0, svP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else if (C.isSaving(e)) svP += e.amountPaise; else outP += e.amountPaise; });
    var sum = $('a-sum'); clear(sum);
    if (!state.entries.length) { sum.hidden = true; ul.appendChild(E('li', 'empty', 'No entries yet. Tap Add to log your first one.')); return; }
    sum.hidden = false;
    sum.appendChild(E('p', 'sum-t', 'Showing ' + rows.length + ' of ' + state.entries.length + ' ' + (state.entries.length === 1 ? 'entry' : 'entries') + (rows.length !== state.entries.length ? ' (filtered)' : '')));
    var tot = inP + outP + svP, bar = E('div', 'flow');
    [['f-in', inP, 'In'], ['f-out', outP, 'Spent'], ['f-sv', svP, 'Saved']].forEach(function (p) { if (p[1] > 0 && tot > 0) { var s = E('span', p[0]); s.style.width = p[1] * 100 / tot + '%'; s.setAttribute('data-tip', p[2] + ': ' + inr(p[1])); bar.appendChild(s); } });
    sum.appendChild(bar);
    var key = E('p', 'small num'); key.textContent = 'In ' + inr(inP) + '  ·  Spent ' + inr(outP) + '  ·  Saved ' + inr(svP); sum.appendChild(key);
    if (!rows.length) { ul.appendChild(E('li', 'empty', 'No entries match these filters.')); return; }
    var shown = rows.slice(0, limit), mx = Math.max.apply(null, shown.map(function (e) { return e.amountPaise; }).concat([1]));
    var goalName = {}; state.goals.forEach(function (g) { goalName[g.id] = g.name; });
    var cur = null, t = today(), y = C.addDays(t, -1);
    shown.forEach(function (e) {
      if (e.date !== cur) {
        cur = e.date; var net = 0; rows.forEach(function (x) { if (x.date === cur) net += x.type === 'in' ? x.amountPaise : -x.amountPaise; });
        var dh = E('li', 'day'); dh.appendChild(E('span', '', cur === t ? 'Today' : cur === y ? 'Yesterday' : dlabel(cur))); dh.appendChild(E('span', 'num', 'Net ' + (net >= 0 ? '+' : '−') + inr(Math.abs(net)))); ul.appendChild(dh);
      }
      var cat = C.CAT[e.category] || { label: e.category, color: '#999' };
      var li = E('li', 'entry' + (e.id === editingId ? ' editing' : ''));
      var sw = E('span', 'sw'); sw.style.background = cat.color; sw.setAttribute('aria-hidden', 'true'); li.appendChild(sw);
      var main = E('div', 'main'); main.appendChild(E('div', 'cat', cat.label + (e.goalId && goalName[e.goalId] ? ' → ' + goalName[e.goalId] : ''))); if (e.note) main.appendChild(E('div', 'note', e.note));
      var mb = E('div', 'mbar'); var mf = E('i'); mf.style.width = Math.max(e.amountPaise * 100 / mx, 2) + '%'; mf.style.background = cat.color; mb.appendChild(mf); main.appendChild(mb); li.appendChild(main);
      var cls = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
      li.appendChild(E('div', 'amt num ' + cls, (e.type === 'in' ? '+' : '−') + inr(e.amountPaise)));
      var lab = cat.label + ' ' + inr(e.amountPaise) + ' on ' + C.formatDate(e.date, t), acts = E('div', 'acts');
      var ed = E('button', 'ib'); ed.type = 'button'; ed.setAttribute('aria-label', 'Edit ' + lab); ed.appendChild(icon('i-edit')); ed.addEventListener('click', function () { openEntry(e.id); });
      var de = E('button', 'ib danger-text'); de.type = 'button'; de.setAttribute('aria-label', 'Delete ' + lab); de.appendChild(icon('i-trash')); de.addEventListener('click', function () { mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== e.id; }); }, 'Entry deleted.'); });
      acts.appendChild(ed); acts.appendChild(de); li.appendChild(acts); ul.appendChild(li);
    });
    if (rows.length > shown.length) { var more = E('li', 'more'); var b = E('button', 'btn', 'Show 30 more (' + (rows.length - shown.length) + ' left)'); b.type = 'button'; b.addEventListener('click', function () { limit += 30; renderActivity(); }); more.appendChild(b); ul.appendChild(more); }
  }

  // ---------- sheets ----------
  function openSheet(id, focusId) {
    lastFocus = document.activeElement; var sc = $(id); sc.hidden = false; document.body.classList.add('noscroll');
    setTimeout(function () { var f = $(focusId); if (f) f.focus(); }, 30);
  }
  function closeSheets() {
    ['scrim-entry', 'scrim-goal'].forEach(function (i) { $(i).hidden = true; });
    document.body.classList.remove('noscroll'); editingId = null; editingGoalId = null;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
    renderActivity();
  }
  function setErr(id, msg, fieldId) { var p = $(id); if (p) p.textContent = msg || ''; var f = fieldId && $(fieldId); if (f) { if (msg) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid'); } }
  function curType() { return document.querySelector('input[name=type]:checked').value; }
  function curCat() { var c = document.querySelector('input[name=cat]:checked'); return c ? c.value : ''; }
  function fillCats(type, sel) {
    var g = $('cat-grid'); clear(g);
    (type === 'in' ? C.IN_CATS : C.OUT_CATS).forEach(function (c) {
      var w = E('div', 'cat-tile'); var i = E('input'); i.type = 'radio'; i.name = 'cat'; i.id = 'cat-' + c.id; i.value = c.id; if (c.id === sel) i.checked = true;
      var l = E('label', '', ''); l.setAttribute('for', i.id); var sw = E('i', 'sw'); sw.style.background = c.color; l.appendChild(sw); l.appendChild(E('span', '', c.label.replace(' (for a goal)', '').replace(' (part-time)', '')));
      w.appendChild(i); w.appendChild(l); g.appendChild(w);
      i.addEventListener('change', toggleGoalField);
    });
    toggleGoalField();
  }
  function fillGoalSelect(val) {
    var sel = $('f-goal'); clear(sel);
    if (!state.goals.length) { var n = E('option', '', 'No goals yet - add one in Goals'); n.value = ''; sel.appendChild(n); return; }
    var ph = E('option', '', 'Choose a goal'); ph.value = ''; sel.appendChild(ph);
    state.goals.forEach(function (g) { var o = E('option', '', g.name); o.value = g.id; sel.appendChild(o); }); sel.value = val || '';
  }
  function toggleGoalField() { $('goal-field').hidden = !(curType() === 'out' && curCat() === 'savings'); }
  function clearEntryErrors() { [['err-amount', 'f-amount'], ['err-category'], ['err-goalId', 'f-goal'], ['err-date', 'f-date'], ['err-note', 'f-note']].forEach(function (p) { setErr(p[0], '', p[1]); }); }
  function openEntry(id, opts) {
    opts = opts || {}; editingId = id || null;
    var e = id ? state.entries.filter(function (x) { return x.id === id; })[0] : null;
    $('entry-form').reset(); clearEntryErrors();
    var type = e ? e.type : 'out'; $(type === 'in' ? 'type-in' : 'type-out').checked = true;
    fillCats(type, e ? e.category : opts.savingsFor ? 'savings' : ''); fillGoalSelect(e ? e.goalId : opts.savingsFor);
    $('f-date').max = today(); $('f-date').value = e ? e.date : today();
    $('f-amount').value = e ? String(e.amountPaise / 100) : ''; $('f-note').value = e ? e.note || '' : '';
    $('entry-title').textContent = e ? 'Edit entry' : 'Add an entry'; $('entry-submit').textContent = e ? 'Save changes' : 'Add entry';
    toggleGoalField(); renderQuick(); openSheet('scrim-entry', 'f-amount');
  }
  function renderQuick() {
    var q = $('quick'); clear(q);
    [20, 50, 100, 200, 500].forEach(function (a) { var b = E('button', 'chip', '₹' + a); b.type = 'button'; b.addEventListener('click', function () { $('f-amount').value = String(a); $('f-amount').focus(); }); q.appendChild(b); });
  }
  function submitEntry(ev) {
    ev.preventDefault();
    var r = C.validateEntry({ date: $('f-date').value, type: curType(), category: curCat(), goalId: $('f-goal').value, amount: $('f-amount').value, note: $('f-note').value }, today(), state.goals);
    clearEntryErrors();
    if (!r.ok) {
      var map = { amount: ['err-amount', 'f-amount'], category: ['err-category', null], goalId: ['err-goalId', 'f-goal'], date: ['err-date', 'f-date'], note: ['err-note', 'f-note'], type: ['err-category', null] }, first = null;
      Object.keys(r.errors).forEach(function (k) { var m = map[k]; if (!m) return; setErr(m[0], r.errors[k], m[1]); if (!first && m[1]) first = $(m[1]); });
      if (first) first.focus(); return;
    }
    var v = r.value, was = editingId;
    mutate(function (s) {
      var now = Date.now();
      if (was) { var x = s.entries.filter(function (q) { return q.id === was; })[0]; if (!x) return; x.date = v.date; x.type = v.type; x.category = v.category; x.amountPaise = v.amountPaise; x.note = v.note; x.updatedAt = now; if (v.goalId) x.goalId = v.goalId; else delete x.goalId; }
      else { var n = { id: C.newId(), date: v.date, type: v.type, category: v.category, amountPaise: v.amountPaise, note: v.note, createdAt: now, updatedAt: now }; if (v.goalId) n.goalId = v.goalId; s.entries.push(n); }
    });
    closeSheets(); toast(was ? 'Entry updated.' : 'Entry added.');
  }
  function openGoal(id) {
    editingGoalId = id || null; var g = id ? state.goals.filter(function (x) { return x.id === id; })[0] : null;
    $('goal-form').reset(); ['g-name', 'g-target', 'g-deadline'].forEach(function (f) { setErr('err-' + f, '', f); });
    $('g-deadline').min = C.addDays(today(), 1);
    if (g) { $('g-name').value = g.name; $('g-target').value = String(g.targetPaise / 100); $('g-deadline').value = g.deadline; }
    $('goal-title').textContent = g ? 'Edit goal' : 'New goal'; $('goal-submit').textContent = g ? 'Save changes' : 'Save goal';
    openSheet('scrim-goal', 'g-name');
  }
  function submitGoal(ev) {
    ev.preventDefault();
    var r = C.validateGoal({ name: $('g-name').value, target: $('g-target').value, deadline: $('g-deadline').value }, today());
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

  // ---------- routing and render ----------
  function go(r) { location.hash = '#/' + r; applyRoute(); }
  function applyRoute() {
    var h = (location.hash || '').replace(/^#\/?/, ''); route = ROUTES[h] ? h : 'overview';
    document.querySelectorAll('[data-view]').forEach(function (s) { s.hidden = s.getAttribute('data-view') !== route; });
    document.querySelectorAll('.tabs a').forEach(function (a) { if (a.getAttribute('data-route') === route) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('page-title').textContent = ROUTES[route]; document.title = ROUTES[route] + ' - MoneyWise v2';
    $('period').style.visibility = (route === 'overview' || route === 'trends') ? 'visible' : 'hidden';
    window.scrollTo(0, 0);
  }
  function render() {
    $('banner-storage').hidden = ST.isOk();
    $('banner-sample').hidden = !(state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (g) { return g.sample; }));
    renderAlerts(); renderBalance(); renderKpis(); renderTrend(); renderDonut(); renderHeat(); renderGoalsOverview(); renderBudget();
    renderWeekly(); renderMonths(); renderWeekday(); renderCats(); renderTop(); renderCoach(); renderGoals(); renderActivity();
  }

  // ---------- menu / actions ----------
  function loadSample() {
    var smp = window.MW.sample.build(today());
    mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }).concat(smp.entries); s.goals = s.goals.filter(function (g) { return !g.sample; }).concat(smp.goals); if (!s.budget) s.budget = smp.budget; });
    toast('Sample data loaded.');
  }
  function exportData() {
    var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function init() {
    var loaded = ST.load();
    if (loaded.state) state = loaded.state; else { state = window.MW.sample.build(today()); ST.save(state); }
    fillCatSelect();
    // events
    $('btn-add').addEventListener('click', function () { openEntry(); });
    document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeSheets); });
    ['scrim-entry', 'scrim-goal'].forEach(function (id) { $(id).addEventListener('mousedown', function (ev) { if (ev.target === $(id)) closeSheets(); }); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { if (!$('scrim-entry').hidden || !$('scrim-goal').hidden) closeSheets(); else $('menu').open = false; }
      if (ev.key === 'Tab') {
        var open = !$('scrim-entry').hidden ? $('scrim-entry') : !$('scrim-goal').hidden ? $('scrim-goal') : null; if (!open) return;
        var f = open.querySelectorAll('button:not([hidden]), input:not([type=radio]), select, [tabindex="0"], input[type=radio]:checked'); f = Array.prototype.filter.call(f, function (x) { return !x.closest('[hidden]') && !x.disabled; });
        if (!f.length) return; var first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); } else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
      }
    });
    document.querySelectorAll('input[name=type]').forEach(function (r) { r.addEventListener('change', function () { fillCats(curType(), ''); setErr('err-category', ''); }); });
    $('entry-form').addEventListener('submit', submitEntry);
    $('goal-form').addEventListener('submit', submitGoal);
    $('d-today').addEventListener('click', function () { $('f-date').value = today(); });
    $('d-yday').addEventListener('click', function () { $('f-date').value = C.addDays(today(), -1); });
    $('btn-goal-new').addEventListener('click', function () { openGoal(); });
    $('budget-form').addEventListener('submit', function (ev) { ev.preventDefault(); var r = C.validateBudget($('b-amount').value); setErr('err-budget', r.ok ? '' : r.error, 'b-amount'); if (!r.ok) return; mutate(function (s) { s.budget = { monthlyPaise: r.paise }; }); $('b-amount').value = ''; toast('Budget set.'); });
    $('budget-clear').addEventListener('click', function () { mutate(function (s) { s.budget = null; }); toast('Budget removed.'); });
    document.querySelectorAll('#period button').forEach(function (b) { b.addEventListener('click', function () { P = +b.getAttribute('data-p'); document.querySelectorAll('#period button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); render(); }); });
    ['q-search', 'q-type', 'q-category', 'q-from', 'q-to'].forEach(function (id) { $(id).addEventListener('input', readFilters); $(id).addEventListener('change', readFilters); });
    document.querySelectorAll('.chip[data-preset]').forEach(function (b) { b.addEventListener('click', function () {
      var p = b.getAttribute('data-preset'), t = today(); filters.preset = p;
      if (p === 'week') { var w = C.lastNDays(7, t); filters.from = w.from; filters.to = w.to; } else if (p === 'month') { var m = C.monthRange(t, 0); filters.from = m.from; filters.to = m.to; } else { filters.from = ''; filters.to = ''; }
      syncFilters();
    }); });
    $('filter-clear').addEventListener('click', function () { filters = { preset: 'all', q: '', type: 'all', category: 'all', from: '', to: '' }; syncFilters(); });
    $('o-heat').addEventListener('click', function (ev) { var d = ev.target.getAttribute && ev.target.getAttribute('data-day'); if (d) { filters = { preset: '', q: '', type: 'all', category: 'all', from: d, to: d }; syncFilters(); go('activity'); } });
    $('m-sample').addEventListener('click', function () { $('menu').open = false; loadSample(); });
    $('m-export').addEventListener('click', function () { $('menu').open = false; exportData(); });
    $('m-import').addEventListener('click', function () { $('menu').open = false; $('file-import').click(); });
    $('m-reset').addEventListener('click', function () { $('menu').open = false; if (!window.confirm('Delete ALL entries, goals and budget from this browser? This cannot be undone.')) return; mutate(function (s) { s.entries = []; s.goals = []; s.budget = null; }); toast('All data cleared.'); });
    $('btn-clear-sample').addEventListener('click', function () { mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); }, 'Sample data cleared.'); });
    $('file-import').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0]; if (!f) return; var rd = new FileReader();
      rd.onload = function () { var r = ST.importJSON(String(rd.result)); if (!r.ok) { toast(r.error); return; } if (!window.confirm('Replace the data in this browser with the backup (' + r.state.entries.length + ' entries)?')) return; mutate(function (s) { s.entries = r.state.entries; s.goals = r.state.goals; s.budget = r.state.budget; }); toast('Backup imported.'); };
      rd.readAsText(f); ev.target.value = '';
    });
    document.addEventListener('click', function (ev) { if (!$('menu').contains(ev.target)) $('menu').open = false; });
    // tooltips
    var tip = $('tip');
    function showTip(t, x, y) { tip.textContent = t.getAttribute('data-tip'); tip.hidden = false; var w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8) + 'px'; var top = y - h - 12; tip.style.top = (top < 8 ? y + 18 : top) + 'px'; }
    document.addEventListener('pointerover', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) showTip(t, ev.clientX, ev.clientY); });
    document.addEventListener('pointermove', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) showTip(t, ev.clientX, ev.clientY); else tip.hidden = true; });
    document.addEventListener('pointerout', function (ev) { if (ev.target.closest && ev.target.closest('[data-tip]')) tip.hidden = true; });
    window.addEventListener('scroll', function () { tip.hidden = true; }, { passive: true });
    window.addEventListener('hashchange', applyRoute);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) render(); });
    ST.onExternalChange(function (st) { state = st; render(); });
    applyRoute(); render();
  }
  init();
})();
