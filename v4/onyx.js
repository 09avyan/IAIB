/* MoneyWise Onyx (v4). Quiet money: one balance and its line; the rest waits until it matters.
   Each number lives in one place:
   Home     = balance (and its history on the line), insights (the alerts), goal progress.
   Activity = every entry.  Spending = totals for a period, categories, the last 7 days, tips, milestones. */
(function () {
  'use strict';
  var K, C, $, E, S, clear, inr;
  var span = '30', catP = 'all', series = [], scrubbing = false;
  var SPAN_LABEL = { '7': 'past week', '30': 'past month', '90': 'past 3 months', all: 'all time' };

  function money(p) { return p < 0 ? '−' + inr(-p) : inr(p); }

  // ---------- balance line ----------
  function buildSeries() {
    var st = K.state(), t = K.today(), net = {}, first = t;
    st.entries.forEach(function (e) { net[e.date] = (net[e.date] || 0) + (e.type === 'in' ? e.amountPaise : -e.amountPaise); if (e.date < first) first = e.date; });
    var from = span === 'all' ? first : C.addDays(t, -(parseInt(span, 10) - 1));
    if (span === 'all' && C.daysBetween(from, t) < 6) from = C.addDays(t, -6);
    var bal = 0; st.entries.forEach(function (e) { if (e.date < from) bal += e.type === 'in' ? e.amountPaise : -e.amountPaise; });
    var out = [], n = C.daysBetween(from, t);
    for (var i = 0; i <= n; i++) { var d = C.addDays(from, i); bal += net[d] || 0; out.push({ date: d, paise: bal }); }
    return out;
  }
  function setBal(v) { var el = $('bal-v'); el.textContent = v; el.style.setProperty('--chars', String(Math.max(6, v.length))); }
  function readout(i) {
    var tot = C.totals(K.state().entries);
    if (i == null) {
      scrubbing = false;
      $('bal-k').textContent = 'Balance'; setBal(money(tot.balancePaise));
      var d = series.length ? series[series.length - 1].paise - series[0].paise : 0, el = $('bal-d'); clear(el);
      el.hidden = !K.state().entries.length;
      el.className = 'bal-d' + (d > 0 ? ' up' : d < 0 ? ' down' : '');
      if (d) el.appendChild(K.svgPath(d > 0 ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'));
      el.appendChild(document.createTextNode((d ? inr(Math.abs(d)) : 'No change') + ' · ' + SPAN_LABEL[span]));
      setCursor(null);
      return;
    }
    scrubbing = true;
    var p = series[i];
    $('bal-k').textContent = p.date === K.today() ? 'Today' : K.shortDay(p.date);
    setBal(money(p.paise));
    $('bal-d').hidden = true;
    setCursor(i);
  }
  var geo = null;
  function renderTrend() {
    series = buildSeries();
    var box = $('trend'); clear(box);
    var has = K.state().entries.length > 0;
    box.hidden = !has; $('rng').hidden = !has; $('btn-first').hidden = has;
    document.querySelectorAll('#rng button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-r') === span)); });
    if (!has) { readout(null); return; }
    var W = Math.max(240, box.clientWidth || 340), H = 168, padT = 12, padB = 12, n = series.length;
    var min = Infinity, max = -Infinity; series.forEach(function (p) { min = Math.min(min, p.paise); max = Math.max(max, p.paise); });
    if (min > 0) min = Math.max(0, min - (max - min) * 0.25);
    if (max === min) { max += 100; min -= 100; }
    var x = function (i) { return n === 1 ? W : i * W / (n - 1); }, y = function (v) { return padT + (max - v) * (H - padT - padB) / (max - min); };
    geo = { W: W, H: H, x: x, y: y, n: n };
    var svg = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', tabindex: '0', class: 'chart' });
    svg.setAttribute('aria-label', 'Balance, ' + SPAN_LABEL[span] + ': from ' + money(series[0].paise) + ' on ' + K.shortDay(series[0].date) + ' to ' + money(series[n - 1].paise) + ' today. Use left and right arrows to read each day.');
    var defs = S('defs', {}), lg = S('linearGradient', { id: 'fade', x1: '0', y1: '0', x2: '0', y2: '1' });
    lg.appendChild(S('stop', { offset: '0', class: 'g0' })); lg.appendChild(S('stop', { offset: '1', class: 'g1' })); defs.appendChild(lg); svg.appendChild(defs);
    if (min < 0 && max > 0) svg.appendChild(S('line', { x1: 0, x2: W, y1: y(0), y2: y(0), class: 'zero' }));
    var d = series.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.paise).toFixed(1); }).join('');
    svg.appendChild(S('path', { d: d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z', class: 'area', fill: 'url(#fade)' }));
    svg.appendChild(S('path', { d: d, class: 'line', pathLength: '1' }));
    svg.appendChild(S('line', { id: 'cur-l', x1: 0, x2: 0, y1: 0, y2: H, class: 'cur', visibility: 'hidden' }));
    svg.appendChild(S('circle', { id: 'cur-d', cx: x(n - 1), cy: y(series[n - 1].paise), r: 4.5, class: 'dot' }));
    box.appendChild(svg);
    var lab = E('div', 'axis'); lab.appendChild(E('span', '', K.dayMonth(series[0].date))); lab.appendChild(E('span', '', 'Today')); box.appendChild(lab);
    function idx(ev) { var r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round((ev.clientX - r.left) / r.width * (n - 1)))); }
    svg.addEventListener('pointerdown', function (ev) { readout(idx(ev)); });
    svg.addEventListener('pointermove', function (ev) { if (ev.pointerType === 'mouse' || ev.buttons) readout(idx(ev)); });
    svg.addEventListener('pointerleave', function () { readout(null); });
    svg.addEventListener('pointerup', function (ev) { if (ev.pointerType !== 'mouse') readout(null); });
    svg.addEventListener('pointercancel', function () { readout(null); });
    var ki = n - 1;
    svg.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); ki = Math.max(0, Math.min(n - 1, ki + (ev.key === 'ArrowLeft' ? -1 : 1))); readout(ki); }
      else if (ev.key === 'Escape') readout(null);
    });
    svg.addEventListener('blur', function () { ki = n - 1; readout(null); });
    readout(null);
  }
  function setCursor(i) {
    var l = document.getElementById('cur-l'), c = document.getElementById('cur-d'); if (!l || !geo) return;
    var j = i == null ? geo.n - 1 : i, px = geo.x(j), py = geo.y(series[j].paise);
    l.setAttribute('x1', px); l.setAttribute('x2', px); l.setAttribute('visibility', i == null ? 'hidden' : 'visible');
    c.setAttribute('cx', px); c.setAttribute('cy', py);
  }

  // ---------- insights ----------
  function renderInsights() {
    var st = K.state(), ul = $('alerts'), dots = $('ins-dots'), list = C.buildAlerts(st, K.today()); clear(ul); clear(dots);
    if (!list.length) { ul.appendChild(E('li', 'none', 'Nothing needs you right now.')); return; }
    list.forEach(function (x, i) {
      var g = K.alertGoal(x), li = E('li'), b = E('button', 'al ' + x.level); b.type = 'button'; b.setAttribute('data-alert', x.id);
      var ic = E('span', 'al-i'); ic.appendChild(K.svgPath(K.LV[x.level] || K.LV.info)); b.appendChild(ic);
      b.appendChild(E('span', 'al-t', K.dash(x.text)));
      var f = E('span', 'al-f'); f.appendChild(E('span', '', g ? g.name : '')); f.appendChild(K.svgPath('M5 12h14M13 6l6 6-6 6', 'arr')); b.appendChild(f);
      b.addEventListener('click', K.alertGo(x));
      li.appendChild(b); ul.appendChild(li);
      dots.appendChild(E('i', i ? '' : 'on'));
    });
    dots.hidden = list.length < 2;
  }
  function syncDots() {
    var ul = $('alerts'), items = ul.children; if (items.length < 2) return;
    var w = items[0].getBoundingClientRect().width + 10, i = Math.round(ul.scrollLeft / w);
    [].forEach.call($('ins-dots').children, function (d, k) { d.className = k === Math.min(i, items.length - 1) ? 'on' : ''; });
  }

  // ---------- goals ----------
  function renderGoals() {
    var st = K.state(), sts = C.goalStatuses(st, K.today()), ul = $('goal-list'); clear(ul);
    if (!sts.length) { var em = E('li', 'none'); em.appendChild(document.createTextNode('Saving for something? ')); em.appendChild(K.btn('Add a goal', 'link-btn', function () { K.openGoal(null); })); ul.appendChild(em); return; }
    sts.forEach(function (s) {
      var g = s.goal, late = s.state === 'overdue' || s.state === 'due', li = E('li', 'goal ' + s.state); li.setAttribute('data-goal', g.id);
      var b = E('button', 'g-main'); b.type = 'button';
      b.setAttribute('aria-label', 'Edit goal ' + g.name + ': ' + inr(s.savedPaise) + ' of ' + inr(g.targetPaise) + ', ' + K.paceLine(s));
      var top = E('span', 'g-top'); top.appendChild(E('span', 'g-n', g.name)); top.appendChild(E('span', 'g-by' + (late ? ' late' : ''), s.state === 'reached' ? 'Reached' : s.state === 'due' ? 'Due today' : s.state === 'overdue' ? 'Overdue' : K.dayMonth(g.deadline))); b.appendChild(top);
      var m = E('span', 'meter'), f = E('i'); f.style.width = Math.min(100, s.pctExact) + '%'; m.appendChild(f);
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(s.pct)); m.setAttribute('aria-label', g.name + ' progress');
      b.appendChild(m);
      var bot = E('span', 'g-bot'); var a = E('span', 'g-amt'); a.appendChild(E('b', '', inr(s.savedPaise))); a.appendChild(document.createTextNode(' of ' + inr(g.targetPaise))); bot.appendChild(a); bot.appendChild(E('span', 'g-pace', K.paceLine(s))); b.appendChild(bot);
      b.addEventListener('click', function () { K.openGoal(g.id); });
      li.appendChild(b);
      if (s.state !== 'reached') { var add = K.btn('', 'g-add', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name); add.appendChild(K.svgPath('M12 6v12M6 12h12')); li.appendChild(add); }
      ul.appendChild(li);
    });
  }

  // ---------- spending ----------
  function renderSpending() {
    var st = K.state(), t = K.today(), r = K.range(catP), list = r ? st.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : st.entries;
    document.querySelectorAll('#cat-p button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catP)); });
    var tot = C.totals(list), fl = $('flow'); clear(fl);
    [['Received', tot.inPaise, 'in'], ['Spent', tot.spentPaise, 'out'], ['Saved', tot.savedPaise, 'sv']].forEach(function (x) { var w = E('div', 'f-' + x[2]), dd = E('dd', '', inr(x[1])); dd.style.setProperty('--chars', String(Math.max(6, dd.textContent.length))); w.appendChild(E('dt', '', x[0])); w.appendChild(dd); fl.appendChild(w); });
    var sp = C.spendByCategory(list), box = $('cbars'); clear(box);
    if (!sp.list.length) box.appendChild(E('p', 'empty', 'No spending in this period.'));
    else {
      var max = sp.list[0].paise;
      sp.list.forEach(function (x) {
        var b = E('button', 'cb'); b.type = 'button'; b.setAttribute('aria-label', x.label + ': ' + inr(x.paise) + ', ' + x.pct + '%. Show entries');
        b.appendChild(K.catIcon(x.category)); b.appendChild(E('span', 'cb-l', x.label));
        var v = E('span', 'cb-v'); v.appendChild(E('span', 'cb-p', x.pct + '%')); v.appendChild(E('b', '', inr(x.paise))); b.appendChild(v);
        var tr = E('span', 'cb-t'), i = E('i'); i.style.width = Math.max(1.5, x.paise * 100 / max) + '%'; tr.appendChild(i); b.appendChild(tr);
        b.addEventListener('click', function () { K.showHistory({ category: x.category, type: 'out', from: r ? r.from : '', to: r ? r.to : '' }); });
        box.appendChild(b);
      });
    }
    var wk = C.lastNDays(7, t), days = C.dailySpend(st.entries, wk.from, wk.to), wb = $('week'); clear(wb);
    var mx = days.reduce(function (m, d) { return Math.max(m, d.paise); }, 0);
    days.forEach(function (d) {
      var dt = C.parseISO(d.date), isT = d.date === t, b = E('button', 'wcol' + (isT ? ' today' : '')); b.type = 'button';
      var lab = K.shortDay(d.date) + ': ' + (d.paise ? inr(d.paise) + ' spent' : 'nothing spent');
      b.setAttribute('aria-label', lab + '. Show entries'); b.title = lab;
      b.appendChild(E('span', 'wv', d.paise ? K.inrShort(d.paise) : ''));
      var bar = E('span', 'wb'); bar.style.height = (mx && d.paise ? Math.max(4, d.paise * 100 / mx) : 0) + '%'; b.appendChild(bar);
      b.appendChild(E('span', 'wd', K.WD[dt.getDay()].charAt(0)));
      b.addEventListener('click', function () { K.showHistory({ from: d.date, to: d.date }); });
      wb.appendChild(b);
    });
    var tips = $('tips'); clear(tips);
    var tl = C.coachTips(st, t).filter(function (x) { return x.indexOf('At your current saving pace') !== 0 && x.indexOf('You have not saved towards') !== 0; }).slice(0, 2).map(K.dash);
    if (!tl.length) tl = ['Tips show up after a few weeks of entries.'];
    tl.forEach(function (x) { tips.appendChild(E('li', '', x)); });
    var n = C.noSpendStreak(st.entries, t), sk = $('streak'); clear(sk);
    sk.appendChild(K.svgPath('M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.4-5.2 3.6-8.3.3 1.9 1.4 3 2.4 3.4 0-2.6 1.2-5 3.4-6.4-.4 2.6.9 4.4 2.1 6.1 1 1.4 1.5 2.9 1.5 5.2 0 3.6-2.6 6.2-6.5 6.2z'));
    sk.appendChild(E('b', '', String(n))); sk.appendChild(document.createTextNode(' no-spend ' + K.plural(n, 'day', 'days') + ' in a row'));
    sk.classList.toggle('lit', n > 0);
    var ul = $('badges'); clear(ul);
    C.badges(st, t).forEach(function (x) {
      var li = E('li', x.earned ? 'on' : '');
      li.appendChild(K.svgPath(x.earned ? 'M7 12.5l3.2 3.2L17 9' : 'M12 8v4.5', 'b-i'));
      li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (earned)' : ' (not yet)')); ul.appendChild(li);
    });
  }

  function render() { renderTrend(); renderInsights(); renderGoals(); renderSpending(); }

  document.addEventListener('DOMContentLoaded', function () {
    window.MW.kit.start({
      name: 'Onyx',
      tabs: { home: 'Home', activity: 'Activity', spending: 'Spending', settings: 'Settings' },
      home: 'home', feedTab: 'activity', goalsTab: 'home', statsTab: 'spending',
      boot: function (k) {
        K = k; C = k.C; $ = k.$; E = k.E; S = k.S; clear = k.clear; inr = k.inr;
        $('btn-first').addEventListener('click', function () { K.openEntry(null, { type: 'in', category: 'pocket' }); });
        document.querySelectorAll('#rng button').forEach(function (b) { b.addEventListener('click', function () { span = b.getAttribute('data-r'); renderTrend(); }); });
        document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catP = b.getAttribute('data-p'); renderSpending(); }); });
        $('alerts').addEventListener('scroll', syncDots, { passive: true });
        var rt = null; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (!scrubbing) renderTrend(); }, 120); });
      },
      onShow: function (tab) { if (tab === 'home') setTimeout(renderTrend, 0); },
      render: render
    });
  });
})();
