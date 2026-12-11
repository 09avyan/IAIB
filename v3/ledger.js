/* MoneyWise v3 "Ledger": an app for tracking spending and saving towards goals.
   Four screens (Overview, Activity, Savings, Insights) switched by the URL hash; entries and goals are edited in sheets.
   Data layer (core, storage, sample) is shared with the other views. */
(function () {
  'use strict';
  var MW = window.MW, C = MW.core, ST = MW.storage;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var TABS = { overview: 'Overview', activity: 'Activity', savings: 'Savings', insights: 'Insights' };
  var HATCH = ['food', 'travel', 'books', 'fun', 'shopping', 'recharge', 'other_out', 'savings'];
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

  function E(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function S(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function inr(p) { return C.formatINR(p); }
  function short(p) { var r = p / 100, f = function (x) { return String(Math.round(x * 10) / 10); }; return r >= 1e5 ? '₹' + f(r / 1e5) + 'L' : r >= 1e3 ? '₹' + f(r / 1e3) + 'k' : inr(p); }
  function today() { return C.todayISO(); }
  function cat(id) { return C.CAT[id] || { label: id }; }
  function plural(n, a, b) { return n === 1 ? a : b; }
  function longDay(iso) { var d = C.parseISO(iso); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (iso.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.getFullYear() : ''); }
  function dayLabel(iso) { var t = today(); return iso === t ? 'Today' : iso === C.addDays(t, -1) ? 'Yesterday' : longDay(iso); }
  function btn(label, cls, fn, aria) { var b = E('button', cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; }
  function goalOf(id) { return state.goals.filter(function (g) { return g.id === id; })[0]; }
  function swatch(category) { var s = E('span', 'sw ' + (C.CAT[category] && C.CAT[category].type === 'in' ? 'h-in' : 'h-' + (HATCH.indexOf(category) > -1 ? category : 'other_out'))); s.setAttribute('aria-hidden', 'true'); return s; }

  // ---------- drawn icons (one 2px stroke family) ----------
  var ICON = { info: 'M12 8h.01M11 11.5h1v5h1', warn: 'M12 7.5v5.5M12 16.2h.01', good: 'M8 12.4l2.7 2.7L16.2 9.5' };
  function icon(name) {
    var s = S('svg', { viewBox: '0 0 24 24', class: 'ic', 'aria-hidden': 'true' });
    s.appendChild(S('circle', { cx: 12, cy: 12, r: 9.2, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6 }));
    s.appendChild(S('path', { d: ICON[name], fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return s;
  }
  function medal(on) {
    var s = S('svg', { viewBox: '0 0 32 32', class: 'medal', 'aria-hidden': 'true' });
    s.appendChild(S('path', { d: 'M11 3l5 8 5-8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }));
    s.appendChild(S('circle', { cx: 16, cy: 20, r: 8.5, fill: on ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-dasharray': on ? '' : '2.5 2.5' }));
    if (on) s.appendChild(S('path', { d: 'M16 15.5l1.4 2.8 3 .4-2.2 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.2-2.1 3-.4z', class: 'medal-star' }));
    return s;
  }

  // ---------- state ----------
  var weekDays = null, state, undoSnap = null, undoOwner = null, catPeriod = 'all', editingId = null, editingGoalId = null, listLimit = 40, entryType = 'out';
  var filt = { q: '', type: 'all', category: 'all', from: '', to: '' }, lastBal = null;
  function snapshot() { return JSON.parse(JSON.stringify({ entries: state.entries, goals: state.goals, budget: state.budget })); }
  function mutate(fn, owner) { var before = snapshot(); fn(state); if (!ST.save(state)) $('note-storage').hidden = false; undoSnap = before; undoOwner = owner || null; render(); }
  function undo(owner) { if (!undoSnap || undoOwner !== owner) return false; state = undoSnap; undoSnap = null; undoOwner = null; ST.save(state); render(); return true; }

  function range(p) { var t = today(); if (p === 'week') return C.lastNDays(7, t); if (p === 'month') return { from: C.monthRange(t, 0).from, to: t }; return null; }
  function inPeriod(p) { var r = range(p); return r ? state.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : state.entries; }
  function weekPair() { var t = today(), wk = C.lastNDays(7, t); return { wk: wk, now: C.spendBetween(state.entries, wk.from, wk.to), prev: C.spendBetween(state.entries, C.addDays(wk.from, -7), C.addDays(wk.from, -1)) }; }

  // ---------- shared pieces ----------
  function thermo(pctExact, label, cls, pace) {
    var th = E('div', 'thermo' + (cls ? ' ' + cls : '')); th.setAttribute('role', 'progressbar'); th.setAttribute('aria-valuemin', '0'); th.setAttribute('aria-valuemax', '100'); th.setAttribute('aria-valuenow', String(Math.round(Math.min(pctExact, 100)))); th.setAttribute('aria-label', label);
    var f = E('span', 'th-fill'); f.style.width = Math.min(pctExact, 100) + '%'; th.appendChild(f);
    if (pace != null) { var pm = E('span', 'th-pace'); pm.style.left = pace + '%'; th.appendChild(pm); }
    return th;
  }
  function rowNode(e) {
    var c = cat(e.category), goal = e.goalId ? goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
    var li = E('li'), b = E('button', 'row'); b.type = 'button'; b.setAttribute('data-id', e.id);
    b.setAttribute('aria-label', 'Edit ' + c.label + ' ' + inr(e.amountPaise) + (e.note ? ', ' + e.note : '') + ', ' + longDay(e.date));
    b.appendChild(swatch(e.category));
    var tx = E('span', 'r-t'); tx.appendChild(E('b', '', e.note || (kind === 'sv' ? 'Saved for ' + (goal ? goal.name : 'a goal') : c.label)));
    tx.appendChild(E('span', '', kind === 'sv' ? 'Savings' + (goal ? ' · ' + goal.name : '') : c.label)); b.appendChild(tx);
    b.appendChild(E('span', 'r-a ' + kind, (kind === 'in' ? '+' : kind === 'out' ? '−' : '') + inr(e.amountPaise)));
    b.addEventListener('click', function () { openEntry(e.id); });
    li.appendChild(b); return li;
  }
  function budgetBlock(box, compact) {
    var t = today(); clear(box);
    if (!state.budget) {
      box.appendChild(E('p', 'sub', 'No monthly budget yet. Set one and you get a warning at 80%, plus a daily figure to stay inside it.'));
      if (compact) box.appendChild(btn('Set a budget', 'btn ghost sm', function () { go('insights'); setTimeout(function () { $('b-amount').focus(); }, 30); }));
      return;
    }
    var used = C.monthSpend(state.entries, t), B = state.budget.monthlyPaise, pct = used * 100 / B, r = C.monthRange(t, 0);
    var pace = Math.min((C.daysBetween(r.from, t) + 1) / (C.daysBetween(r.from, r.to) + 1) * 100, 100), daysLeft = C.daysBetween(t, r.to) + 1;
    var top = E('p', 'bud-top'); top.appendChild(E('b', '', inr(used))); top.appendChild(document.createTextNode(' of ' + inr(B) + ' spent in ' + C.monthLabel(t))); box.appendChild(top);
    box.appendChild(thermo(pct, 'Budget used in ' + C.monthLabel(t), pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'bud', pace));
    var line;
    if (used > B) line = 'Over by ' + inr(used - B) + '. Try a few no-spend days to reset.';
    else { var perDay = Math.floor((B - used) / daysLeft / 100) * 100; line = inr(B - used) + ' left: about ' + inr(perDay) + ' a day for the ' + daysLeft + ' ' + plural(daysLeft, 'day', 'days') + ' left this month.'; }
    box.appendChild(E('p', 'sub', line));
    if (!compact) { var expect = Math.round(B * pace / 100 / 100) * 100; box.appendChild(E('p', 'sub', 'The upright line marks an even pace: ' + inr(expect) + ' by today. ' + (used > expect ? 'You are ' + inr(Math.round((used - expect) / 100) * 100) + ' ahead of it.' : 'You are under it.'))); }
  }
  function paceLine(st) {
    var t = today(), g = st.goal;
    if (st.state === 'reached') return 'Target reached. Time for a new goal?';
    if (st.state !== 'active') return 'The date has passed. Edit the goal to pick a new date and get a fresh daily figure.';
    var win = C.lastNDays(30, t), last30 = state.entries.reduce(function (s, e) { return s + (C.isSaving(e) && e.goalId === g.id && C.inRange(e.date, win.from, win.to) ? e.amountPaise : 0); }, 0);
    if (!last30) return 'Nothing saved for it in the last 30 days.';
    var proj = st.savedPaise + Math.round(last30 / 30 * st.daysLeft);
    return proj >= g.targetPaise ? 'At your last 30 days’ pace you’ll make it on time.' : 'At your last 30 days’ pace you’d be ' + inr(g.targetPaise - proj) + ' short on the day.';
  }
  function goalNode(st, compact) {
    var g = st.goal, box = E('article', 'goal ' + st.state); box.setAttribute('data-goal', g.id);
    var hd = E('div', 'goal-top'); hd.appendChild(E('h3', 'goal-n', g.name)); hd.appendChild(E('span', 'goal-p', st.pct + '%')); box.appendChild(hd);
    box.appendChild(E('p', 'goal-by', inr(st.savedPaise) + ' of ' + inr(g.targetPaise) + ' · by ' + longDay(g.deadline)));
    box.appendChild(thermo(st.pctExact, g.name + ' progress', st.state === 'reached' ? 'done' : st.state === 'active' ? 'sv' : 'late'));
    var big = st.state === 'active' ? 'Save ' + inr(st.perDayRupees * 100) + ' a day · ' + st.daysLeft + ' ' + plural(st.daysLeft, 'day', 'days') + ' left' : st.state === 'reached' ? 'Reached' : st.state === 'due' ? 'Due today · ' + inr(st.neededPaise) + ' to go' : 'Overdue by ' + (-st.daysLeft) + ' ' + plural(-st.daysLeft, 'day', 'days') + ' · ' + inr(st.neededPaise) + ' to go';
    box.appendChild(E('p', 'goal-day', big));
    if (!compact) {
      var dl = E('dl', 'stats');
      [['Saved', inr(st.savedPaise)], ['Still needed', inr(st.neededPaise)], ['Per day', st.state === 'active' ? inr(st.perDayRupees * 100) : '—']].forEach(function (x) { var d = E('div'); d.appendChild(E('dt', '', x[0])); d.appendChild(E('dd', '', x[1])); dl.appendChild(d); });
      box.appendChild(dl);
      box.appendChild(E('p', 'sub', paceLine(st)));
    }
    var acts = E('div', 'acts');
    if (st.state !== 'reached') acts.appendChild(btn('Add savings', 'btn sm', function () { openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
    if (!compact) acts.appendChild(btn('Edit', 'btn ghost sm', function () { openGoal(g.id); }, 'Edit goal ' + g.name));
    box.appendChild(acts);
    return box;
  }

  // ---------- overview ----------
  function renderOverview(animate) {
    var t = today(), tot = C.totals(state.entries), neg = tot.balancePaise < 0, bal = inr(Math.abs(tot.balancePaise));
    var n = $('bal-n'); n.textContent = bal; n.classList.toggle('neg', neg); n.style.setProperty('--n', bal.length + (neg ? 1 : 0));
    if (animate && lastBal !== null && lastBal !== bal && !REDUCED.matches) { n.classList.remove('reink'); void n.offsetWidth; n.classList.add('reink'); }
    lastBal = bal;
    $('bal-u').textContent = neg ? 'overspent' : 'in hand';
    var tb = $('top-bal'); clear(tb); tb.appendChild(document.createTextNode((neg ? '−' : '') + bal)); tb.appendChild(E('span', 'tb-u', neg ? ' overspent' : ' in hand')); tb.classList.toggle('long', bal.length > 8);
    var flow = $('flow'); clear(flow);
    var whole = Math.max(tot.inPaise, tot.spentPaise + tot.savedPaise, 1);
    [['f-sp', tot.spentPaise], ['f-sv', tot.savedPaise], ['f-left', Math.max(tot.balancePaise, 0)]].forEach(function (x) { if (x[1] > 0) { var i = E('i', x[0]); i.style.width = (x[1] * 100 / whole) + '%'; flow.appendChild(i); } });
    flow.setAttribute('aria-label', tot.inPaise ? 'Of ' + inr(tot.inPaise) + ' received: ' + inr(tot.spentPaise) + ' spent, ' + inr(tot.savedPaise) + ' saved, ' + inr(Math.max(tot.balancePaise, 0)) + ' left' : 'Nothing received yet');
    flow.hidden = !state.entries.length;
    var s = $('bal-s'); clear(s);
    if (!state.entries.length) s.textContent = 'Add your pocket money and what you spend, and Ledger keeps the balance, warns you early and works out how much to save each day.';
    else {
      s.appendChild(document.createTextNode('Of ' + inr(tot.inPaise) + ' received, '));
      var a = E('span', 'k'); a.appendChild(E('i', 'f-sp')); a.appendChild(E('b', '', inr(tot.spentPaise))); a.appendChild(document.createTextNode(' spent')); s.appendChild(a);
      s.appendChild(document.createTextNode(' and '));
      var b = E('span', 'k'); b.appendChild(E('i', 'f-sv')); b.appendChild(E('b', '', inr(tot.savedPaise))); b.appendChild(document.createTextNode(' saved towards goals.')); s.appendChild(b);
    }
    // alerts
    var al = $('alert-list'); clear(al);
    var alerts = C.buildAlerts(state, t);
    if (!alerts.length) al.appendChild(E('li', 'empty', state.entries.length ? 'Nothing to flag right now.' : 'Alerts appear here once you add entries and a goal.'));
    alerts.forEach(function (x) {
      var li = E('li', 'alert ' + x.level); li.appendChild(icon(x.level === 'warn' ? 'warn' : x.level === 'good' ? 'good' : 'info'));
      var tx = E('div'); tx.appendChild(E('p', '', x.text.replace(' - ', ' — '))); if (x.detail) tx.appendChild(E('p', 'det', x.detail.replace(' - ', ' · '))); li.appendChild(tx); al.appendChild(li);
    });
    // nearest goal
    var og = $('ov-goal'); clear(og);
    var sts = C.goalStatuses(state, t), lead = sts.filter(function (x) { return x.state !== 'reached'; })[0] || sts[0];
    if (!lead) { og.appendChild(E('p', 'sub', 'No savings goal yet. Pick something you want and a date, and Ledger tells you how much to put aside each day.')); og.appendChild(btn('Create a goal', 'btn ghost sm', function () { openGoal(null); })); }
    else og.appendChild(goalNode(lead, true));
    budgetBlock($('ov-budget'), true);
    // week
    var wp = weekPair(), days = C.dailySpend(state.entries, wp.wk.from, wp.wk.to), free = days.filter(function (d) { return !d.paise; }).length;
    $('wk-tot').textContent = inr(wp.now);
    weekChart(days);
    $('wk-line').textContent = (wp.prev ? (wp.now === wp.prev ? 'Level with' : inr(Math.abs(wp.now - wp.prev)) + (wp.now > wp.prev ? ' more than' : ' less than')) + ' the 7 days before. ' : '') + free + ' no-spend ' + plural(free, 'day', 'days') + '.';
    // recent
    var rc = $('recent'); clear(rc);
    var recent = C.sortEntries(state.entries).slice(0, 5);
    if (!recent.length) { var li0 = E('li', 'empty'); li0.appendChild(E('p', 'sub', 'No entries yet.')); li0.appendChild(btn('Add your first entry', 'btn sm', function () { openEntry(null); })); rc.appendChild(li0); }
    recent.forEach(function (e) { rc.appendChild(rowNode(e)); });
  }
  function chartW(box) { return Math.max(280, Math.round(box.clientWidth || 560)); }
  function weekChart(days) {
    var box = $('week-chart'); clear(box); var t = today(); weekDays = days;
    var W = chartW(box), H = 176, pl = 2, pr = 2, pt = 24, pb = 28, max = Math.max.apply(null, days.map(function (d) { return d.paise; }).concat([100])), bw = Math.min(40, (W - pl - pr) / 7 * 0.56);
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending per day, last 7 days: ' + days.map(function (d) { return WK[C.parseISO(d.date).getDay()] + ' ' + inr(d.paise); }).join(', ') });
    s.appendChild(S('line', { x1: pl, x2: W - pr, y1: H - pb, y2: H - pb, class: 'axis' }));
    var fit = days.every(function (d) { return inr(d.paise).length * 7 < (W - pl - pr) / 7 - 4; }), lbl = fit ? inr : short;
    days.forEach(function (d, i) {
      var cx = pl + (i + 0.5) * (W - pl - pr) / 7, h = d.paise ? Math.max(3, (H - pb - pt) * d.paise / max) : 0, y = H - pb - h, now = d.date === t;
      if (h) { var r = S('rect', { x: cx - bw / 2, y: y, width: bw, height: h, rx: 2, class: 'bar' + (now ? ' now' : '') }); var tt = S('title', {}); tt.textContent = longDay(d.date) + ': ' + inr(d.paise); r.appendChild(tt); s.appendChild(r); }
      var v = S('text', { x: cx, y: h ? y - 7 : H - pb - 7, class: 'val' + (d.paise ? '' : ' nil'), 'text-anchor': 'middle' }); v.textContent = d.paise ? lbl(d.paise) : '0'; s.appendChild(v);
      var l = S('text', { x: cx, y: H - 7, class: 'lab' + (now ? ' now' : ''), 'text-anchor': 'middle' }); l.textContent = now ? 'Today' : WK[C.parseISO(d.date).getDay()]; s.appendChild(l);
    });
    box.appendChild(s);
  }

  // ---------- activity ----------
  function fillCatFilter() {
    var sel = $('q-category'); clear(sel);
    var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a);
    [['Money in', C.IN_CATS], ['Money out', C.OUT_CATS]].forEach(function (g) { var og = E('optgroup'); og.label = g[0]; g[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); });
  }
  function syncFilters() {
    $('q-search').value = filt.q; $('q-category').value = filt.category; $('q-from').value = filt.from; $('q-to').value = filt.to;
    document.querySelectorAll('#q-type button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === filt.type)); });
  }
  function showActivity(f) { filt = { q: f.q || '', type: f.type || 'all', category: f.category || 'all', from: f.from || '', to: f.to || '' }; listLimit = 40; syncFilters(); renderList(); go('activity'); }
  function renderList() {
    var t = today(), v = C.validateFilter(filt), f = { q: filt.q, type: filt.type, category: filt.category, from: v.ok ? filt.from : '', to: v.ok ? filt.to : '' };
    $('err-filter').textContent = v.errors.range || v.errors.from || v.errors.to || '';
    var wk = C.lastNDays(7, t), mo = range('month');
    document.querySelectorAll('.presets [data-p]').forEach(function (b) { var p = b.getAttribute('data-p'); b.setAttribute('aria-pressed', String(p === 'all' ? !filt.from && !filt.to : p === 'week' ? filt.from === wk.from && filt.to === wk.to : filt.from === mo.from && filt.to === mo.to)); });
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), ul = $('list'); clear(ul);
    var inP = 0, outP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else outP += e.amountPaise; });
    var all = state.entries.length;
    $('act-sum').textContent = !all ? 'Nothing recorded yet.' : (rows.length === all ? all + ' ' + plural(all, 'entry', 'entries') : rows.length + ' of ' + all + ' entries') + ' · ' + inr(inP) + ' in · ' + inr(outP) + ' out';
    $('list-hint').hidden = !rows.length;
    if (!all) { var li0 = E('li', 'empty'); li0.appendChild(E('p', 'sub', 'Every rupee you get or spend shows up here, newest first.')); li0.appendChild(btn('Add your first entry', 'btn sm', function () { openEntry(null); })); ul.appendChild(li0); }
    else if (!rows.length) { var li1 = E('li', 'empty'); li1.appendChild(E('p', 'sub', 'No entries match these filters.')); li1.appendChild(btn('Clear filters', 'btn ghost sm', clearFilters)); ul.appendChild(li1); }
    var cur = null, shown = rows.slice(0, listLimit);
    shown.forEach(function (e) {
      if (e.date !== cur) {
        cur = e.date;
        var spent = rows.reduce(function (s, x) { return s + (x.date === cur && C.isSpend(x) ? x.amountPaise : 0); }, 0);
        var h = E('li', 'day-h'); h.appendChild(E('span', '', dayLabel(cur))); if (spent) h.appendChild(E('span', 'day-t', 'Spent ' + inr(spent))); ul.appendChild(h);
      }
      ul.appendChild(rowNode(e));
    });
    var more = $('list-more'); more.hidden = rows.length <= listLimit; more.textContent = 'Show ' + Math.min(40, rows.length - listLimit) + ' more';
  }
  function clearFilters() { filt = { q: '', type: 'all', category: 'all', from: '', to: '' }; syncFilters(); renderList(); }

  // ---------- savings ----------
  function renderSavings() {
    var t = today(), sts = C.goalStatuses(state, t), box = $('goals'), tot = C.totals(state.entries); clear(box);
    $('sv-sum').textContent = !sts.length ? 'Set a goal and Ledger works out a daily amount to put aside.' : inr(tot.savedPaise) + ' saved towards ' + sts.length + ' ' + plural(sts.length, 'goal', 'goals') + '. Nearest deadline first.';
    if (!sts.length) { var em = E('div', 'empty-goal'); em.appendChild(E('p', 'sub', 'Headphones by the end of the month? A cycle by summer? Name it, set the price and the date.')); em.appendChild(btn('Create your first goal', 'btn', function () { openGoal(null); })); box.appendChild(em); }
    sts.forEach(function (st) { var sec = E('section', 'sec'); sec.appendChild(goalNode(st, false)); box.appendChild(sec); });
    var n = C.noSpendStreak(state.entries, t), bs = C.badges(state, t), ul = $('medals'); clear(ul);
    $('streak').textContent = n ? 'No-spend streak: ' + n + ' ' + plural(n, 'day', 'days') + '.' : 'No streak right now. A day without spending starts one.';
    bs.forEach(function (x) { var li = E('li', x.earned ? 'on' : ''); li.appendChild(medal(x.earned)); li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (earned)' : ' (not yet)')); ul.appendChild(li); });
  }

  // ---------- insights ----------
  function insight() {
    var t = today(), tot = C.totals(state.entries), sts = C.goalStatuses(state, t), sp = C.spendByCategory(state.entries), wp = weekPair();
    var used = state.budget ? C.monthSpend(state.entries, t) : 0, top = sp.list[0];
    if (!state.entries.length) return 'Charts and tips appear here once you have a few entries.';
    if (tot.balancePaise < 0) return 'You have spent and saved ' + inr(-tot.balancePaise) + ' more than you received.';
    if (state.budget && used > state.budget.monthlyPaise) return 'This month’s spending is ' + inr(used - state.budget.monthlyPaise) + ' over your budget.';
    if (top && top.pct >= 40) return top.label + ' ' + (top.plural ? 'take ' : 'takes ') + top.pct + '% of your spending, more than anything else.';
    if (wp.prev && wp.now > wp.prev) return 'You spent ' + inr(wp.now - wp.prev) + ' more in the last 7 days than the 7 before.';
    var a = sts.filter(function (s) { return s.state === 'active'; })[0];
    if (a) return a.goal.name + ' is ' + a.pct + '% funded; ' + inr(a.perDayRupees * 100) + ' a day gets you there on time.';
    return 'Spending is steady: ' + inr(wp.now) + ' in the last 7 days.';
  }
  function renderInsights() {
    $('in-lede').textContent = insight();
    catChart(); indexChart(); budgetBlock($('budget-view'), false); $('b-clear').hidden = !state.budget;
    var tips = $('tips'); clear(tips);
    var list = C.coachTips(state, today());
    if (!list.length) tips.appendChild(E('li', '', 'Add a few weeks of entries and tips will appear here.'));
    list.forEach(function (x) { tips.appendChild(E('li', '', x.replace(/ - /g, ' — '))); });
  }
  function catChart() {
    var box = $('cat-chart'), sp = C.spendByCategory(inPeriod(catPeriod)); clear(box);
    document.querySelectorAll('#cat-period button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catPeriod)); });
    if (!sp.list.length) { box.appendChild(E('p', 'sub', 'No spending ' + (catPeriod === 'all' ? 'yet' : catPeriod === 'week' ? 'in the last 7 days' : 'this month') + '.')); return; }
    var max = sp.list[0].paise, ul = E('ul', 'hbars');
    sp.list.forEach(function (x) {
      var li = E('li'), b = E('button', 'hb'); b.type = 'button';
      b.setAttribute('aria-label', x.label + ', ' + inr(x.paise) + ', ' + x.pct + '% of spending. Show these entries');
      b.appendChild(swatch(x.category)); b.appendChild(E('span', 'hb-l', x.label));
      b.appendChild(E('span', 'hb-v', inr(x.paise))); b.appendChild(E('span', 'hb-p', x.pct + '%'));
      var track = E('span', 'hb-t'), bar = E('span', 'hb-b h-' + (HATCH.indexOf(x.category) > -1 ? x.category : 'other_out')); bar.style.width = Math.max(2, x.paise * 100 / max) + '%'; track.appendChild(bar); b.appendChild(track);
      b.addEventListener('click', function () { var r = range(catPeriod); showActivity({ category: x.category, type: 'out', from: r ? r.from : '', to: r ? r.to : '' }); });
      li.appendChild(b); ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  function indexChart() {
    var box = $('index-chart'); clear(box); var t = today();
    var mon = C.addDays(t, -((C.parseISO(t).getDay() + 6) % 7)), weeks = [];
    for (var i = 11; i >= 0; i--) { var f = C.addDays(mon, -7 * i), to = C.addDays(f, 6); weeks.push({ from: f, paise: C.spendBetween(state.entries, f, to > t ? t : to) }); }
    var W = chartW(box), H = 190, pl = 52, pr = 8, pt = 14, pb = 28, max = Math.max.apply(null, weeks.map(function (w) { return w.paise; }).concat([100]));
    var rs = max / 100, mag = Math.pow(10, Math.floor(Math.log10(rs))), nice = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag * 100; }).filter(function (v) { return v >= max; })[0];
    var x = function (k) { return pl + k * (W - pl - pr) / 11; }, y = function (v) { return H - pb - (H - pb - pt) * v / nice; };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending per week for 12 weeks, from ' + inr(weeks[0].paise) + ' to ' + inr(weeks[11].paise) + ' this week' });
    [0, 0.5, 1].forEach(function (k) { var yy = y(nice * k); s.appendChild(S('line', { x1: pl, x2: W - pr, y1: yy, y2: yy, class: k ? 'grid' : 'axis' })); var tl = S('text', { x: pl - 8, y: yy + 4, class: 'lab', 'text-anchor': 'end' }); tl.textContent = inr(nice).length > 7 ? short(nice * k) : inr(nice * k); s.appendChild(tl); });
    var d = weeks.map(function (w, k) { return (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(w.paise).toFixed(1); }).join(' ');
    s.appendChild(S('path', { d: d + ' L' + x(11) + ' ' + (H - pb) + ' L' + x(0) + ' ' + (H - pb) + 'Z', class: 'area' }));
    s.appendChild(S('path', { d: d, class: 'line' }));
    weeks.forEach(function (w, k) { var c = S('circle', { cx: x(k), cy: y(w.paise), r: k === 11 ? 4.5 : 2.6, class: 'pt' + (k === 11 ? ' now' : '') }); var tt = S('title', {}); tt.textContent = 'Week of ' + C.formatDate(w.from, t) + ': ' + inr(w.paise); c.appendChild(tt); s.appendChild(c); });
    [0, 6, 11].forEach(function (k) { var tl = S('text', { x: x(k), y: H - 7, class: 'lab', 'text-anchor': k === 0 ? 'start' : k === 11 ? 'end' : 'middle' }); tl.textContent = k === 11 ? 'This week' : C.formatDate(weeks[k].from, t); s.appendChild(tl); });
    box.appendChild(s);
    var avg = Math.round(weeks.slice(0, 11).reduce(function (a, w) { return a + w.paise; }, 0) / 11 / 100) * 100;
    $('tr-line').textContent = 'Your average week before this one: ' + inr(avg) + '. This week so far: ' + inr(weeks[11].paise) + '.';
  }

  // ---------- entry sheet ----------
  var FIELDS = [['amount', 'f-amount'], ['category', null], ['goalId', 'f-goal'], ['date', 'f-date'], ['note', 'f-note']];
  function setErr(id, msg, input) { $(id).textContent = msg || ''; if (input) { if (msg) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); } }
  function setType(t, keepCat) {
    entryType = t; $(t === 'in' ? 'f-in' : 'f-out').checked = true;
    var box = $('f-cats'); clear(box);
    (t === 'in' ? C.IN_CATS : C.OUT_CATS).forEach(function (c) {
      var id = 'f-cat-' + c.id, inp = E('input'); inp.type = 'radio'; inp.name = 'cat'; inp.id = id; inp.value = c.id; if (keepCat === c.id) inp.checked = true;
      inp.addEventListener('change', function () { toggleGoal(); setErr('err-category', ''); });
      var lab = E('label'); lab.htmlFor = id; lab.appendChild(swatch(c.id)); lab.appendChild(document.createTextNode(c.label));
      box.appendChild(inp); box.appendChild(lab);
    });
    toggleGoal();
  }
  function curCat() { var c = document.querySelector('#f-cats input:checked'); return c ? c.value : ''; }
  function toggleGoal() { $('f-goal-wrap').hidden = curCat() !== 'savings'; }
  function fillGoalSel(val) { var sel = $('f-goal'); clear(sel); var o = E('option', '', state.goals.length ? 'Choose a goal' : 'No goals yet: create one first'); o.value = ''; sel.appendChild(o); state.goals.forEach(function (g) { var x = E('option', '', g.name); x.value = g.id; if (g.id === val) x.selected = true; sel.appendChild(x); }); }
  function openEntry(id, pre) {
    pre = pre || {}; editingId = id || null;
    var e = id ? state.entries.filter(function (x) { return x.id === id; })[0] : null;
    $('entry-form').reset(); FIELDS.forEach(function (f) { setErr('err-' + f[0], '', f[1]); });
    setType(e ? e.type : pre.type || 'out', e ? e.category : pre.category || '');
    fillGoalSel(e ? e.goalId : pre.goalId);
    $('f-amount').value = e ? String(e.amountPaise / 100) : pre.amount || '';
    $('f-date').max = today(); $('f-date').value = e ? e.date : today();
    $('f-note').value = e ? e.note || '' : '';
    $('e-title').textContent = e ? 'Edit entry' : pre.category === 'savings' ? 'Add savings' : 'New entry';
    $('f-submit').textContent = e ? 'Save changes' : 'Save entry'; $('f-delete').hidden = !e;
    toggleGoal();
    var d = $('sheet-entry'); if (!d.open) d.showModal();
    setTimeout(function () { $('f-amount').focus(); }, 30);
  }
  function submitEntry(ev) {
    ev.preventDefault();
    var t = today(), input = { type: entryType, category: curCat(), amount: $('f-amount').value, date: $('f-date').value, note: $('f-note').value, goalId: $('f-goal').value };
    var v = C.validateEntry(input, t, state.goals), first = null;
    FIELDS.forEach(function (f) { var msg = v.errors[f[0]] || (f[0] === 'category' && v.errors.type) || ''; setErr('err-' + f[0], msg, f[1]); if (msg && !first) first = f[1] || 'f-cats'; });
    if (!v.ok) { var fe = first === 'f-cats' ? document.querySelector('#f-cats input') : $(first); if (fe) fe.focus(); return; }
    var now = Date.now(), id = editingId;
    if (id) {
      mutate(function (s) { s.entries = s.entries.map(function (x) { if (x.id !== id) return x; var n = { id: x.id, date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: x.createdAt, updatedAt: now }; if (v.value.goalId) n.goalId = v.value.goalId; return n; }); });
      $('sheet-entry').close(); toast('Entry updated.');
      return;
    }
    var e = { id: C.newId(), date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: now, updatedAt: now };
    if (v.value.goalId) e.goalId = v.value.goalId;
    var tok = 'add-' + e.id;
    mutate(function (s) { s.entries.push(e); }, tok);
    $('sheet-entry').close();
    var g = e.goalId ? goalOf(e.goalId) : null;
    toast((e.type === 'in' ? 'Added ' : e.category === 'savings' ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + (g ? ' for ' + g.name : ' · ' + cat(e.category).label) + '.', 'Undo', function () { if (undo(tok)) toast('Entry removed.'); });
  }
  function delEntry(id) {
    var e = state.entries.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var tok = 'del-' + id;
    mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== id; }); }, tok);
    toast('Deleted ' + cat(e.category).label + ' ' + inr(e.amountPaise) + '.', 'Undo', function () { if (undo(tok)) toast('Entry restored.'); });
  }

  // ---------- goal sheet ----------
  var GF = [['name', 'g-name'], ['target', 'g-target'], ['deadline', 'g-deadline']];
  function openGoal(id) {
    editingGoalId = id || null; var g = id ? goalOf(id) : null;
    $('goal-form').reset(); GF.forEach(function (f) { setErr('err-g-' + f[0], '', f[1]); });
    $('g-name').value = g ? g.name : ''; $('g-target').value = g ? String(g.targetPaise / 100) : ''; $('g-deadline').value = g ? g.deadline : ''; $('g-deadline').min = C.addDays(today(), 1);
    $('g-title').textContent = g ? 'Edit goal' : 'New goal'; $('g-submit').textContent = g ? 'Save changes' : 'Save goal'; $('g-delete').hidden = !g;
    var d = $('sheet-goal'); if (!d.open) d.showModal(); setTimeout(function () { $('g-name').focus(); }, 30);
  }
  function submitGoal(ev) {
    ev.preventDefault();
    var t = today(), v = C.validateGoal({ name: $('g-name').value, target: $('g-target').value, deadline: $('g-deadline').value }, t), first = null;
    GF.forEach(function (f) { setErr('err-g-' + f[0], v.errors[f[0]], f[1]); if (v.errors[f[0]] && !first) first = f[1]; });
    if (!v.ok) { $(first).focus(); return; }
    var id = editingGoalId;
    mutate(function (s) {
      if (id) s.goals = s.goals.map(function (x) { return x.id === id ? { id: x.id, name: v.value.name, targetPaise: v.value.targetPaise, deadline: v.value.deadline, createdAt: x.createdAt } : x; });
      else s.goals.push({ id: C.newId(), name: v.value.name, targetPaise: v.value.targetPaise, deadline: v.value.deadline, createdAt: Date.now() });
    });
    $('sheet-goal').close();
    toast(id ? 'Goal updated.' : 'Goal created: ' + v.value.name + ', ' + inr(v.value.targetPaise) + ' by ' + longDay(v.value.deadline) + '.');
    go('savings');
  }
  function delGoal(id) {
    var g = goalOf(id); if (!g) return;
    var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
    if (n && !window.confirm('Delete "' + g.name + '"? Its ' + n + ' savings ' + plural(n, 'entry', 'entries') + ' will be removed too, and that money goes back to your balance.')) return;
    var tok = 'delg-' + id;
    mutate(function (s) { s.goals = s.goals.filter(function (x) { return x.id !== id; }); s.entries = s.entries.filter(function (e) { return e.goalId !== id; }); }, tok);
    $('sheet-goal').close();
    toast('Deleted goal ' + g.name + '.', 'Undo', function () { if (undo(tok)) toast('Goal restored.'); });
  }

  // ---------- toast ----------
  var tt = null;
  function toast(msg, action, fn) {
    var el = $('toast'), a = $('toast-action'), dialogs = document.querySelectorAll('dialog[open]'), host = dialogs.length ? dialogs[dialogs.length - 1] : document.body;
    if (el.parentNode !== host) host.appendChild(el);
    $('toast-msg').textContent = msg;
    a.hidden = !action; a.textContent = action || ''; a.onclick = action ? function () { el.hidden = true; fn(); } : null;
    el.hidden = false; clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, action ? 7000 : 3200);
  }

  // ---------- navigation ----------
  var current = null;
  function go(tab) { if (location.hash !== '#' + tab) location.hash = tab; else show(tab, true); }
  function show(tab, focus) {
    if (!TABS[tab]) tab = 'overview';
    Object.keys(TABS).forEach(function (k) { $('s-' + k).hidden = k !== tab; });
    document.querySelectorAll('#nav a[data-tab]').forEach(function (a) { if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.setAttribute('data-tab', tab);
    document.title = (tab === 'overview' ? '' : TABS[tab] + ' · ') + 'Ledger · MoneyWise';
    if (current !== tab) { window.scrollTo(0, 0); drawCharts(); }
    if (focus && current !== null) { var h = $('s-' + tab).querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
    current = tab;
  }

  function drawCharts() { if (weekDays) weekChart(weekDays); indexChart(); }

  // ---------- render ----------
  function render(first) {
    renderOverview(!first); renderList(); renderSavings(); renderInsights();
    $('note-sample').hidden = !(state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (g) { return g.sample; }));
    fillGoalSel($('f-goal').value);
  }

  function boot() {
    var r = ST.load();
    if (!r.storageOk) $('note-storage').hidden = false;
    if (r.state) state = r.state; else { state = MW.sample.build(today()); ST.save(state); }
    fillCatFilter(); setType('out', '');

    // entry sheet
    $('btn-add').addEventListener('click', function () { openEntry(null); });
    ['f-out', 'f-in'].forEach(function (id) { $(id).addEventListener('change', function () { setType($(id).value, ''); setErr('err-category', ''); }); });
    $('f-today').addEventListener('click', function () { $('f-date').value = today(); });
    $('f-yday').addEventListener('click', function () { $('f-date').value = C.addDays(today(), -1); });
    $('entry-form').addEventListener('submit', submitEntry);
    $('f-delete').addEventListener('click', function () { var id = editingId; $('sheet-entry').close(); delEntry(id); });
    // goal sheet
    $('btn-goal').addEventListener('click', function () { openGoal(null); });
    $('goal-form').addEventListener('submit', submitGoal);
    $('g-delete').addEventListener('click', function () { delGoal(editingGoalId); });
    document.querySelectorAll('dialog [data-close]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
    document.querySelectorAll('dialog').forEach(function (d) {
      d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });
      d.addEventListener('close', function () { var el = $('toast'); if (el.parentNode === d) document.body.appendChild(el); if (d.id === 'sheet-entry') editingId = null; if (d.id === 'sheet-goal') editingGoalId = null; });
    });
    // budget
    $('budget-form').addEventListener('submit', function (ev) {
      ev.preventDefault(); var v = C.validateBudget($('b-amount').value);
      if (!v.ok) { setErr('err-budget', v.error, 'b-amount'); $('b-amount').focus(); return; }
      setErr('err-budget', '', 'b-amount'); $('b-amount').value = '';
      mutate(function (s) { s.budget = { monthlyPaise: v.paise }; }); toast('Budget set: ' + inr(v.paise) + ' a month.');
    });
    $('b-clear').addEventListener('click', function () { mutate(function (s) { s.budget = null; }); toast('Budget removed.'); });
    document.querySelectorAll('#cat-period button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); catChart(); }); });
    // filters
    $('q-search').addEventListener('input', function () { filt.q = $('q-search').value; listLimit = 40; renderList(); });
    document.querySelectorAll('#q-type button').forEach(function (b) { b.addEventListener('click', function () { filt.type = b.getAttribute('data-t'); syncFilters(); renderList(); }); });
    $('q-category').addEventListener('change', function () { filt.category = $('q-category').value; renderList(); });
    ['from', 'to'].forEach(function (k) { $('q-' + k).addEventListener('change', function () { filt[k] = $('q-' + k).value; renderList(); }); });
    document.querySelectorAll('.presets [data-p]').forEach(function (b) { b.addEventListener('click', function () { var p = b.getAttribute('data-p'), rg = range(p); filt.from = rg ? rg.from : ''; filt.to = rg ? rg.to : ''; syncFilters(); renderList(); }); });
    $('q-clear').addEventListener('click', clearFilters);
    $('list-more').addEventListener('click', function () { listLimit += 40; renderList(); });
    // menu
    function closeTools() { $('tools').open = false; }
    document.addEventListener('click', function (ev) { if (!$('tools').contains(ev.target)) closeTools(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && $('tools').open) { closeTools(); $('tools').querySelector('summary').focus(); } });
    $('t-sample').addEventListener('click', function () { closeTools(); var smp = MW.sample.build(today()); mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }).concat(smp.entries); s.goals = s.goals.filter(function (g) { return !g.sample; }).concat(smp.goals); if (!s.budget) s.budget = smp.budget; }); toast('Sample data loaded.'); });
    $('t-export').addEventListener('click', function () { closeTools(); var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast('Backup downloaded.'); });
    $('t-import').addEventListener('click', function () { closeTools(); $('file-import').click(); });
    $('file-import').addEventListener('change', function () { var f = this.files && this.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { var r2 = ST.importJSON(String(rd.result)); if (!r2.ok) { toast(r2.error); return; } mutate(function (s) { s.entries = r2.state.entries; s.goals = r2.state.goals; s.budget = r2.state.budget; }); toast('Imported ' + r2.state.entries.length + ' entries.' + (r2.dropped ? ' Skipped ' + r2.dropped + ' invalid.' : '')); }; rd.readAsText(f); this.value = ''; });
    $('t-reset').addEventListener('click', function () { closeTools(); if (!window.confirm('Delete ALL entries, goals and the budget from this browser? This cannot be undone.')) return; state = { entries: [], goals: [], budget: null }; ST.save(state); undoSnap = null; render(); toast('All data deleted.'); });
    $('btn-clear-sample').addEventListener('click', function () { mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); }); toast('Sample cleared. Add your first entry.'); });
    ST.onExternalChange(function (st) { state = st; render(); });
    var lastW = window.innerWidth, rz = null;
    window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(drawCharts, 120); });
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });

    render(true);
    show(location.hash.slice(1), false);
  }
  boot();
})();
