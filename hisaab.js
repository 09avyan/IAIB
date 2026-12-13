/* MoneyWise "Hisaab": the pocket-money notebook (the main view).
   Students already keep a hisaab in a ruled notebook: the date in the margin, the item, the amount in the money column.
   This page is that notebook. You write the lines (in ink); the app does the maths and shows its working (in pencil);
   anything that needs you is a remark in red pen, the way a teacher marks a copy. On a wide screen the notebook lies open: two pages.
   History, Goals, Stats, Settings and the sheets come from js/appkit.js and js/panels.js. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, catPeriod = 'month', remOpen = false, linesOpen = false, seenIds = null, drawn = false;
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

  // a pen line is never quite straight: a small, repeatable wobble from a seed
  function rnd(seed) { var x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function pen(x1, y1, x2, y2, seed, amp) {
    amp = amp == null ? 1.2 : amp;
    var mx = (x1 + x2) / 2 + (rnd(seed) - .5) * amp * 2, my = (y1 + y2) / 2 + (rnd(seed + 1) - .5) * amp * 2;
    return 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
  }
  function mon(t) { return K.MONTH[C.parseISO(t).getMonth()]; }

  // ---------- the top of the page: the date box, what is in hand, and the working ----------
  function renderHead(st, t) {
    var d = C.parseISO(t), dim = +C.monthRange(t, 0).to.slice(8), tot = C.totals(st.entries), neg = tot.balancePaise < 0, has = st.entries.length > 0;
    $('pb-date').textContent = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear()).slice(2);
    $('pb-page').textContent = d.getDate() + ' of ' + dim;
    $('bal-k').textContent = neg ? 'Overspent' : 'In hand';
    var b = $('bal'); b.textContent = inr(Math.abs(tot.balancePaise)); b.className = 'bal' + (neg ? ' neg' : '');
    P.fit(b, 34);
    var w = $('work'); K.clear(w); w.hidden = !has;
    if (has) {
      [['got', tot.inPaise, ''], ['spent', tot.spentPaise, ' − '], ['saved', tot.savedPaise, ' − ']].forEach(function (p) {
        if (p[2]) w.appendChild(document.createTextNode(p[2]));
        var s = E('span', 'w'); s.appendChild(E('b', '', inr(p[1]))); s.appendChild(document.createTextNode(' ' + p[0])); w.appendChild(s);
      });
    }
    $('first').hidden = has;
    requestAnimationFrame(underline);
  }
  // the final answer gets two lines under it, as it would in a maths copy
  function underline() {
    var b = $('bal'), sv = $('dbl'), w = Math.ceil(b.getBoundingClientRect().width) + 6; K.clear(sv);
    if (!w || w < 20) return;
    sv.setAttribute('viewBox', '0 0 ' + w + ' 14'); sv.setAttribute('width', w); sv.setAttribute('height', 14);
    var n = (b.textContent.length * 7) % 97;
    [3, 10].forEach(function (y, i) {
      var p = K.S('path', { d: pen(2, y + rnd(n + i) * 1.5, w - 2 - i * 6, y + rnd(n + i + 3) * 1.5, n + i * 5, 1.6) });
      if (!drawn && !REDUCED.matches) { p.style.strokeDasharray = w + 20; p.style.strokeDashoffset = w + 20; p.style.animation = 'pen .5s ' + (0.25 + i * 0.18) + 's cubic-bezier(.3,.6,.3,1) forwards'; }
      sv.appendChild(p);
    });
    drawn = true;
  }

  // ---------- this month's lines: the date in the margin once per day, the item, the amount ----------
  function renderLedger(st, t) {
    var r = C.monthRange(t, 0), has = st.entries.length > 0, rows = C.sortEntries(st.entries.filter(function (e) { return C.inRange(e.date, r.from, t); }));
    $('ledger').hidden = !has; if (!has) return;
    $('h-led').textContent = mon(t);
    var ul = $('lines'), shown = linesOpen ? rows : rows.slice(0, 8), last = '', fresh = []; K.clear(ul);
    if (seenIds) st.entries.forEach(function (e) { if (!seenIds[e.id]) fresh.push(e.id); });
    seenIds = {}; st.entries.forEach(function (e) { seenIds[e.id] = 1; });
    if (!rows.length) ul.appendChild(E('li', 'empty', 'Nothing written in ' + mon(t) + ' yet.'));
    shown.forEach(function (e) {
      var c = K.cat(e.category), g = e.goalId ? K.goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
      var li = E('li'), b = E('button', 'ln ' + kind + (fresh.indexOf(e.id) >= 0 && !REDUCED.matches ? ' ink' : '')); b.type = 'button';
      var day = C.parseISO(e.date).getDate();
      b.setAttribute('aria-label', K.dayLabel(e.date) + ': ' + (kind === 'in' ? 'got ' : kind === 'sv' ? 'saved ' : 'spent ') + inr(e.amountPaise) + ', ' + (kind === 'sv' && g ? 'for ' + g.name : c.label) + (e.note ? ', ' + e.note : '') + '. Edit');
      b.appendChild(E('span', 'dd', e.date === last ? '' : String(day))); last = e.date;
      var tx = E('span', 'lt'); tx.appendChild(E('span', 'li-n', e.note || (kind === 'sv' ? (g ? g.name : 'Savings') : c.label)));
      if (e.note || kind === 'sv') tx.appendChild(E('span', 'li-c', kind === 'sv' ? 'saved' + (g && e.note ? ' · ' + g.name : '') : c.label.toLowerCase()));
      b.appendChild(tx);
      b.appendChild(E('span', 'la', (kind === 'in' ? '+' : '') + inr(e.amountPaise)));
      b.addEventListener('click', function () { K.openEntry(e.id); });
      li.appendChild(b); ul.appendChild(li);
    });
    if (rows.length > 8) {
      var li = E('li', 'more-l'); li.appendChild(K.btn(linesOpen ? 'Show fewer lines' : 'Show all ' + rows.length + ' lines this month', 'tl', function () { linesOpen = !linesOpen; render(K); }));
      ul.appendChild(li);
    }
    // the sum at the bottom of the page
    var sum = $('led-sum'), spent = C.monthSpend(st.entries, t), B = st.budget ? st.budget.monthlyPaise : 0; K.clear(sum);
    var put = function (txt, cls) { var s = E(cls ? 'b' : 'span', cls || '', txt); sum.appendChild(s); };
    if (B) {
      put('Spent '); put(inr(spent), 'n'); put(' of your ' + inr(B) + ' budget. ');
      put(spent > B ? inr(spent - B) + ' over' : inr(B - spent) + ' left', spent > B ? 'n bad' : 'n');
      put('.');
    } else { put('Spent '); put(inr(spent), 'n'); put(' in ' + mon(t) + ' so far.'); }
    sum.className = 'sum' + (B && spent > B ? ' over' : '');
  }

  // ---------- remarks: every alert, in red pen; trouble first ----------
  function renderRemarks(st, t) {
    var has = st.entries.length > 0, list = C.buildAlerts(st, t).filter(function (x) { return x.id !== 'week' && (has || x.id !== 'inactive'); });
    list = list.filter(function (x) { return x.level === 'warn'; }).concat(list.filter(function (x) { return x.level !== 'warn'; }));
    $('alerts').hidden = !list.length;
    var folded = P.alertList($('rem'), list, st, t, { max: 4, open: remOpen });
    var m = $('rem-more'); m.hidden = !folded && !remOpen || list.length <= 4;
    m.textContent = remOpen ? 'Fewer remarks' : folded + ' more ' + K.plural(folded, 'remark', 'remarks');
  }

  // ---------- the doodle: what went out each day of the month, shaded in pencil ----------
  function renderDoodle(st, t) {
    var box = $('doodle'), r = C.monthRange(t, 0), dim = +r.to.slice(8), dom = +t.slice(8), days = C.dailySpend(st.entries, r.from, t);
    var B = st.budget ? st.budget.monthlyPaise : 0, per = B ? Math.floor(B / dim / 100) * 100 : 0, any = days.some(function (x) { return x.paise; });
    $('doodle-box').hidden = !st.entries.length; if (!st.entries.length) return;
    K.clear(box);
    var W = Math.max(260, Math.round(box.clientWidth || 320)), H = 128, top = 10, base = H - 22, slot = W / dim, bw = Math.max(3, Math.min(16, slot * .62));
    var max = Math.max.apply(null, days.map(function (x) { return x.paise; }).concat([per * 1.15, 100]));
    var y = function (v) { return base - (base - top) * v / max; };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', class: 'doo-s',
      'aria-label': any ? 'Spending each day of ' + mon(t) + ' so far. Biggest day: ' + (function () { var m = days.slice().sort(function (a, b) { return b.paise - a.paise; })[0]; return K.dayMonth(m.date) + ', ' + inr(m.paise); })() + '.' : 'Nothing spent in ' + mon(t) + ' yet.' });
    var defs = S('defs', {}), pat = S('pattern', { id: 'hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(40)' });
    pat.appendChild(S('line', { x1: 0, y1: 0, x2: 0, y2: 5, class: 'hl' })); defs.appendChild(pat); s.appendChild(defs);
    s.appendChild(S('path', { d: pen(0, base, W, base, 7, 1), class: 'axis' }));
    days.forEach(function (x, i) {
      var cx = (i + .5) * slot, now = x.date === t;
      if (!x.paise) { s.appendChild(S('path', { d: pen(cx - bw / 2, base - 1.5, cx + bw / 2, base - 1.5, i, .4), class: 'zero' })); return; }
      var yy = y(x.paise), x1 = cx - bw / 2, x2 = cx + bw / 2, sd = i * 3 + 11, g = S('g', { class: 'bar' + (now ? ' now' : ''), tabindex: '-1' });
      g.appendChild(S('rect', { x: x1, y: yy, width: bw, height: base - yy, class: 'fill' }));
      g.appendChild(S('path', { d: pen(x1, base, x1, yy, sd, .7) + pen(x1, yy, x2, yy, sd + 1, .7) + pen(x2, yy, x2, base, sd + 2, .7), class: 'edge' }));
      var tt = S('title', {}); tt.textContent = K.shortDay(x.date) + ': ' + inr(x.paise); g.appendChild(tt);
      g.addEventListener('click', function () { K.showHistory({ from: x.date, to: x.date }); });
      s.appendChild(g);
    });
    if (per) {
      s.appendChild(S('path', { d: pen(0, y(per), W, y(per), 3, 1.5), class: 'lim' }));
    }
    var lab = function (txt, at, anchor, cls) { var e = S('text', { x: at, y: H - 5, 'text-anchor': anchor, class: cls || '' }); e.textContent = txt; s.appendChild(e); };
    lab('1', slot / 2, 'middle'); if (dom > 3 && dim - dom > 2) lab('today', (dom - .5) * slot, 'middle', 'now'); lab(String(dim), W - slot / 2, 'middle');
    box.appendChild(s);
    var free = days.filter(function (x) { return !x.paise; }).length;
    $('doo-cap').textContent = (free ? free + ' ' + K.plural(free, 'day', 'days') + ' with no spending so far.' : 'Something spent every day so far.') + (per ? ' Red line: ' + inr(per) + ' a day keeps ' + mon(t) + ' in budget.' : '');
  }

  function render(k) {
    var st = k.state(), t = k.today();
    renderHead(st, t); renderLedger(st, t); renderRemarks(st, t); renderDoodle(st, t);
    P.goals(st, t); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: '', home: 'home', feedTab: 'history', goalsTab: 'goals', statsTab: 'stats',
    tabs: { home: 'Home', history: 'History', goals: 'Goals', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      $('rem-more').addEventListener('click', function () { remOpen = !remOpen; render(K); });
      $('btn-line').addEventListener('click', function () { K.openEntry(null); });
      $('btn-first').addEventListener('click', function () { K.openEntry(null); });
      $('led-all').addEventListener('click', function () { K.nav('history'); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { var st = K.state(), t = K.today(); P.fit($('bal'), 34); underline(); renderDoodle(st, t); }, 120); });
    },
    onShow: function (tab) { if (tab === 'home' && K) setTimeout(function () { P.fit($('bal'), 34); underline(); renderDoodle(K.state(), K.today()); }, 0); },
    render: render
  });
})();
