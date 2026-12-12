/* MoneyWise v2 "Month": the month as a calendar, painted like a highlighter.
   Each day is shaded by how much went out; a dot marks money in and a flag marks a goal's date. Pick a day to read it.
   Goals, Stats, List, Settings and the sheets come from js/appkit.js and js/panels.js. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, off = 0, sel = '', catPeriod = 'month', alertsOpen = false, swap = false;
  var FLAG = 'M6 21V4M6 4.5h12l-2.5 4 2.5 4H6';

  function monthOff(iso, t) { var a = C.parseISO(iso), b = C.parseISO(t); return (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth(); }
  function bounds(st, t) {
    var lo = -12, hi = 0;
    st.entries.forEach(function (e) { lo = Math.min(lo, monthOff(e.date, t)); });
    st.goals.forEach(function (g) { hi = Math.max(hi, monthOff(g.deadline, t)); });
    return { lo: Math.max(lo, -36), hi: Math.min(hi, 24) };
  }
  // quartile steps over every day with spending, so one big day does not wash the rest out
  function steps(st) {
    var by = {}; st.entries.forEach(function (e) { if (C.isSpend(e)) by[e.date] = (by[e.date] || 0) + e.amountPaise; });
    var v = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a - b; }), n = v.length;
    var q = [v[Math.floor(n * .25)], v[Math.floor(n * .5)], v[Math.floor(n * .75)]];
    return function (p) { return !p ? 0 : p <= q[0] ? 1 : p <= q[1] ? 2 : p <= q[2] ? 3 : 4; };
  }
  function lastDataDay(st, mr) { var d = ''; st.entries.forEach(function (e) { if (e.date >= mr.from && e.date <= mr.to && e.date > d) d = e.date; }); return d || mr.from; }

  function go(n, st, t) {
    var b = bounds(st, t); off = Math.max(b.lo, Math.min(b.hi, off + n)); swap = true;
    var mr = C.monthRange(t, off); sel = off === 0 ? t : lastDataDay(st, mr);
    render(K);
  }

  function renderBalance(st) {
    var tot = C.totals(st.entries), neg = tot.balancePaise < 0, bal = $('bal');
    bal.textContent = (neg ? '−' : '') + inr(Math.abs(tot.balancePaise)); bal.className = 'bal' + (neg ? ' neg' : ''); P.fit(bal, 26);
    $('bal-k').textContent = neg ? 'Overspent' : 'In hand';
    $('hero').setAttribute('aria-label', (neg ? 'Overspent by ' : 'In hand ') + inr(Math.abs(tot.balancePaise)) + '. Open the breakdown');
  }

  // ---------- the calendar ----------
  function renderCal(st, t) {
    var mr = C.monthRange(t, off), first = C.parseISO(mr.from), lead = (first.getDay() + 6) % 7, days = C.dailySpend(st.entries, mr.from, mr.to);
    var step = steps(st), inn = {}, flags = {}, b = bounds(st, t), box = $('cal'), now = swap; K.clear(box);
    st.entries.forEach(function (e) { if (e.type === 'in' && e.date >= mr.from && e.date <= mr.to) inn[e.date] = (inn[e.date] || 0) + e.amountPaise; });
    st.goals.forEach(function (g) { if (g.deadline >= mr.from && g.deadline <= mr.to) (flags[g.deadline] = flags[g.deadline] || []).push(g.name); });
    $('cal-title').textContent = C.monthLabel(mr.from) + ' ' + mr.from.slice(0, 4);
    $('cal-prev').disabled = off <= b.lo; $('cal-next').disabled = off >= b.hi; $('cal-today').hidden = off === 0;
    var spent = days.reduce(function (a, x) { return a + x.paise; }, 0), B = st.budget ? st.budget.monthlyPaise : 0, fig = $('month-fig'); K.clear(fig); fig.className = 'cal-fig';
    if (off > 0) { /* nothing has happened yet */ }
    else if (off === 0 && B) { var over = spent > B; if (over) fig.className += ' over'; fig.appendChild(E('b', '', inr(Math.abs(B - spent)))); fig.appendChild(document.createTextNode(over ? ' over ' + inr(B) : ' left of ' + inr(B))); }
    else { fig.appendChild(E('b', '', inr(spent))); fig.appendChild(document.createTextNode(' spent')); }
    var inMonth = sel >= mr.from && sel <= mr.to; if (!inMonth) sel = off === 0 ? t : mr.from;

    for (var k = 0; k < lead; k++) { var sp = E('li', 'pad'); sp.setAttribute('aria-hidden', 'true'); box.appendChild(sp); }
    days.forEach(function (x) {
      var d = C.parseISO(x.date).getDate(), h = step(x.paise), fut = x.date > t, li = E('li'), bt = E('button', 'day' + (h ? ' h' + h : '') + (x.date === t ? ' today' : '') + (fut ? ' fut' : '') + (x.date === sel ? ' sel' : ''));
      bt.type = 'button'; bt.setAttribute('data-d', x.date); bt.tabIndex = x.date === sel ? 0 : -1; bt.setAttribute('aria-pressed', String(x.date === sel));
      if (x.date === t) bt.setAttribute('aria-current', 'date');
      var say = [K.WD[C.parseISO(x.date).getDay()] + ' ' + K.dayMonth(x.date)];
      say.push(x.paise ? 'spent ' + inr(x.paise) : fut ? '' : 'nothing spent'); if (inn[x.date]) say.push('received ' + inr(inn[x.date])); if (flags[x.date]) say.push('goal date: ' + flags[x.date].join(', '));
      bt.setAttribute('aria-label', say.filter(Boolean).join(', '));
      bt.appendChild(E('span', 'dn', String(d)));
      var mk = E('span', 'mk'); mk.setAttribute('aria-hidden', 'true');
      if (inn[x.date]) mk.appendChild(E('i', 'in')); if (flags[x.date]) mk.appendChild(K.svgPath(FLAG, 'fl'));
      bt.appendChild(mk);
      if (x.paise) bt.appendChild(E('span', 'da', K.inrShort(x.paise)));
      bt.addEventListener('click', function () { sel = x.date; paint(); });
      li.appendChild(bt); box.appendChild(li);
    });
    if (now) { box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap'); swap = false; }
  }
  function paint() { var st = K.state(), t = K.today(); renderCal(st, t); renderDay(st, t); }

  // ---------- the picked day ----------
  function entryRow(e) {
    var c = K.cat(e.category), g = e.goalId ? K.goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
    var li = E('li'), b = E('button', 'ent'); b.type = 'button'; b.setAttribute('data-id', e.id);
    b.setAttribute('aria-label', (kind === 'in' ? 'Received ' : kind === 'sv' ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + ', ' + c.label + (e.note ? ', ' + e.note : '') + '. Edit');
    b.appendChild(K.catIcon(e.category));
    var tx = E('span', 'e-t'); tx.appendChild(E('span', 'e-n', e.note || (kind === 'sv' ? (g ? g.name : 'Savings') : c.label)));
    tx.appendChild(E('span', 'e-c', kind === 'sv' ? 'Saved' + (g && e.note ? ' · ' + g.name : '') : c.label)); b.appendChild(tx);
    b.appendChild(E('span', 'e-a ' + kind, (kind === 'in' ? '+' : '−') + inr(e.amountPaise)));
    b.addEventListener('click', function () { K.openEntry(e.id); });
    li.appendChild(b); return li;
  }
  function renderDay(st, t) {
    var box = $('dayp'); K.clear(box); if (!sel) return;
    var head = E('div', 'dh'), h = E('h2', '', K.dayLabel(sel) + (sel === t || sel === C.addDays(t, -1) ? ' · ' + K.dayMonth(sel) : '')); h.id = 'dayp-h'; head.appendChild(h);
    if (sel <= t) head.appendChild(K.btn('Add to this day', 'tl', function () { K.openEntry(null); $('f-date').value = sel; }));
    box.appendChild(head);
    var rows = C.sortEntries(st.entries.filter(function (e) { return e.date === sel; })), due = C.goalStatuses(st, t).filter(function (s) { return s.goal.deadline === sel; }), ul = E('ul', 'dl');
    due.forEach(function (s) {
      var li = E('li'), b = E('button', 'ent due'); b.type = 'button'; b.setAttribute('aria-label', 'Goal date: ' + s.goal.name + ', ' + inr(s.savedPaise) + ' of ' + inr(s.goal.targetPaise) + '. Open goals');
      var ci = E('span', 'ci t-sv'); ci.setAttribute('aria-hidden', 'true'); ci.appendChild(K.svgPath(FLAG)); b.appendChild(ci);
      var tx = E('span', 'e-t'); tx.appendChild(E('span', 'e-n', s.goal.name)); tx.appendChild(E('span', 'e-c', 'Goal date')); b.appendChild(tx);
      b.appendChild(E('span', 'e-a sv', inr(s.savedPaise) + ' of ' + inr(s.goal.targetPaise)));
      b.addEventListener('click', function () { K.nav('goals'); }); li.appendChild(b); ul.appendChild(li);
    });
    rows.forEach(function (e) { ul.appendChild(entryRow(e)); });
    if (ul.firstChild) box.appendChild(ul); else box.appendChild(E('p', 'empty', sel > t ? 'Nothing planned for this day.' : 'Nothing on this day.'));
  }

  // ---------- alerts: two lines, the rest on request ----------
  function renderAlerts(st, t) {
    // the nearest goal's daily amount always stays in view; trouble comes next
    var ga = C.buildAlerts(st, t).filter(function (x) { return x.id.indexOf('goal-') === 0; })[0];
    var more = P.alerts(st, t, { max: 2, open: alertsOpen, first: ga ? ga.id : '' }), b = $('al-more'), all = $('alerts').children.length;
    b.hidden = !more && !(alertsOpen && all > 2);
    b.textContent = alertsOpen ? 'Show fewer' : 'Show ' + more + ' more';
    b.setAttribute('aria-expanded', String(alertsOpen));
  }

  function render(k) {
    var st = k.state(), t = k.today(), empty = !st.entries.length;
    var b = bounds(st, t); off = Math.max(b.lo, Math.min(b.hi, off)); if (!sel) sel = t;
    renderBalance(st); renderAlerts(st, t);
    $('first').hidden = !empty; $('cal-box').hidden = empty; $('dayp').hidden = empty;
    if (!empty) { renderCal(st, t); renderDay(st, t); }
    P.goals(st, t, { tear: true }); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: '', home: 'month', feedTab: 'list', goalsTab: 'goals', statsTab: 'stats',
    tabs: { month: 'Month', list: 'List', goals: 'Goals', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      $('cal-prev').addEventListener('click', function () { go(-1, K.state(), K.today()); });
      $('cal-next').addEventListener('click', function () { go(1, K.state(), K.today()); });
      $('cal-today').addEventListener('click', function () { off = 0; sel = K.today(); swap = true; render(K); });
      $('al-more').addEventListener('click', function () { alertsOpen = !alertsOpen; renderAlerts(K.state(), K.today()); });
      // arrows move between days; one tab stop for the whole grid
      $('cal').addEventListener('keydown', function (ev) {
        var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key], mr = C.monthRange(K.today(), off);
        if (d === undefined && ev.key !== 'Home' && ev.key !== 'End') return;
        ev.preventDefault();
        var n = ev.key === 'Home' ? mr.from : ev.key === 'End' ? mr.to : C.addDays(sel, d);
        if (n < mr.from || n > mr.to) return;
        sel = n; paint(); var el = document.querySelector('#cal [data-d="' + n + '"]'); if (el) el.focus();
      });
      var lastW = window.innerWidth; window.addEventListener('resize', function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; P.fit($('bal'), 26); } });
      // a swipe over the grid turns the page
      var x0 = 0, y0 = 0;
      $('cal').addEventListener('touchstart', function (ev) { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; }, { passive: true });
      $('cal').addEventListener('touchend', function (ev) {
        var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0;
        if (Math.abs(dx) > 70 && Math.abs(dy) < 45) go(dx < 0 ? 1 : -1, K.state(), K.today());
      }, { passive: true });
    },
    onShow: function (tab) { if (tab === 'month' && K) setTimeout(function () { P.fit($('bal'), 26); }, 0); },
    render: render
  });
})();
