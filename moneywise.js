/* MoneyWise, the main view: a number and a ruler.
   Home answers one question ("how much do I have left?") in the biggest type on the screen, draws the month as a ruler
   (one tick per day, taller when more went out) and lists what needs attention, trouble first.
   Goals, Stats, History, Settings and the sheets come from js/appkit.js. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, catPeriod = 'month', picked = '', rulerDays = [], rulerW = 0, drawn = false, dirty = false;

  // ---------- Home ----------
  function renderHome(st, t) {
    var tot = C.totals(st.entries), neg = tot.balancePaise < 0, empty = !st.entries.length;
    var bal = $('bal'); bal.textContent = (neg ? '−' : '') + inr(Math.abs(tot.balancePaise)); bal.className = 'bal' + (neg ? ' neg' : ''); P.fit(bal, 28);
    $('bal-k').firstChild.nodeValue = neg ? 'Overspent' : 'In hand';
    $('hero').setAttribute('aria-label', (neg ? 'Overspent by ' : 'In hand ') + inr(Math.abs(tot.balancePaise)) + '. Open the breakdown');

    $('first').hidden = !empty;
    document.querySelector('#s-home .month').hidden = empty;
    $('h-month').textContent = C.monthLabel(t);
    if (!empty) { updateFig(st, t); dirty = true; drawRuler(); }
    P.alerts(st, t);
  }
  function updateFig(st, t) {
    var fig = $('month-fig'), used = C.monthSpend(st.entries, t), B = st.budget ? st.budget.monthlyPaise : 0, over = B && used > B;
    K.clear(fig); fig.className = over ? 'over' : '';
    if (picked && picked <= t && picked >= C.monthRange(t, 0).from) {
      var d = { date: picked, paise: C.spendBetween(st.entries, picked, picked) }, b = E('button', 'pick'); b.type = 'button';
      b.setAttribute('aria-label', K.shortDay(d.date) + ', ' + inr(d.paise) + ' spent. See entries');
      b.appendChild(document.createTextNode(K.dayMonth(d.date) + '  ')); b.appendChild(E('b', '', inr(d.paise))); b.appendChild(K.chev());
      b.addEventListener('click', function () { K.showHistory({ from: d.date, to: d.date }); });
      fig.appendChild(b); return;
    }
    if (B) { fig.appendChild(E('b', '', inr(Math.abs(B - used)))); fig.appendChild(document.createTextNode(over ? ' over ' + inr(B) : ' left of ' + inr(B))); }
    else { fig.appendChild(E('b', '', inr(used))); fig.appendChild(document.createTextNode(' spent')); }
  }

  // ---------- the ruler ----------
  function drawRuler() {
    var box = $('ruler'), st = K.state(), t = K.today(), W = Math.round(box.clientWidth);
    if (!W || K.current() !== 'home') return;               // hidden: draw when the tab is shown
    var mr = C.monthRange(t, 0), days = C.dailySpend(st.entries, mr.from, mr.to), n = days.length, td = C.parseISO(t).getDate();
    var max = Math.max.apply(null, days.map(function (x) { return x.paise; }).concat([100]));
    var H = W > 520 ? 176 : 112, base = H - 26, top = 8, slot = W / n, gap = Math.max(1.5, slot * 0.3), bw = slot - gap, area = base - top;
    rulerDays = days; rulerW = W; dirty = false;
    var total = days.reduce(function (a, x) { return a + x.paise; }, 0), hi = days.reduce(function (m, x) { return x.paise > m.paise ? x : m; }, days[0]);
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'ruler' + (drawn ? '' : ' anim'), role: 'img',
      'aria-label': C.monthLabel(t) + ' spending, one tick a day: ' + inr(total) + ' in total' + (total ? ', most on ' + K.dayMonth(hi.date) + ' (' + inr(hi.paise) + ')' : '') + '. Tap a tick for that day. The same entries are in History.' });
    s.style.touchAction = 'pan-y';
    days.forEach(function (x, i) {
      var day = i + 1, fut = day > td, now = day === td, h = x.paise ? Math.max(3, area * x.paise / max) : (now ? 6 : 2);
      var r = S('rect', { x: (i * slot + gap / 2).toFixed(1), y: (base - h).toFixed(1), width: bw.toFixed(1), height: h.toFixed(1), rx: Math.min(1.5, bw / 2), class: 'tk' + (fut ? ' fut' : x.paise ? ' on' : '') + (now ? ' now' : ''), 'data-d': x.date });
      r.style.setProperty('--i', String(i)); s.appendChild(r);
    });
    s.appendChild(S('line', { x1: 0, x2: W, y1: base + 1, y2: base + 1, class: 'base' }));
    var cur = S('rect', { x: 0, y: base + 5, width: bw.toFixed(1), height: 2.5, class: 'cur', visibility: 'hidden' }); s.appendChild(cur);
    [1, 5, 10, 15, 20, 25, 30].concat([td]).forEach(function (d, k, arr) {
      if (d > n || arr.indexOf(d) !== k || (d !== td && Math.abs(d - td) < 2)) return;
      var tx = S('text', { x: ((d - 0.5) * slot).toFixed(1), y: base + 22, 'text-anchor': d === 1 ? 'start' : d === n ? 'end' : 'middle', class: d === td ? 'now' : '' });
      if (d === 1) tx.setAttribute('x', (gap / 2).toFixed(1)); else if (d === n) tx.setAttribute('x', (W - gap / 2).toFixed(1));
      tx.textContent = String(d); s.appendChild(tx);
    });
    var down = false, idx = function (ev) { var rc = s.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor((ev.clientX - rc.left) / (rc.width / n)))); };
    var pick = function (ev) {
      var d = days[idx(ev)].date; if (d > t) return;
      picked = (ev.type === 'pointerdown' && picked === d) ? '' : d; mark(s, slot); updateFig(st, t);
    };
    s.addEventListener('pointerdown', function (ev) { down = true; pick(ev); });
    s.addEventListener('pointermove', function (ev) { if (down && ev.pointerType !== 'mouse') pick(ev); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n2) { s.addEventListener(n2, function () { down = false; }); });
    K.clear(box); box.appendChild(s); mark(s, slot); drawn = true;
  }
  function mark(s, slot) {
    var cur = s.querySelector('.cur'), i = picked ? rulerDays.map(function (x) { return x.date; }).indexOf(picked) : -1;
    if (i < 0) { cur.setAttribute('visibility', 'hidden'); return; }
    cur.setAttribute('visibility', 'visible'); cur.setAttribute('x', (i * slot + (slot - cur.getAttribute('width')) / 2).toFixed(1));
  }

  function render(k) {
    var st = k.state(), t = k.today();
    renderHome(st, t); P.goals(st, t); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: '', home: 'home', feedTab: 'history', goalsTab: 'goals', statsTab: 'stats',
    tabs: { home: 'Home', history: 'History', goals: 'Goals', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { P.fit($('bal'), 28); drawRuler(); }, 120); });
    },
    onShow: function (tab) { if (tab === 'home' && K) setTimeout(function () { P.fit($('bal'), 28); if (dirty || $('ruler').clientWidth !== rulerW) drawRuler(); }, 0); },
    render: render
  });
})();
