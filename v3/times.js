/* MoneyWise v3 "The Pocket Times": your pocket money reported as a daily newspaper.
   Every headline, chart and notice is written from your saved entries; filing a report reprints the paper.
   Data layer (core, storage, sample) is shared with the other views. */
(function () {
  'use strict';
  var MW = window.MW, C = MW.core, ST = MW.storage;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function E(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function S(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function inr(p) { return C.formatINR(p); }
  function today() { return C.todayISO(); }
  function cat(id) { return C.CAT[id] || { label: id }; }
  function plural(n, a, b) { return n === 1 ? a : b; }
  function day(iso) { var t = today(); if (iso === t) return 'today'; if (iso === C.addDays(t, -1)) return 'yesterday'; return WK[C.parseISO(iso).getDay()] + ' ' + C.formatDate(iso, t); }
  function longDay(iso) { var d = C.parseISO(iso); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (iso.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.getFullYear() : ''); }
  function titleCase(s) { return s.replace(/(^|[\s(“-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\b(Of|On|In|A|An|The|And|To|For|By|At|Vs)\b(?!$)/g, function (w, x, i) { return i === 0 ? w : w.toLowerCase(); }); }
  function link(label, fn, aria, cls) { var b = E('button', 'link' + (cls ? ' ' + cls : ''), label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; }

  // ---------- drawn icons (one stroke family) ----------
  var ICON = {
    info: 'M12 8h.01M11 11.5h1v5h1',
    warn: 'M12 7.5v5.5M12 16.2h.01',
    good: 'M8 12.4l2.7 2.7L16.2 9.5',
    up: 'M6 15l6-6 6 6',
    down: 'M6 9l6 6 6-6',
    flat: 'M6 12h12'
  };
  function icon(name, cls) {
    var s = S('svg', { viewBox: '0 0 24 24', class: 'ic ' + (cls || name), 'aria-hidden': 'true' });
    if (name === 'info' || name === 'warn' || name === 'good') s.appendChild(S('circle', { cx: 12, cy: 12, r: 9.2, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6 }));
    s.appendChild(S('path', { d: ICON[name], fill: 'none', stroke: 'currentColor', 'stroke-width': name === 'up' || name === 'down' || name === 'flat' ? 2.4 : 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return s;
  }
  function weatherIcon(kind) {
    var s = S('svg', { viewBox: '0 0 48 48', class: 'wx', 'aria-hidden': 'true' }), g = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    function p(d, extra) { var a = {}; for (var k in g) a[k] = g[k]; for (var k2 in extra || {}) a[k2] = extra[k2]; a.d = d; s.appendChild(S('path', a)); }
    var cloud = 'M14 34h20a7 7 0 0 0 0-14 10 10 0 0 0-19-2.5A8 8 0 0 0 14 34z';
    if (kind === 'sun') { s.appendChild(S('circle', { cx: 24, cy: 24, r: 8, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 })); p('M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5'); }
    else if (kind === 'partly') { s.appendChild(S('circle', { cx: 18, cy: 18, r: 6, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 })); p('M18 6v3M6 18h3M9.5 9.5l2 2M26.5 9.5l-2 2'); p('M18 38h18a6 6 0 0 0 0-12 9 9 0 0 0-16.5-2A7 7 0 0 0 18 38z', { fill: 'var(--paper)' }); }
    else if (kind === 'storm') { p(cloud); p('M25 30l-4 7h6l-4 7', { stroke: 'var(--red)' }); }
    else { p(cloud); p('M17 39l-2 4M25 39l-2 4M33 39l-2 4'); }
    return s;
  }
  function medal(on) {
    var s = S('svg', { viewBox: '0 0 32 32', class: 'medal' + (on ? ' on' : ''), 'aria-hidden': 'true' });
    s.appendChild(S('path', { d: 'M11 3l5 8 5-8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }));
    s.appendChild(S('circle', { cx: 16, cy: 20, r: 8.5, fill: on ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-dasharray': on ? '' : '2.5 2.5' }));
    if (on) s.appendChild(S('path', { d: 'M16 15.5l1.4 2.8 3 .4-2.2 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.2-2.1 3-.4z', fill: 'var(--paper)' }));
    return s;
  }

  // ---------- state ----------
  var state, undoSnap = null, undoOwner = null, catPeriod = 'all', editingId = null, editingGoalId = null, adsLimit = 30;
  var filt = { q: '', type: 'all', category: 'all', from: '', to: '' }, lastHeads = {};
  function snapshot() { return JSON.parse(JSON.stringify({ entries: state.entries, goals: state.goals, budget: state.budget })); }
  function mutate(fn, owner) { var before = snapshot(); fn(state); if (!ST.save(state)) $('note-storage').hidden = false; undoSnap = before; undoOwner = owner || null; render(true); }
  function undo(owner) { if (!undoSnap || undoOwner !== owner) return false; state = undoSnap; undoSnap = null; undoOwner = null; ST.save(state); render(true); return true; }

  // a headline that changed after the reader filed something is re-inked (the one animation on this page)
  function setHead(id, text, animate) {
    var el = $(id); if (el.textContent === text) return;
    el.textContent = text;
    if (animate && lastHeads[id] !== undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.remove('reink'); void el.offsetWidth; el.classList.add('reink'); }
    lastHeads[id] = text;
  }

  // ---------- periods ----------
  function range(p) {
    var t = today();
    if (p === 'week') return C.lastNDays(7, t);
    if (p === 'month') return { from: C.monthRange(t, 0).from, to: t };
    return null;
  }
  function inPeriod(p) { var r = range(p); return r ? state.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : state.entries; }

  // ---------- masthead, ticker ----------
  function renderMast() {
    var t = today(), d = C.parseISO(t), tot = C.totals(state.entries);
    $('m-date').textContent = DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    $('m-vol').textContent = 'Vol. ' + Math.max(1, d.getFullYear() - 2025) + ' · No. ' + state.entries.length;
    var l = $('ear-left'); clear(l);
    l.appendChild(E('span', 'ear-k', tot.balancePaise < 0 ? 'Overspent' : 'In hand'));
    l.appendChild(E('span', 'ear-v' + (tot.balancePaise < 0 ? ' neg' : ''), inr(Math.abs(tot.balancePaise))));
    l.appendChild(E('span', 'ear-s', 'after spending and savings'));
    var r = $('ear-right'); clear(r);
    var kind, line;
    if (!state.budget) { kind = 'cloud'; line = 'No budget set, so no forecast'; }
    else {
      var used = C.monthSpend(state.entries, t), pct = Math.round(used * 100 / state.budget.monthlyPaise);
      if (pct > 100) { kind = 'storm'; line = 'Storm: ' + inr(used - state.budget.monthlyPaise) + ' over budget'; }
      else if (pct >= 80) { kind = 'storm'; line = 'Storm warning: ' + pct + '% of budget used'; }
      else if (pct >= 55) { kind = 'partly'; line = 'Partly cloudy: ' + pct + '% of budget used'; }
      else { kind = 'sun'; line = 'Sunny: ' + pct + '% of budget used'; }
    }
    r.appendChild(weatherIcon(kind));
    var tx = E('span', 'ear-w'); tx.appendChild(E('span', 'ear-k', 'Budget weather')); tx.appendChild(E('span', 'ear-s', line)); r.appendChild(tx);
  }
  function renderTicker() {
    var t = today(), tot = C.totals(state.entries), tk = $('ticker'); clear(tk);
    var wk = C.lastNDays(7, t), thisW = C.spendBetween(state.entries, wk.from, wk.to), prevW = C.spendBetween(state.entries, C.addDays(wk.from, -7), C.addDays(wk.from, -1));
    var items = [['Received', inr(tot.inPaise), null], ['Spent', inr(tot.spentPaise), null], ['Saved for goals', inr(tot.savedPaise), null], ['Balance', inr(tot.balancePaise), tot.balancePaise < 0 ? 'down' : null],
      ['This week', inr(thisW), prevW ? (thisW > prevW ? 'up' : thisW < prevW ? 'down' : 'flat') : null, prevW ? (thisW === prevW ? 'level' : inr(Math.abs(thisW - prevW)) + (thisW > prevW ? ' more' : ' less') + ' than last week') : '']];
    if (state.budget) items.push(['Budget used', Math.round(C.monthSpend(state.entries, t) * 100 / state.budget.monthlyPaise) + '%', null]);
    var ul = E('ul', 'tick');
    items.forEach(function (x) {
      var li = E('li'); li.appendChild(E('span', 'tk-k', x[0])); var v = E('span', 'tk-v', x[1]); li.appendChild(v);
      if (x[2]) { var i = icon(x[2], 'tk-' + (x[0] === 'This week' ? (x[2] === 'up' ? 'bad' : 'good') : 'bad')); v.appendChild(i); if (x[3]) li.appendChild(E('span', 'sr', ', ' + x[3])); }
      ul.appendChild(li);
    });
    tk.appendChild(ul);
  }

  // ---------- front page ----------
  function leadStory() {
    var t = today(), tot = C.totals(state.entries), sts = C.goalStatuses(state, t), sp = C.spendByCategory(state.entries);
    var wk = C.lastNDays(7, t), thisW = C.spendBetween(state.entries, wk.from, wk.to), prevW = C.spendBetween(state.entries, C.addDays(wk.from, -7), C.addDays(wk.from, -1));
    var used = state.budget ? C.monthSpend(state.entries, t) : 0, active = sts.filter(function (s) { return s.state === 'active'; })[0];
    var top = sp.list[0];
    if (!state.entries.length) return { h: 'A Blank Page: Reader Yet to File a First Report', d: 'Record pocket money or an expense in the coupon below and this newspaper writes itself.' };
    var h, d;
    if (tot.balancePaise < 0) { h = 'Spending Outruns Pocket Money by ' + inr(-tot.balancePaise); d = inr(tot.inPaise) + ' came in, but ' + inr(tot.spentPaise + tot.savedPaise) + ' has gone out in spending and savings.'; }
    else if (state.budget && used > state.budget.monthlyPaise) { h = C.monthLabel(t) + ' Budget Breached by ' + inr(used - state.budget.monthlyPaise); d = inr(used) + ' spent this month against a limit of ' + inr(state.budget.monthlyPaise) + '.'; }
    else if (sts.some(function (s) { return s.state === 'overdue'; })) { var o = sts.filter(function (s) { return s.state === 'overdue'; })[0]; h = o.goal.name + ' Deadline Passes With ' + inr(o.neededPaise) + ' Still Missing'; d = 'The goal date was ' + longDay(o.goal.deadline) + '. Set a new date or keep saving.'; }
    else if (sts.some(function (s) { return s.state === 'due'; })) { var du = sts.filter(function (s) { return s.state === 'due'; })[0]; h = 'Final Day for ' + du.goal.name + ': ' + inr(du.neededPaise) + ' to Go'; d = inr(du.savedPaise) + ' of ' + inr(du.goal.targetPaise) + ' saved so far.'; }
    else if (top && top.pct >= 40) { h = titleCase(top.label) + ' ' + (top.plural ? 'Swallow ' : 'Swallows ') + top.pct + '% of Spending'; d = inr(top.paise) + ' of ' + inr(sp.totalPaise) + ' spent went on ' + top.label.toLowerCase() + (sp.list[1] ? '; ' + sp.list[1].label.toLowerCase() + ' is a distant second at ' + sp.list[1].pct + '%.' : '.'); }
    else if (prevW && thisW > prevW) { h = 'Spending Climbs ' + inr(thisW - prevW) + ' in a Week'; d = inr(thisW) + ' in the last seven days, up from ' + inr(prevW) + '.'; }
    else if (active) { h = active.goal.name + ' Fund ' + active.pct + '% There; ' + inr(active.perDayRupees * 100) + ' a Day Needed'; d = inr(active.savedPaise) + ' saved of ' + inr(active.goal.targetPaise) + ', with ' + active.daysLeft + ' days to go.'; }
    else { h = 'A Steady Week: ' + inr(thisW) + ' Spent, ' + inr(Math.max(tot.balancePaise, 0)) + ' in Hand'; d = 'No alarms on the money desk today.'; }
    return { h: h, d: d };
  }
  function leadBody() {
    var t = today(), tot = C.totals(state.entries), sts = C.goalStatuses(state, t), first = state.entries.reduce(function (m, e) { return e.date < m ? e.date : m; }, t);
    var wk = C.lastNDays(7, t), thisW = C.spendBetween(state.entries, wk.from, wk.to), prevW = C.spendBetween(state.entries, C.addDays(wk.from, -7), C.addDays(wk.from, -1));
    var paras = [];
    if (!state.entries.length) return ['Nothing has been reported yet. File your pocket money and your first expense, set a goal, and tomorrow’s front page will tell you where your money goes and how much to save each day.'];
    paras.push('Since ' + longDay(first) + ', the reader has received ' + inr(tot.inPaise) + ', spent ' + inr(tot.spentPaise) + ' and set aside ' + inr(tot.savedPaise) + ' for goals, leaving ' + (tot.balancePaise >= 0 ? inr(tot.balancePaise) + ' in hand.' : 'a shortfall of ' + inr(-tot.balancePaise) + '.'));
    var a = sts.filter(function (s) { return s.state === 'active'; })[0];
    if (a) paras.push('On the savings front, the ' + a.goal.name.toLowerCase() + ' fund stands at ' + inr(a.savedPaise) + ' of its ' + inr(a.goal.targetPaise) + ' target. With ' + a.daysLeft + ' ' + plural(a.daysLeft, 'day', 'days') + ' left before ' + longDay(a.goal.deadline) + ', the desk calculates ' + inr(a.perDayRupees * 100) + ' a day will close the gap of ' + inr(a.neededPaise) + '.');
    else if (!sts.length) paras.push('No savings goal is on the books yet. Placing a “Wanted” ad on the Goals desk turns any target into a daily saving figure.');
    if (thisW || prevW) paras.push('In the last seven days, today included, spending came to ' + inr(thisW) + (prevW ? ', ' + (thisW === prevW ? 'level with' : inr(Math.abs(thisW - prevW)) + (thisW > prevW ? ' more than' : ' less than')) + ' the week before.' : '.'));
    return paras;
  }
  var HATCH = ['food', 'travel', 'books', 'fun', 'shopping', 'recharge', 'other_out', 'savings'];
  function catChart() {
    var box = $('cat-chart'), sp = C.spendByCategory(inPeriod(catPeriod)); clear(box);
    document.querySelectorAll('#where-fig .tabs button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catPeriod)); });
    if (!sp.list.length) { box.appendChild(E('p', 'quiet', 'No spending ' + (catPeriod === 'all' ? 'yet' : catPeriod === 'week' ? 'this week' : 'this month') + '.')); return; }
    var max = sp.list[0].paise, ul = E('ul', 'hbars');
    ul.setAttribute('aria-label', 'Spending by category: ' + sp.list.map(function (x) { return x.label + ' ' + x.pct + '%'; }).join(', '));
    sp.list.forEach(function (x) {
      var li = E('li'), b = E('button', 'hb'); b.type = 'button';
      b.setAttribute('aria-label', x.label + ', ' + inr(x.paise) + ', ' + x.pct + '% of spending. Read these classifieds');
      b.appendChild(E('span', 'hb-l', x.label));
      var track = E('span', 'hb-t'), bar = E('span', 'hb-b h-' + (HATCH.indexOf(x.category) > -1 ? x.category : 'other_out')); bar.style.width = Math.max(2, x.paise * 100 / max) + '%'; track.appendChild(bar); b.appendChild(track);
      b.appendChild(E('span', 'hb-v', inr(x.paise))); b.appendChild(E('span', 'hb-p', x.pct + '%'));
      b.addEventListener('click', function () { var r = range(catPeriod); showClassifieds({ category: x.category, from: r ? r.from : '', to: r ? r.to : '' }); });
      li.appendChild(b); ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  function renderFront(anim) {
    var st = leadStory(), t = today();
    setHead('lead-h', st.h, anim);
    $('lead-deck').textContent = st.d;
    var now = new Date(); $('lead-by').textContent = 'By the Money Desk · Printed ' + now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    var body = $('lead-body'); clear(body); leadBody().forEach(function (p, i) { body.appendChild(E('p', i === 0 ? 'drop' : '', p)); });
    var a = C.buildAlerts(state, t).filter(function (x) { return x.id.indexOf('goal-') === 0 && x.level === 'info'; })[0], pull = $('pull');
    pull.hidden = !a; if (a) { clear(pull); pull.appendChild(E('p', '', '“' + a.text + '”')); pull.appendChild(E('cite', '', 'The Goals desk, on ' + (a.detail || '').split(' - ')[0])); }
    catChart();
  }
  function renderNotices() {
    var ol = $('notice-list'); clear(ol);
    C.buildAlerts(state, today()).forEach(function (a) {
      var li = E('li', 'notice ' + a.level); li.appendChild(icon(a.level === 'warn' ? 'warn' : a.level === 'good' ? 'good' : 'info'));
      var tx = E('div'); tx.appendChild(E('p', '', a.text)); if (a.detail) tx.appendChild(E('p', 'det', a.detail)); li.appendChild(tx); ol.appendChild(li);
    });
  }

  // ---------- goals desk ----------
  function renderGoals(anim) {
    var t = today(), sts = C.goalStatuses(state, t), w = $('wanted'); clear(w);
    var lead = sts.filter(function (s) { return s.state !== 'reached'; })[0] || sts[0];
    if (!lead) { setHead('goals-h', 'No Goal on the Books', anim); $('goals-deck').textContent = 'Place a “Wanted” ad below. The desk will work out how much to save each day.'; }
    else {
      var h = lead.state === 'reached' ? lead.goal.name + ' Fund Hits Its Target' : lead.state === 'active' ? lead.goal.name + ' Fund ' + lead.pct + '% There; ' + inr(lead.perDayRupees * 100) + ' a Day Needed' : lead.state === 'due' ? lead.goal.name + ': Due Today, ' + inr(lead.neededPaise) + ' Short' : lead.goal.name + ' Goal Overdue by ' + (-lead.daysLeft) + ' ' + plural(-lead.daysLeft, 'Day', 'Days');
      setHead('goals-h', h, anim);
      $('goals-deck').textContent = sts.length + ' ' + plural(sts.length, 'goal', 'goals') + ' on the books, nearest deadline first.';
    }
    sts.forEach(function (st) {
      var g = st.goal, ad = E('article', 'ad-box ' + st.state);
      var hd = E('div', 'ad-top'); hd.appendChild(E('h4', '', g.name)); hd.appendChild(E('span', 'ad-pct', st.pct + '%')); ad.appendChild(hd);
      ad.appendChild(E('p', 'ad-by', 'Wanted by ' + longDay(g.deadline) + ' · price ' + inr(g.targetPaise)));
      var th = E('div', 'thermo'); th.setAttribute('role', 'progressbar'); th.setAttribute('aria-valuemin', '0'); th.setAttribute('aria-valuemax', '100'); th.setAttribute('aria-valuenow', String(st.pct)); th.setAttribute('aria-label', g.name + ' progress');
      var fill = E('span', 'th-fill'); fill.style.width = Math.min(st.pctExact, 100) + '%'; th.appendChild(fill);
      [25, 50, 75].forEach(function (k) { var tk = E('span', 'th-tick'); tk.style.left = k + '%'; th.appendChild(tk); });
      ad.appendChild(th);
      var dl = E('dl', 'ad-stats');
      [['Raised', inr(st.savedPaise)], ['Still needed', inr(st.neededPaise)], [st.state === 'active' ? 'Per day' : 'Status', st.state === 'active' ? inr(st.perDayRupees * 100) : st.state === 'reached' ? 'Reached' : st.state === 'due' ? 'Due today' : 'Overdue']].forEach(function (x) { var dv = E('div'); dv.appendChild(E('dt', '', x[0])); dv.appendChild(E('dd', '', x[1])); dl.appendChild(dv); });
      ad.appendChild(dl);
      ad.appendChild(E('p', 'pace', paceLine(st)));
      var acts = E('p', 'ad-acts');
      if (st.state !== 'reached') { acts.appendChild(link('Deposit savings', function () { startReport({ type: 'out', category: 'savings', goalId: g.id }); }, 'Deposit savings for ' + g.name)); acts.appendChild(document.createTextNode(' · ')); }
      acts.appendChild(link('Amend', function () { startGoalEdit(g.id); }, 'Amend goal ' + g.name)); acts.appendChild(document.createTextNode(' · '));
      acts.appendChild(link('Withdraw ad', function () { delGoal(g.id); }, 'Delete goal ' + g.name, 'danger'));
      ad.appendChild(acts); w.appendChild(ad);
    });
  }
  function paceLine(st) {
    var t = today(), g = st.goal;
    if (st.state === 'reached') return 'Target met. The desk suggests a new ad.';
    if (st.state !== 'active') return 'Pick a new date with “Amend” to get a fresh daily figure.';
    var win = C.lastNDays(30, t), last30 = state.entries.reduce(function (s, e) { return s + (C.isSaving(e) && e.goalId === g.id && C.inRange(e.date, win.from, win.to) ? e.amountPaise : 0); }, 0);
    if (!last30) return 'Nothing deposited in the last 30 days. At ' + inr(st.perDayRupees * 100) + ' a day it lands on time.';
    var proj = st.savedPaise + Math.round(last30 / 30 * st.daysLeft);
    return proj >= g.targetPaise ? 'At the last 30 days’ pace, it arrives on time.' : 'At the last 30 days’ pace (' + inr(Math.round(last30 / 30 / 100) * 100) + ' a day), it would be ' + inr(g.targetPaise - proj) + ' short on the day.';
  }

  // ---------- markets ----------
  function renderMarkets(anim) {
    var t = today(), wk = C.lastNDays(7, t), days = C.dailySpend(state.entries, wk.from, wk.to), thisW = days.reduce(function (s, d) { return s + d.paise; }, 0);
    var prevW = C.spendBetween(state.entries, C.addDays(wk.from, -7), C.addDays(wk.from, -1));
    var busiest = days.slice().sort(function (a, b) { return b.paise - a.paise; })[0];
    var h = !thisW && !prevW ? 'Quiet Week on the Money Markets' : !prevW ? inr(thisW) + ' Spent in a Week' : thisW > prevW ? 'Spending Rises ' + inr(thisW - prevW) + ' on the Week' : thisW < prevW ? 'Spending Falls ' + inr(prevW - thisW) + ' on the Week' : 'Spending Holds Level at ' + inr(thisW);
    setHead('markets-h', h, anim);
    var free = days.filter(function (d) { return !d.paise; }).length;
    $('markets-deck').textContent = inr(thisW) + ' in the last seven days against ' + inr(prevW) + ' the week before. ' + (busiest && busiest.paise ? 'Busiest day: ' + DAYS[C.parseISO(busiest.date).getDay()] + ' (' + inr(busiest.paise) + '). ' : '') + free + ' no-spend ' + plural(free, 'day', 'days') + '.';
    weekChart(days); indexChart(); renderBudget();
  }
  function weekChart(days) {
    var box = $('week-chart'); clear(box); var t = today();
    var W = 560, H = 200, pl = 8, pr = 8, pt = 22, pb = 26, max = Math.max.apply(null, days.map(function (d) { return d.paise; }).concat([100])), bw = (W - pl - pr) / 7 * 0.56;
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending per day, last 7 days: ' + days.map(function (d) { return WK[C.parseISO(d.date).getDay()] + ' ' + inr(d.paise); }).join(', ') });
    s.appendChild(S('line', { x1: pl, x2: W - pr, y1: H - pb, y2: H - pb, class: 'axis' }));
    days.forEach(function (d, i) {
      var cx = pl + (i + 0.5) * (W - pl - pr) / 7, h = d.paise ? Math.max(3, (H - pb - pt) * d.paise / max) : 0, y = H - pb - h, now = d.date === t;
      if (h) { var r = S('rect', { x: cx - bw / 2, y: y, width: bw, height: h, class: 'bar' + (now ? ' now' : '') }); var tt = S('title', {}); tt.textContent = longDay(d.date) + ': ' + inr(d.paise); r.appendChild(tt); s.appendChild(r); }
      var v = S('text', { x: cx, y: h ? y - 6 : H - pb - 6, class: 'val', 'text-anchor': 'middle' }); v.textContent = d.paise ? inr(d.paise) : 'nil'; s.appendChild(v);
      var l = S('text', { x: cx, y: H - 8, class: 'lab' + (now ? ' now' : ''), 'text-anchor': 'middle' }); l.textContent = now ? 'Today' : WK[C.parseISO(d.date).getDay()]; s.appendChild(l);
    });
    box.appendChild(s);
  }
  function indexChart() {
    var box = $('index-chart'); clear(box); var t = today();
    var mon = C.addDays(t, -((C.parseISO(t).getDay() + 6) % 7)), weeks = [];
    for (var i = 11; i >= 0; i--) { var f = C.addDays(mon, -7 * i), to = C.addDays(f, 6); weeks.push({ from: f, paise: C.spendBetween(state.entries, f, to > t ? t : to) }); }
    var W = 560, H = 190, pl = 46, pr = 14, pt = 16, pb = 26, max = Math.max.apply(null, weeks.map(function (w) { return w.paise; }).concat([100]));
    var nice = Math.ceil(max / 100 / 4) * 4 * 100; if (!nice) nice = 400;
    var x = function (i) { return pl + i * (W - pl - pr) / 11; }, y = function (v) { return H - pb - (H - pb - pt) * v / nice; };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Weekly spending for 12 weeks, from ' + inr(weeks[0].paise) + ' to ' + inr(weeks[11].paise) + ' this week' });
    [0, 0.5, 1].forEach(function (k) { var yy = y(nice * k); s.appendChild(S('line', { x1: pl, x2: W - pr, y1: yy, y2: yy, class: k ? 'grid' : 'axis' })); var tl = S('text', { x: pl - 6, y: yy + 4, class: 'lab', 'text-anchor': 'end' }); tl.textContent = inr(nice * k).replace('.00', ''); s.appendChild(tl); });
    var d = weeks.map(function (w, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(w.paise).toFixed(1); }).join(' ');
    s.appendChild(S('path', { d: d + ' L' + x(11) + ' ' + (H - pb) + ' L' + x(0) + ' ' + (H - pb) + 'Z', class: 'area' }));
    s.appendChild(S('path', { d: d, class: 'line' }));
    weeks.forEach(function (w, i) { var c = S('circle', { cx: x(i), cy: y(w.paise), r: i === 11 ? 4.5 : 2.6, class: 'pt' + (i === 11 ? ' now' : '') }); var tt = S('title', {}); tt.textContent = 'Week of ' + C.formatDate(w.from, t) + ': ' + inr(w.paise); c.appendChild(tt); s.appendChild(c); });
    [0, 6, 11].forEach(function (i) { var tl = S('text', { x: x(i), y: H - 8, class: 'lab', 'text-anchor': i === 0 ? 'start' : i === 11 ? 'end' : 'middle' }); tl.textContent = i === 11 ? 'This week' : C.formatDate(weeks[i].from, t); s.appendChild(tl); });
    box.appendChild(s);
  }
  function renderBudget() {
    var t = today(), v = $('budget-view'); clear(v);
    $('b-clear').hidden = !state.budget;
    if (!state.budget) { v.appendChild(E('p', 'quiet', 'No monthly budget set. Set one and the weather box up top turns stormy at 80%.')); return; }
    var used = C.monthSpend(state.entries, t), B = state.budget.monthlyPaise, pct = used * 100 / B, r = C.monthRange(t, 0);
    var pace = Math.min((C.daysBetween(r.from, t) + 1) / (C.daysBetween(r.from, r.to) + 1) * 100, 100);
    v.appendChild(E('p', 'bud-line', inr(used) + ' of ' + inr(B) + ' used in ' + C.monthLabel(t) + ' (' + Math.round(pct) + '%)'));
    var bar = E('div', 'thermo bud'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(Math.round(Math.min(pct, 100)))); bar.setAttribute('aria-label', 'Monthly budget used');
    var f = E('span', 'th-fill' + (pct >= 100 ? ' over' : pct >= 80 ? ' warn' : '')); f.style.width = Math.min(pct, 100) + '%'; bar.appendChild(f);
    var pm = E('span', 'th-pace'); pm.style.left = pace + '%'; pm.title = 'Even pace for today'; bar.appendChild(pm); v.appendChild(bar);
    var expect = Math.round(B * pace / 100 / 100) * 100;
    v.appendChild(E('p', 'quiet', used > B ? 'Over the limit by ' + inr(used - B) + '.' : used > expect ? inr(Math.round((used - expect) / 100) * 100) + ' ahead of an even pace (the line marks where you’d be at ' + inr(expect) + ').' : 'Within an even pace; ' + inr(B - used) + ' left for the month.'));
  }

  // ---------- advice, honours ----------
  function renderAdvice() {
    var b = $('advice-body'); clear(b);
    b.appendChild(E('p', '', 'Dear Puzzled,'));
    C.coachTips(state, today()).forEach(function (x) { b.appendChild(E('p', '', x)); });
    b.appendChild(E('p', 'sig', 'Pocket'));
  }
  function renderHonours() {
    var t = today(), n = C.noSpendStreak(state.entries, t), bs = C.badges(state, t), ul = $('medals'); clear(ul);
    $('streak').textContent = n ? 'No-spend streak: ' + n + ' ' + plural(n, 'day', 'days') + ' and counting.' : 'No-spend streak: none today. A day without spending starts one.';
    bs.forEach(function (x) { var li = E('li', x.earned ? 'on' : ''); li.appendChild(medal(x.earned)); li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (earned)' : ' (not yet)')); ul.appendChild(li); });
  }

  // ---------- classifieds ----------
  function fillCats(sel, type, withAll) {
    clear(sel);
    if (withAll) { var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a); [['Received', C.IN_CATS], ['Spent', C.OUT_CATS]].forEach(function (g) { var og = E('optgroup'); og.label = g[0]; g[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); }); return; }
    var ph = E('option', '', 'Choose a category'); ph.value = ''; sel.appendChild(ph);
    (type === 'in' ? C.IN_CATS : C.OUT_CATS).forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; sel.appendChild(o); });
  }
  function syncFilters() { $('q-search').value = filt.q; $('q-type').value = filt.type; $('q-category').value = filt.category; $('q-from').value = filt.from; $('q-to').value = filt.to; }
  function showClassifieds(f) { filt = { q: f.q || '', type: f.type || 'all', category: f.category || 'all', from: f.from || '', to: f.to || '' }; adsLimit = 30; syncFilters(); renderAds(); $('classifieds').scrollIntoView({ block: 'start' }); }
  function renderAds() {
    var t = today(), v = C.validateFilter(filt), f = { q: filt.q, type: filt.type, category: filt.category, from: v.ok ? filt.from : '', to: v.ok ? filt.to : '' };
    $('err-filter').textContent = v.errors.range || v.errors.from || v.errors.to || '';
    var wk = C.lastNDays(7, t), mo = range('month');
    document.querySelectorAll('.presets [data-p]').forEach(function (b) { var p = b.getAttribute('data-p'); b.setAttribute('aria-pressed', String(p === 'all' ? !filt.from && !filt.to : p === 'week' ? filt.from === wk.from && filt.to === wk.to : filt.from === mo.from && filt.to === mo.to)); });
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), ul = $('ads'); clear(ul);
    var inP = 0, outP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else outP += e.amountPaise; });
    $('c-sum').textContent = !state.entries.length ? 'No classifieds yet. File a report to print the first one.' : rows.length + ' of ' + state.entries.length + ' ' + plural(state.entries.length, 'entry', 'entries') + ', newest first. Received ' + inr(inP) + ', paid out ' + inr(outP) + '.';
    if (!rows.length && state.entries.length) ul.appendChild(E('li', 'quiet', 'No classifieds match. Try clearing the filters.'));
    var cur = null;
    rows.slice(0, adsLimit).forEach(function (e) {
      if (e.date !== cur) { cur = e.date; ul.appendChild(E('li', 'ad-date', longDay(e.date))); }
      var c = cat(e.category), goal = e.goalId ? state.goals.filter(function (g) { return g.id === e.goalId; })[0] : null, li = E('li', 'ad ' + (e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out'));
      li.setAttribute('data-id', e.id);
      var p = E('p');
      p.appendChild(E('b', 'ad-h', (e.note || (e.category === 'savings' ? 'Saved for ' + (goal ? goal.name : 'a goal') : c.label)) + '.'));
      p.appendChild(document.createTextNode(' ' + (e.category === 'savings' ? 'Into the ' + (goal ? goal.name : 'goal') + ' fund' : c.label) + '. ' + (e.type === 'in' ? 'Received ' : e.category === 'savings' ? 'Deposited ' : 'Paid ')));
      p.appendChild(E('b', 'ad-amt', inr(e.amountPaise)));
      p.appendChild(document.createTextNode('.'));
      li.appendChild(p);
      var lab = c.label + ' ' + inr(e.amountPaise) + ' on ' + C.formatDate(e.date, t), acts = E('p', 'ad-acts');
      acts.appendChild(link('Correct', function () { startEdit(e.id); }, 'Correct ' + lab)); acts.appendChild(document.createTextNode(' · '));
      acts.appendChild(link('Retract', function () { delEntry(e.id); }, 'Delete ' + lab, 'danger'));
      li.appendChild(acts); ul.appendChild(li);
    });
    var more = $('ads-more'); more.hidden = rows.length <= adsLimit; more.textContent = 'Print ' + Math.min(30, rows.length - adsLimit) + ' more';
  }

  // ---------- file a report ----------
  var FIELDS = [['amount', 'f-amount'], ['category', 'f-category'], ['goalId', 'f-goal'], ['date', 'f-date'], ['note', 'f-note']];
  function curType() { return $('f-in').checked ? 'in' : 'out'; }
  function setErr(id, msg, input) { $(id).textContent = msg || ''; if (input) { if (msg) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); } }
  function fillGoalSel(val) { var sel = $('f-goal'); clear(sel); var o = E('option', '', state.goals.length ? 'Choose a goal' : 'No goals yet: place a Wanted ad first'); o.value = ''; sel.appendChild(o); state.goals.forEach(function (g) { var x = E('option', '', g.name); x.value = g.id; if (g.id === val) x.selected = true; sel.appendChild(x); }); }
  function onType() { var keep = $('f-category').value; fillCats($('f-category'), curType()); if (C.CAT[keep] && C.CAT[keep].type === curType()) $('f-category').value = keep; onCat(); }
  function onCat() { $('f-goal-wrap').hidden = $('f-category').value !== 'savings'; }
  function resetReport() {
    editingId = null; $('entry-form').reset(); $('f-out').checked = true; onType(); fillGoalSel('');
    $('f-date').value = today(); $('f-date').max = today(); FIELDS.forEach(function (f) { setErr('err-' + f[0], '', f[1]); });
    $('report-h').textContent = 'File a report'; $('report-sub').textContent = 'Every rupee in or out. The paper is reprinted the moment you file.'; $('f-submit').textContent = 'File report'; $('f-cancel').hidden = true;
    $('report').classList.remove('editing');
  }
  function startReport(pre) {
    resetReport();
    if (pre.type === 'in') $('f-in').checked = true; onType();
    if (pre.category) { $('f-category').value = pre.category; onCat(); }
    if (pre.goalId) fillGoalSel(pre.goalId);
    focusReport();
  }
  function focusReport() { $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); setTimeout(function () { $('f-amount').focus({ preventScroll: true }); }, 350); }
  function startEdit(id) {
    var e = state.entries.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    resetReport(); editingId = id;
    (e.type === 'in' ? $('f-in') : $('f-out')).checked = true; onType();
    $('f-category').value = e.category; onCat(); fillGoalSel(e.goalId);
    $('f-amount').value = String(e.amountPaise / 100); $('f-date').value = e.date; $('f-note').value = e.note || '';
    $('report-h').textContent = 'Correction to the record'; $('report-sub').textContent = 'Fix the ' + cat(e.category).label.toLowerCase() + ' entry of ' + longDay(e.date) + '. The whole paper updates when you file.';
    $('f-submit').textContent = 'File correction'; $('f-cancel').hidden = false; $('report').classList.add('editing');
    focusReport();
  }
  function submitReport(ev) {
    ev.preventDefault();
    var t = today(), input = { type: curType(), category: $('f-category').value, amount: $('f-amount').value, date: $('f-date').value, note: $('f-note').value, goalId: $('f-goal').value };
    var v = C.validateEntry(input, t, state.goals), first = null;
    FIELDS.forEach(function (f) { var msg = v.errors[f[0]] || (f[0] === 'category' && v.errors.type) || ''; setErr('err-' + f[0], msg, f[1]); if (msg && !first) first = f[1]; });
    if (!v.ok) { $(first).focus(); return; }
    var now = Date.now(), id = editingId;
    if (id) {
      mutate(function (s) { s.entries = s.entries.map(function (x) { if (x.id !== id) return x; var n = { id: x.id, date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: x.createdAt, updatedAt: now }; if (v.value.goalId) n.goalId = v.value.goalId; return n; }); });
      resetReport(); toast('Correction printed. Totals, charts and notices are updated.');
    } else {
      var e = { id: C.newId(), date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: now, updatedAt: now };
      if (v.value.goalId) e.goalId = v.value.goalId;
      var tok = 'add-' + e.id;
      mutate(function (s) { s.entries.push(e); }, tok);
      var keepType = curType(); resetReport(); if (keepType === 'in') { $('f-in').checked = true; onType(); }
      toast('Report filed: ' + (e.type === 'in' ? '+' : '−') + inr(e.amountPaise) + ', ' + cat(e.category).label + ', ' + day(e.date) + '. Front page reprinted.', 'Undo', function () { if (undo(tok)) toast('Report withdrawn.'); });
      $('f-amount').focus();
    }
  }
  function delEntry(id) {
    var e = state.entries.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    if (editingId === id) resetReport();
    var tok = 'del-' + id;
    mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== id; }); }, tok);
    toast('Retracted: ' + cat(e.category).label + ' ' + inr(e.amountPaise) + ', ' + day(e.date) + '.', 'Undo', function () { if (undo(tok)) toast('Retraction withdrawn. Entry restored.'); });
  }

  // ---------- goals form ----------
  var GF = [['name', 'g-name'], ['target', 'g-target'], ['deadline', 'g-deadline']];
  function resetGoalForm() { editingGoalId = null; $('goal-form').reset(); GF.forEach(function (f) { setErr('err-g-' + f[0], '', f[1]); }); $('g-deadline').min = C.addDays(today(), 1); $('g-submit').textContent = 'Place ad'; $('g-cancel').hidden = true; }
  function startGoalEdit(id) {
    var g = state.goals.filter(function (x) { return x.id === id; })[0]; if (!g) return;
    resetGoalForm(); editingGoalId = id; $('goal-coupon').open = true;
    $('g-name').value = g.name; $('g-target').value = String(g.targetPaise / 100); $('g-deadline').value = g.deadline;
    $('g-submit').textContent = 'Amend ad'; $('g-cancel').hidden = false;
    $('goal-coupon').scrollIntoView({ block: 'center' }); $('g-name').focus({ preventScroll: true });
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
    resetGoalForm(); $('goal-coupon').open = false;
    toast(id ? 'Ad amended: ' + v.value.name + '.' : 'Wanted ad placed: ' + v.value.name + ', ' + inr(v.value.targetPaise) + ' by ' + longDay(v.value.deadline) + '.');
    $('goals').scrollIntoView({ block: 'start' });
  }
  function delGoal(id) {
    var g = state.goals.filter(function (x) { return x.id === id; })[0]; if (!g) return;
    var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
    if (n && !window.confirm('Withdraw the ad for "' + g.name + '"? Its ' + n + ' savings ' + plural(n, 'entry', 'entries') + ' will be removed too, and that money returns to your balance.')) return;
    var tok = 'delg-' + id;
    mutate(function (s) { s.goals = s.goals.filter(function (x) { return x.id !== id; }); s.entries = s.entries.filter(function (e) { return e.goalId !== id; }); }, tok);
    toast('Ad withdrawn: ' + g.name + '.', 'Undo', function () { if (undo(tok)) toast('Ad restored.'); });
  }

  // ---------- toast ----------
  var tt = null;
  function toast(msg, action, fn) {
    var el = $('toast'), a = $('toast-action'); $('toast-msg').textContent = msg;
    a.hidden = !action; a.textContent = action || ''; a.onclick = action ? function () { el.hidden = true; fn(); } : null;
    el.hidden = false; clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, action ? 8000 : 3500);
  }

  // ---------- render ----------
  function render(anim) {
    renderMast(); renderTicker(); renderFront(anim); renderNotices(); renderGoals(anim); renderMarkets(anim); renderAdvice(); renderHonours(); renderAds();
    $('note-sample').hidden = !(state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (g) { return g.sample; }));
    var gv = $('f-goal').value; fillGoalSel(gv);
  }

  function boot() {
    var r = ST.load();
    if (!r.storageOk) $('note-storage').hidden = false;
    if (r.state) state = r.state; else { state = MW.sample.build(today()); ST.save(state); }
    fillCats($('q-category'), null, true);
    resetReport(); resetGoalForm();
    document.querySelectorAll('input[name=type]').forEach(function (x) { x.addEventListener('change', function () { onType(); setErr('err-category', '', 'f-category'); }); });
    $('f-category').addEventListener('change', function () { onCat(); setErr('err-category', '', 'f-category'); });
    $('f-today').addEventListener('click', function () { $('f-date').value = today(); });
    $('f-yday').addEventListener('click', function () { $('f-date').value = C.addDays(today(), -1); });
    $('entry-form').addEventListener('submit', submitReport);
    $('f-cancel').addEventListener('click', function () { var id = editingId; resetReport(); var row = document.querySelector('.ad[data-id="' + id + '"]'); if (row) row.scrollIntoView({ block: 'center' }); });
    $('btn-file').addEventListener('click', function (ev) { ev.preventDefault(); if (!editingId) resetReport(); focusReport(); });
    $('goal-form').addEventListener('submit', submitGoal);
    $('g-cancel').addEventListener('click', function () { resetGoalForm(); $('goal-coupon').open = false; });
    $('budget-form').addEventListener('submit', function (ev) {
      ev.preventDefault(); var v = C.validateBudget($('b-amount').value);
      if (!v.ok) { setErr('err-budget', v.error, 'b-amount'); $('b-amount').focus(); return; }
      setErr('err-budget', '', 'b-amount'); $('b-amount').value = '';
      mutate(function (s) { s.budget = { monthlyPaise: v.paise }; }); toast('Budget set at ' + inr(v.paise) + ' a month.');
    });
    $('b-clear').addEventListener('click', function () { mutate(function (s) { s.budget = null; }); toast('Budget removed.'); });
    document.querySelectorAll('#where-fig .tabs button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); catChart(); }); });

    $('q-search').addEventListener('input', function () { filt.q = $('q-search').value; adsLimit = 30; renderAds(); });
    $('q-type').addEventListener('change', function () { filt.type = $('q-type').value; renderAds(); });
    $('q-category').addEventListener('change', function () { filt.category = $('q-category').value; renderAds(); });
    ['from', 'to'].forEach(function (k) { $('q-' + k).addEventListener('change', function () { filt[k] = $('q-' + k).value; renderAds(); }); });
    document.querySelectorAll('.presets [data-p]').forEach(function (b) { b.addEventListener('click', function () { var p = b.getAttribute('data-p'), t = today(); if (p === 'all') { filt.from = ''; filt.to = ''; } else { var rg = p === 'week' ? C.lastNDays(7, t) : range('month'); filt.from = rg.from; filt.to = rg.to; } syncFilters(); renderAds(); }); });
    $('q-clear').addEventListener('click', function () { filt = { q: '', type: 'all', category: 'all', from: '', to: '' }; syncFilters(); renderAds(); });
    $('ads-more').addEventListener('click', function () { adsLimit += 30; renderAds(); });

    function closeTools() { $('tools').open = false; }
    document.addEventListener('click', function (ev) { if (!$('tools').contains(ev.target)) closeTools(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && $('tools').open) { closeTools(); $('tools').querySelector('summary').focus(); } });
    $('t-sample').addEventListener('click', function () { closeTools(); var smp = MW.sample.build(today()); mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }).concat(smp.entries); s.goals = s.goals.filter(function (g) { return !g.sample; }).concat(smp.goals); if (!s.budget) s.budget = smp.budget; }); toast('Sample edition printed.'); });
    $('t-export').addEventListener('click', function () { closeTools(); var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast('Backup downloaded.'); });
    $('t-import').addEventListener('click', function () { closeTools(); $('file-import').click(); });
    $('file-import').addEventListener('change', function () { var f = this.files && this.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { var r2 = ST.importJSON(String(rd.result)); if (!r2.ok) { toast(r2.error); return; } mutate(function (s) { s.entries = r2.state.entries; s.goals = r2.state.goals; s.budget = r2.state.budget; }); toast('Imported ' + r2.state.entries.length + ' entries.' + (r2.dropped ? ' Skipped ' + r2.dropped + ' invalid.' : '')); }; rd.readAsText(f); this.value = ''; });
    $('t-reset').addEventListener('click', function () { closeTools(); if (!window.confirm('Delete ALL entries, goals and the budget from this browser? This cannot be undone.')) return; state = { entries: [], goals: [], budget: null }; ST.save(state); undoSnap = null; resetReport(); render(true); toast('All data deleted. A fresh edition awaits.'); });
    $('btn-clear-sample').addEventListener('click', function () { mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); }); toast('Sample cleared. File your first report.'); });
    ST.onExternalChange(function (st) { state = st; render(false); });
    render(false);
  }
  boot();
})();
