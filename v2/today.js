/* MoneyWise v2 "Today": one day at a time.
   The screen answers two questions, in this order: how much can I still spend today, and what should I put aside today?
   Both come from MW.core.dayPlan, and the screen says how each was worked out. Then today's entries, then anything worth knowing.
   History, Goals, Stats, Settings and the sheets come from js/appkit.js and js/panels.js. */
(function () {
  'use strict';
  var K, C, $, E, inr, P, catPeriod = 'month', notesOpen = false;

  function glyph(level) { var s = K.S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.appendChild(K.S('circle', { cx: 12, cy: 12, r: 9 })); s.appendChild(K.S('path', { d: K.LV[level] })); return s; }
  function mon(t) { return K.MONTH[C.parseISO(t).getMonth()]; }

  // ---------- the day's limit ----------
  function renderLimit(st, t, plan) {
    var d = C.parseISO(t), left = plan.leftTodayPaise, over = left < 0, spent = plan.spentTodayPaise, B = st.budget;
    $('date').textContent = K.DAY[d.getDay()] + ' ' + d.getDate() + ' ' + K.MONTH[d.getMonth()];
    $('h-today').textContent = over ? 'Over today’s limit' : 'Left to spend today';
    var v = $('left'); v.textContent = inr(Math.abs(left)); v.className = 'lim-v' + (over ? ' over' : !plan.perDayPaise ? ' none' : ''); P.fit(v, 40);
    var g = $('gauge'), f = g.firstChild; g.className = 'gauge' + (over ? ' over' : '');
    f.style.width = (over ? 100 : plan.perDayPaise ? Math.max(0, left) * 100 / plan.perDayPaise : 0) + '%';
    var sl = $('spent-line'); sl.hidden = !spent;
    var tmr = plan.daysLeft > 1 ? Math.max(0, Math.floor((plan.poolPaise - spent) / (plan.daysLeft - 1) / 100) * 100) : 0;
    if (spent) sl.textContent = !plan.perDayPaise ? 'Spent ' + inr(spent) + ' today.' : 'Spent ' + inr(spent) + ' of ' + inr(plan.perDayPaise) + '.' + (over && plan.daysLeft > 1 && tmr < plan.perDayPaise ? ' Tomorrow’s limit drops to ' + inr(tmr) + '.' : '');
    var how = $('how'); K.clear(how);
    var rest = plan.daysLeft === 1 ? ' for today, the last day of ' + mon(t) + '.' : ' for the rest of ' + mon(t) + ' (' + plan.daysLeft + ' days).';
    if (plan.poolPaise <= 0) how.textContent = B && plan.basis === 'budget' ? 'Your ' + mon(t) + ' budget is used up.' : B ? 'Nothing is left in hand to spend.' : 'Everything in hand is needed for your goals this month.';
    else if (B && plan.basis === 'budget') how.textContent = inr(plan.poolPaise) + ' of your budget is left' + rest;
    else if (B) how.textContent = 'Only ' + inr(plan.poolPaise) + ' is in hand' + rest;
    else {
      how.appendChild(document.createTextNode((plan.reservePaise ? 'What is in hand after ' + inr(plan.reservePaise) + ' for goals,' : 'What is in hand,') + rest.replace(' for', ' spread over') + ' '));
      how.appendChild(K.btn('Set a budget', 'tl', function () { K.nav('settings'); setTimeout(function () { $('b-amount').focus(); }, 60); }));
    }
    $('limit').setAttribute('aria-describedby', 'how');
  }

  function renderHand(st) {
    var tot = C.totals(st.entries), neg = tot.balancePaise < 0, bal = $('bal');
    bal.textContent = (neg ? '−' : '') + inr(Math.abs(tot.balancePaise)); bal.className = 'bal' + (neg ? ' neg' : '');
    $('bal-k').textContent = neg ? 'Overspent' : 'In hand';
    $('hero').setAttribute('aria-label', (neg ? 'Overspent by ' : 'In hand ') + inr(Math.abs(tot.balancePaise)) + '. Open the breakdown');
  }

  // ---------- what to put aside: one row per goal, carrying the goal's own alert ----------
  function renderPlan(st, t, plan) {
    var box = $('plan'), all = C.buildAlerts(st, t), sts = C.goalStatuses(st, t); K.clear(box);
    var h = E('h2', 'plan-h', 'Put aside today'); h.id = 'h-plan'; box.appendChild(h);
    var ul = E('ul', 'save'); ul.setAttribute('aria-labelledby', 'h-plan'); box.appendChild(ul);
    all.filter(function (a) { return a.id.indexOf('goal-') === 0; }).forEach(function (a) {
      var li = E('li'), row = E('div', 'al gr ' + a.level), g = K.alertGoal(a), s = g ? sts.filter(function (x) { return x.goal.id === g.id; })[0] : null;
      var pg = g ? plan.goals.filter(function (x) { return x.goal.id === g.id; })[0] : null, top = E('div', 'gr-h');
      top.appendChild(E('b', 'gr-n', g ? g.name : 'No goal yet'));
      if (!g) top.appendChild(K.btn('New goal', 'btn sm', function () { K.openGoal(null); }));
      else if (pg && pg.savedTodayPaise >= pg.todayPaise) top.appendChild(E('span', 'gr-done', 'Saved ' + inr(pg.savedTodayPaise) + ' today'));
      else if (pg) {
        var due = pg.todayPaise - pg.savedTodayPaise;
        top.appendChild(K.btn('Save', 'btn sm solid', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); $('f-amount').value = String(Math.ceil(due / 100)); }, 'Save ' + inr(due) + ' for ' + g.name));
      }
      row.appendChild(top);
      var tx = E('p', 'al-t'); if (a.level === 'warn') tx.appendChild(glyph('warn')); tx.appendChild(E('span', '', K.dash(a.text))); row.appendChild(tx);
      if (s) {
        if (s.state === 'overdue') row.appendChild(K.btn('Pick a new date', 'tl', function () { K.openGoal(g.id); }));
        row.appendChild(P.meter(s.pctExact, g.name + ': ' + inr(s.savedPaise) + ' of ' + inr(g.targetPaise) + ' saved', s.state === 'overdue' || s.state === 'due' ? 'warn' : ''));
      }
      li.appendChild(row); ul.appendChild(li);
    });
    // everything else that is worth knowing, trouble first; the week comparison lives on Stats
    var rest = all.filter(function (a) { return a.id.indexOf('goal-') !== 0 && a.id !== 'week'; });
    rest = rest.filter(function (a) { return a.level === 'warn'; }).concat(rest.filter(function (a) { return a.level !== 'warn'; }));
    var nl = $('notes'); K.clear(nl); $('notes-box').hidden = !rest.length;
    rest.forEach(function (a, i) {
      var li = E('li'), b = E('button', 'al ' + a.level); b.type = 'button'; b.addEventListener('click', K.alertGo(a));
      if (i >= 2 && !notesOpen) li.hidden = true;
      var tt = E('span', 'al-t'); if (a.level !== 'info') tt.appendChild(glyph(a.level)); tt.appendChild(E('span', '', K.dash(a.text))); b.appendChild(tt);
      if (a.detail) b.appendChild(E('span', 'al-d', K.dash(a.detail)));
      b.appendChild(K.chev()); li.appendChild(b); nl.appendChild(li);
    });
    var mb = $('al-more'); mb.hidden = rest.length <= 2; mb.textContent = notesOpen ? 'Show fewer' : 'Show ' + (rest.length - 2) + ' more'; mb.setAttribute('aria-expanded', String(notesOpen));
  }

  // ---------- today's entries and quick add ----------
  function entryRow(e) {
    var c = K.cat(e.category), g = e.goalId ? K.goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
    var li = E('li'), b = E('button', 'ent'); b.type = 'button'; b.setAttribute('data-id', e.id);
    b.setAttribute('aria-label', (kind === 'in' ? 'Got ' : kind === 'sv' ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + ', ' + (kind === 'sv' && g ? 'for ' + g.name : c.label) + (e.note ? ', ' + e.note : '') + '. Edit');
    b.appendChild(K.catIcon(e.category));
    var tx = E('span', 'e-t'); tx.appendChild(E('span', 'e-n', e.note || (kind === 'sv' ? (g ? g.name : 'Savings') : c.label)));
    tx.appendChild(E('span', 'e-c', kind === 'sv' ? 'Saved' + (g ? ' for ' + g.name : '') : c.label)); b.appendChild(tx);
    b.appendChild(E('span', 'e-a ' + kind, (kind === 'in' ? '+' : '−') + inr(e.amountPaise)));
    b.addEventListener('click', function () { K.openEntry(e.id); });
    li.appendChild(b); return li;
  }
  function renderLog(st, t) {
    var rows = C.sortEntries(st.entries.filter(function (e) { return e.date === t; })), ul = $('log'); K.clear(ul);
    rows.forEach(function (e) { ul.appendChild(entryRow(e)); });
    if (!rows.length) { var em = E('li', 'empty', 'Nothing logged today yet.'); ul.appendChild(em); }
    $('log-sum').textContent = rows.length ? rows.length + ' ' + K.plural(rows.length, 'entry', 'entries') : '';
    // quick add: the three things bought most often in the last 30 days
    var w = C.lastNDays(30, t), n = {}, q = $('quick'); K.clear(q);
    st.entries.forEach(function (e) { if (C.isSpend(e) && C.inRange(e.date, w.from, w.to)) n[e.category] = (n[e.category] || 0) + 1; });
    var top = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).slice(0, 3);
    q.hidden = !top.length;
    top.forEach(function (id) {
      var b = E('button', 'chip qa'); b.type = 'button'; b.setAttribute('data-cat', id); b.setAttribute('aria-label', 'Add ' + K.cat(id).label);
      b.appendChild(K.svgPath('M12 5v14M5 12h14', 'plus')); b.appendChild(E('span', '', K.cat(id).label));
      b.addEventListener('click', function () { K.openEntry(null, { type: 'out', category: id }); });
      q.appendChild(b);
    });
  }

  // the last 7 days against today's limit: a dashed line at the limit, darker bars went over it
  function renderWeek(st, t, plan) {
    var wk = C.lastNDays(7, t), days = C.dailySpend(st.entries, wk.from, wk.to), lim = plan.perDayPaise, box = $('days7'); K.clear(box);
    var max = Math.max.apply(null, days.map(function (x) { return x.paise; }).concat([lim, 100])), H = 76, n = 0;
    days.forEach(function (x, i) {
      var now = x.date === t, hi = lim && x.paise > lim; if (hi && !now) n++;
      var b = E('button', 'wcol' + (now ? ' today' : '') + (hi ? ' hi' : '')); b.type = 'button';
      b.setAttribute('aria-label', (now ? 'Today' : K.DAY[C.parseISO(x.date).getDay()] + ' ' + K.dayMonth(x.date)) + ', ' + inr(x.paise) + ' spent' + (hi ? ', over the limit' : '') + '. Show entries');
      b.appendChild(E('span', 'v', x.paise ? K.inrShort(x.paise) : ''));
      var bar = E('span', 'b'); bar.style.height = (x.paise ? Math.max(3, H * x.paise / max) : 2) + 'px'; bar.style.setProperty('--i', String(i)); b.appendChild(bar);
      b.appendChild(E('span', 'd', now ? 'Today' : K.WD[C.parseISO(x.date).getDay()]));
      b.addEventListener('click', function () { K.showHistory({ from: x.date, to: x.date }); });
      box.appendChild(b);
    });
    var ln = E('i', 'lim'); ln.setAttribute('aria-hidden', 'true'); ln.style.bottom = (27 + H * lim / max).toFixed(1) + 'px'; ln.hidden = !lim; box.appendChild(ln);
    $('wk7-cap').textContent = !lim ? 'No daily limit to compare with.' : n ? n + ' of the 6 days before today went over today\u2019s limit (the dashed line).' : 'None of the 6 days before today went over today\u2019s limit (the dashed line).';
  }

  function render(k) {
    var st = k.state(), t = k.today(), empty = !st.entries.length, plan = C.dayPlan(st, t);
    $('first').hidden = !empty; $('limit').hidden = empty;
    renderHand(st); renderPlan(st, t, plan); renderLog(st, t); $('wk7-box').hidden = empty; if (!empty) renderWeek(st, t, plan);
    if (!empty) renderLimit(st, t, plan); else $('date').textContent = K.DAY[C.parseISO(t).getDay()] + ' ' + C.parseISO(t).getDate() + ' ' + mon(t);
    P.goals(st, t); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: '', home: 'today', feedTab: 'history', goalsTab: 'goals', statsTab: 'stats',
    tabs: { today: 'Today', history: 'History', goals: 'Goals', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      $('al-more').addEventListener('click', function () { notesOpen = !notesOpen; render(K); });
      var lastW = window.innerWidth; window.addEventListener('resize', function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; P.fit($('left'), 40); } });
    },
    onShow: function (tab) { if (tab === 'today' && K) setTimeout(function () { P.fit($('left'), 40); }, 0); },
    render: render
  });
})();
