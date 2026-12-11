/* MoneyWise v3 "The Pocket Times": your money as a daily paper, built as an app.
   Rule of the paper: every figure is printed once, in the section it belongs to.
   Front page = what matters now (headline, notices, where it went). Classifieds = every entry.
   Goals = what you are saving for. Markets = patterns over time. Settings = everything you can change. */
(function () {
  'use strict';
  var MW = window.MW, C = MW.core, ST = MW.storage, TH = MW.theme;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var TABS = { front: 'Front page', classifieds: 'Classifieds', goals: 'Wanted', markets: 'Markets', settings: 'Settings' };
  var HATCH = ['food', 'travel', 'books', 'fun', 'shopping', 'recharge', 'other_out'];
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
  function titleCase(s) { return s.replace(/(^|[\s(“-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\b(Of|On|In|A|An|The|And|To|For|By|At)\b(?!$)/g, function (w, x, i) { return i === 0 ? w : w.toLowerCase(); }); }
  function btn(label, cls, fn, aria) { var b = E('button', cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; }
  function goalOf(id) { return state.goals.filter(function (g) { return g.id === id; })[0]; }
  function dash(s) { return s.replace(/ - /g, ' — ').replace(/"([^"]*)"/g, '“$1”'); }

  // ---------- drawn icons ----------
  var ICON = { info: 'M12 8h.01M11 11.5h1v5h1', warn: 'M12 7.5v5.5M12 16.2h.01', good: 'M8 12.4l2.7 2.7L16.2 9.5' };
  function icon(name) {
    var s = S('svg', { viewBox: '0 0 24 24', class: 'ic', 'aria-hidden': 'true' });
    s.appendChild(S('circle', { cx: 12, cy: 12, r: 9.2, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6 }));
    s.appendChild(S('path', { d: ICON[name], fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return s;
  }
  function chev() { var s = S('svg', { viewBox: '0 0 16 16', class: 'chev', 'aria-hidden': 'true' }); s.appendChild(S('path', { d: 'M6 3l5 5-5 5' })); return s; }
  function weatherIcon(kind) {
    var s = S('svg', { viewBox: '0 0 48 48', class: 'wx', 'aria-hidden': 'true' }), g = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    function p(d, extra) { var a = {}, k; for (k in g) a[k] = g[k]; for (k in extra || {}) a[k] = extra[k]; a.d = d; s.appendChild(S('path', a)); }
    var cloud = 'M14 34h20a7 7 0 0 0 0-14 10 10 0 0 0-19-2.5A8 8 0 0 0 14 34z';
    if (kind === 'sun') { s.appendChild(S('circle', { cx: 24, cy: 24, r: 8, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2 })); p('M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5'); }
    else if (kind === 'partly') { s.appendChild(S('circle', { cx: 18, cy: 18, r: 6, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2 })); p('M18 6v3M6 18h3M9.5 9.5l2 2M26.5 9.5l-2 2'); p('M18 38h18a6 6 0 0 0 0-12 9 9 0 0 0-16.5-2A7 7 0 0 0 18 38z', { fill: 'var(--paper)' }); }
    else if (kind === 'storm') { p(cloud); p('M25 30l-4 7h6l-4 7'); }
    else { p(cloud); }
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
  var state, undoSnap = null, undoOwner = null, catPeriod = 'all', editingId = null, editingGoalId = null, listLimit = 40, entryType = 'out', weekDays = null, lastHead = null;
  var filt = { q: '', type: 'all', category: 'all', from: '', to: '' }, datesOpen = false;
  function snapshot() { return JSON.parse(JSON.stringify({ entries: state.entries, goals: state.goals, budget: state.budget })); }
  function mutate(fn, owner) { var before = snapshot(); fn(state); if (!ST.save(state)) $('note-storage').hidden = false; undoSnap = before; undoOwner = owner || null; render(); }
  function undo(owner) { if (!undoSnap || undoOwner !== owner) return false; state = undoSnap; undoSnap = null; undoOwner = null; ST.save(state); render(); return true; }

  function range(p) { var t = today(); if (p === 'week') return C.lastNDays(7, t); if (p === 'month') return { from: C.monthRange(t, 0).from, to: t }; return null; }
  function inPeriod(p) { var r = range(p); return r ? state.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : state.entries; }
  function weekPair() { var t = today(), wk = C.lastNDays(7, t); return { wk: wk, now: C.spendBetween(state.entries, wk.from, wk.to), prev: C.spendBetween(state.entries, C.addDays(wk.from, -7), C.addDays(wk.from, -1)) }; }
  function thermo(pctExact, label, cls, ticks) {
    var th = E('div', 'thermo' + (cls ? ' ' + cls : '')), v = Math.max(0, Math.min(pctExact, 100));
    th.setAttribute('role', 'progressbar'); th.setAttribute('aria-valuemin', '0'); th.setAttribute('aria-valuemax', '100'); th.setAttribute('aria-valuenow', String(Math.round(v))); th.setAttribute('aria-label', label);
    var f = E('span', 'th-fill'); f.style.width = v + '%'; th.appendChild(f);
    if (ticks) [25, 50, 75].forEach(function (k) { var tk = E('span', 'th-tick'); tk.style.left = k + '%'; th.appendChild(tk); });
    return th;
  }
  function tips() { return C.coachTips(state, today()).map(dash); }
  function trimTip() { return tips().filter(function (x) { return x.indexOf('Trimming ') === 0; })[0] || null; }

  // ---------- the lead story: the most important thing right now ----------
  function wordsFor(p) { return p >= 75 ? 'Three Quarters' : p >= 60 ? 'Most' : p >= 48 ? 'Half' : 'Nearly Half'; }
  function lead() {
    var t = today(), tot = C.totals(state.entries), sts = C.goalStatuses(state, t), sp = C.spendByCategory(state.entries), wp = weekPair();
    var B = state.budget ? state.budget.monthlyPaise : 0, used = B ? C.monthSpend(state.entries, t) : 0, top = sp.list[0];
    var first = function (st) { return sts.filter(function (s) { return s.state === st; })[0]; };
    if (!state.entries.length) return { h: 'A Blank Page: File Your First Report', d: 'Tap File to record pocket money or something you bought, and this paper writes itself.', id: null };
    if (tot.balancePaise < 0) return { h: 'Spending Outruns Pocket Money by ' + inr(-tot.balancePaise), d: 'File any money you received but have not recorded yet, or hold off spending until your next pocket money.', id: 'negative' };
    if (B && used > B) { var dl = C.daysBetween(t, C.monthRange(t, 0).to) + 1; return { h: C.monthLabel(t) + ' Budget Breached by ' + inr(used - B), d: dl + ' ' + plural(dl, 'day', 'days') + ' of ' + C.monthLabel(t) + ' remain. A few no-spend days will stop it growing.', id: 'budget' }; }
    var o = first('overdue'); if (o) return { h: o.goal.name + ' Deadline Passes With ' + inr(o.neededPaise) + ' Still Missing', d: 'Edit the goal and pick a new date to get a fresh daily figure.', id: 'goal-' + o.goal.id };
    var du = first('due'); if (du) return { h: 'Final Day for ' + du.goal.name + ': ' + inr(du.neededPaise) + ' to Go', d: 'Add whatever you can today, or move the date if it can wait.', id: 'goal-' + du.goal.id };
    if (top && top.pct >= 40) return { h: titleCase(top.label) + (top.plural ? ' Swallow ' : ' Swallows ') + wordsFor(top.pct) + ' of Spending', d: trimTip() || 'The chart below has the full breakdown.', id: 'share', tip: true };
    if (wp.prev && wp.now > wp.prev) {
      var wsp = C.spendByCategory(inPeriod('week')).list[0];
      return { h: 'Spending Climbs ' + inr(wp.now - wp.prev) + ' in a Week', d: wsp ? 'Most of it went on ' + wsp.label.toLowerCase() + '.' : 'See Markets for the day-by-day picture.', id: 'week' };
    }
    var a = first('active'); if (a) return { h: a.goal.name + ' Needs ' + inr(a.perDayRupees * 100) + ' a Day', d: a.daysLeft + ' ' + plural(a.daysLeft, 'day', 'days') + ' remain until ' + longDay(a.goal.deadline) + '.', id: 'goal-' + a.goal.id };
    return { h: 'A Quiet Day on the Money Desk', d: 'Nothing needs your attention. Keep filing reports to keep the numbers true.', id: null };
  }

  // ---------- front page ----------
  function renderFront(animate) {
    var t = today(), d = C.parseISO(t), tot = C.totals(state.entries), neg = tot.balancePaise < 0;
    var dl = $('dateline'); clear(dl); dl.appendChild(E('span', '', DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear())); dl.appendChild(E('span', '', 'Price: free'));
    // ear 1: money in hand, and the totals it is made of
    var eh = $('ear-hand'); clear(eh);
    eh.appendChild(E('span', 'ear-k', neg ? 'Overspent' : 'In hand'));
    eh.appendChild(E('span', 'ear-v' + (neg ? ' neg' : ''), inr(Math.abs(tot.balancePaise))));
    eh.appendChild(E('span', 'ear-s', state.entries.length ? inr(tot.inPaise) + ' in · ' + inr(tot.spentPaise) + ' spent · ' + inr(tot.savedPaise) + ' saved' : 'Nothing filed yet'));
    // ear 2: budget weather (the only place the budget is reported)
    var ew = $('ear-weather'); clear(ew); ew.className = 'ear';
    var w = E('span', 'ear-w'), kind = 'cloud', word = 'No forecast', line = 'Set a monthly budget';
    if (state.budget) {
      var B = state.budget.monthlyPaise, used = C.monthSpend(state.entries, t), pct = Math.round(used * 100 / B), left = C.daysBetween(t, C.monthRange(t, 0).to) + 1;
      kind = pct >= 80 ? 'storm' : pct >= 55 ? 'partly' : 'sun';
      word = used > B ? 'Storm' : pct >= 80 ? 'Storm warning' : pct >= 55 ? 'Partly cloudy' : 'Sunny';
      line = used > B ? 'Over by ' + inr(used - B) : inr(B - used) + ' left · ' + inr(Math.floor((B - used) / left / 100) * 100) + ' a day';
      if (kind === 'storm') ew.classList.add('storm');
    }
    ew.setAttribute('aria-label', 'Budget weather: ' + word + '. ' + line + '. Open budget settings');
    ew.appendChild(E('span', 'ear-k', 'Budget weather'));
    w.appendChild(weatherIcon(kind)); var wt = E('span'); wt.appendChild(E('b', '', word)); wt.appendChild(E('span', 'ear-s', line)); w.appendChild(wt); ew.appendChild(w);
    if (state.budget) ew.appendChild(thermo(C.monthSpend(state.entries, t) * 100 / state.budget.monthlyPaise, 'Budget used in ' + C.monthLabel(t), C.monthSpend(state.entries, t) > state.budget.monthlyPaise ? 'over' : C.monthSpend(state.entries, t) * 100 / state.budget.monthlyPaise >= 80 ? 'warn' : ''));
    // the lead
    var L = lead(), h = $('lead-h');
    if (h.textContent !== L.h) { h.textContent = L.h; if (animate && lastHead !== null && !REDUCED.matches) { h.classList.remove('reink'); void h.offsetWidth; h.classList.add('reink'); } }
    lastHead = L.h; $('lead-d').textContent = L.d;
    // notices: everything that needs doing, minus what the headline, the ears and Markets already say
    var skip = { week: 1, budget: 1, negative: 1 }; if (L.id) skip[L.id] = 1;
    var ul = $('notice-list'); clear(ul);
    var list = C.buildAlerts(state, t).filter(function (x) { return !skip[x.id]; });
    if (!list.length) ul.appendChild(E('li', 'empty', 'No notices today.'));
    list.forEach(function (x) { ul.appendChild(noticeNode(x)); });
    catChart();
  }
  function noticeNode(x) {
    var go = null, gid = x.id.indexOf('goal-') === 0 && x.id !== 'goal-none' ? x.id.slice(5) : null;
    if (gid) go = function () { nav('goals'); };
    else if (x.id === 'goal-none') go = function () { openGoal(null); };
    else if (x.id === 'share') go = function () { var top = C.spendByCategory(state.entries).list[0]; if (top) showClassifieds({ category: top.category, type: 'out' }); };
    else if (x.id === 'inactive') go = function () { openEntry(null); };
    var li = E('li'), el = go ? E('button', 'notice ' + x.level) : E('div', 'notice ' + x.level);
    if (go) { el.type = 'button'; el.addEventListener('click', go); }
    el.appendChild(icon(x.level === 'warn' ? 'warn' : x.level === 'good' ? 'good' : 'info'));
    var tx = E('div'); tx.appendChild(E('p', '', dash(x.text)));
    var g = gid ? goalOf(gid) : null;
    if (g) tx.appendChild(E('p', 'det', g.name));
    else if (x.detail && x.id !== 'share') tx.appendChild(E('p', 'det', dash(x.detail)));
    el.appendChild(tx);
    if (go) el.appendChild(chev());
    li.appendChild(el); return li;
  }
  function catChart() {
    var box = $('cat-chart'), sp = C.spendByCategory(inPeriod(catPeriod)); clear(box);
    document.querySelectorAll('#cat-period button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catPeriod)); });
    if (!sp.list.length) { box.appendChild(E('p', 'empty', 'No spending ' + (catPeriod === 'all' ? 'filed yet' : catPeriod === 'week' ? 'in the last 7 days' : 'this month') + '.')); return; }
    var max = sp.list[0].paise, ul = E('ul', 'hbars');
    ul.setAttribute('aria-label', 'Spending by category: ' + sp.list.map(function (x) { return x.label + ' ' + x.pct + '%'; }).join(', '));
    sp.list.forEach(function (x) {
      var li = E('li'), b = E('button', 'hb'); b.type = 'button';
      b.setAttribute('aria-label', x.label + ', ' + inr(x.paise) + ', ' + x.pct + '% of spending. Read these classifieds');
      b.appendChild(E('span', 'hb-l', x.label)); b.appendChild(E('span', 'hb-v', inr(x.paise))); b.appendChild(E('span', 'hb-p', x.pct + '%'));
      var tr = E('span', 'hb-t'), bar = E('span', 'hb-b h-' + (HATCH.indexOf(x.category) > -1 ? x.category : 'other_out')); bar.style.width = Math.max(1.5, x.paise * 100 / max) + '%'; tr.appendChild(bar); b.appendChild(tr);
      b.addEventListener('click', function () { var r = range(catPeriod); showClassifieds({ category: x.category, type: 'out', from: r ? r.from : '', to: r ? r.to : '' }); });
      li.appendChild(b); ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  // ---------- classifieds ----------
  function fillCatFilter() {
    var sel = $('q-category'); clear(sel);
    var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a);
    [['Money in', C.IN_CATS], ['Money out', C.OUT_CATS]].forEach(function (g) { var og = E('optgroup'); og.label = g[0]; g[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); });
  }
  function syncFilters() {
    $('q-search').value = filt.q; $('q-category').value = filt.category; $('q-from').value = filt.from; $('q-to').value = filt.to;
    document.querySelectorAll('#q-type button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === filt.type)); });
  }
  function showClassifieds(f) { filt = { q: f.q || '', type: f.type || 'all', category: f.category || 'all', from: f.from || '', to: f.to || '' }; listLimit = 40; syncFilters(); renderList(); nav('classifieds'); }
  function adNode(e) {
    var c = cat(e.category), g = e.goalId ? goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
    var li = E('li'), b = E('button', 'ad'); b.type = 'button'; b.setAttribute('data-id', e.id);
    b.setAttribute('aria-label', 'Correct or retract: ' + c.label + ' ' + inr(e.amountPaise) + (e.note ? ', ' + e.note : '') + ', ' + longDay(e.date));
    var tx = E('span'); tx.appendChild(E('span', 'ad-n', e.note || (kind === 'sv' ? 'Saved for ' + (g ? g.name : 'a goal') : c.label)));
    tx.appendChild(E('span', 'ad-c', kind === 'sv' ? 'Savings' + (g ? ' · ' + g.name : '') : c.label)); b.appendChild(tx);
    b.appendChild(E('span', 'ad-a', (kind === 'in' ? '+' : kind === 'out' ? '−' : '') + inr(e.amountPaise)));
    b.addEventListener('click', function () { openEntry(e.id); });
    li.appendChild(b); return li;
  }
  function renderList() {
    var t = today(), v = C.validateFilter(filt), f = { q: filt.q, type: filt.type, category: filt.category, from: v.ok ? filt.from : '', to: v.ok ? filt.to : '' };
    $('err-filter').textContent = v.errors.range || v.errors.from || v.errors.to || '';
    var wk = C.lastNDays(7, t), mo = range('month'), preset = !filt.from && !filt.to ? 'all' : filt.from === wk.from && filt.to === wk.to ? 'week' : filt.from === mo.from && filt.to === mo.to ? 'month' : 'dates';
    if (preset === 'dates') datesOpen = true;
    document.querySelectorAll('.presets [data-p]').forEach(function (b) { var p = b.getAttribute('data-p'); if (p === 'dates') b.setAttribute('aria-expanded', String(datesOpen)); else b.setAttribute('aria-pressed', String(p === preset && !(datesOpen && p === 'all'))); });
    $('q-range').hidden = !datesOpen;
    $('q-clear').hidden = !(filt.q || filt.type !== 'all' || filt.category !== 'all' || filt.from || filt.to || datesOpen);
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), ul = $('list'); clear(ul);
    var all = state.entries.length, filtered = rows.length !== all;
    var inP = 0, outP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else outP += e.amountPaise; });
    $('cl-sum').textContent = !all ? 'Nothing filed yet.' : filtered ? rows.length + ' of ' + all + ' entries · ' + inr(inP) + ' in · ' + inr(outP) + ' out' : all + ' ' + plural(all, 'entry', 'entries') + ', newest first. Tap one to correct or retract it.';
    if (!all) { var li0 = E('li', 'empty'); li0.appendChild(E('p', '', 'Every rupee you get or spend is listed here, newest first.')); li0.appendChild(btn('File your first report', 'btn solid', function () { openEntry(null); })); ul.appendChild(li0); }
    else if (!rows.length) { var li1 = E('li', 'empty'); li1.appendChild(E('p', '', 'No classifieds match these filters.')); li1.appendChild(btn('Clear filters', 'btn', clearFilters)); ul.appendChild(li1); }
    var cur = null;
    rows.slice(0, listLimit).forEach(function (e) {
      if (e.date !== cur) { cur = e.date; ul.appendChild(E('li', 'day-h', dayLabel(cur))); }
      ul.appendChild(adNode(e));
    });
    var more = $('list-more'); more.hidden = rows.length <= listLimit; more.textContent = 'Show ' + Math.min(40, rows.length - listLimit) + ' more';
  }
  function clearFilters() { filt = { q: '', type: 'all', category: 'all', from: '', to: '' }; datesOpen = false; syncFilters(); renderList(); }

  // ---------- goals ----------
  function paceLine(st) {
    var t = today(), g = st.goal;
    if (st.state === 'reached') return 'Target reached. Time to place a new ad?';
    if (st.state !== 'active') return 'The date has passed. Edit the goal to pick a new one.';
    var win = C.lastNDays(30, t), last30 = state.entries.reduce(function (s, e) { return s + (C.isSaving(e) && e.goalId === g.id && C.inRange(e.date, win.from, win.to) ? e.amountPaise : 0); }, 0);
    if (!last30) return 'Nothing saved for it in the last 30 days.';
    var proj = st.savedPaise + Math.round(last30 / 30 * st.daysLeft);
    return proj >= g.targetPaise ? 'At your last 30 days’ pace, you’ll make it.' : 'At your last 30 days’ pace, you’d be ' + inr(g.targetPaise - proj) + ' short.';
  }
  function renderGoals() {
    var t = today(), sts = C.goalStatuses(state, t), box = $('goal-list'); clear(box);
    $('go-sum').textContent = sts.length ? sts.length + ' ' + plural(sts.length, 'goal', 'goals') + ', nearest deadline first.' : 'What are you saving for?';
    if (!sts.length) { var em = E('div', 'empty-goal'); em.appendChild(E('p', '', 'Headphones by the end of the month? A cycle by summer? Name it, price it and date it, and the paper works out a daily amount.')); em.appendChild(btn('Place your first ad', 'btn solid', function () { openGoal(null); })); box.appendChild(em); }
    sts.forEach(function (st) {
      var g = st.goal, el = E('article', 'wanted ' + st.state); el.setAttribute('data-goal', g.id);
      var top = E('div', 'w-top'); top.appendChild(E('h2', 'w-n', g.name)); top.appendChild(E('span', 'w-by', 'by ' + longDay(g.deadline))); el.appendChild(top);
      el.appendChild(thermo(st.pctExact, g.name + ' progress', st.state === 'overdue' || st.state === 'due' ? 'late' : '', true));
      el.appendChild(E('p', 'w-amt', inr(st.savedPaise) + ' of ' + inr(g.targetPaise) + ' saved'));
      el.appendChild(E('p', 'w-day', st.state === 'active' ? inr(st.perDayRupees * 100) + ' a day for ' + st.daysLeft + ' ' + plural(st.daysLeft, 'day', 'days') : st.state === 'reached' ? 'Reached' : st.state === 'due' ? 'Due today: ' + inr(st.neededPaise) + ' to go' : 'Overdue by ' + (-st.daysLeft) + ' ' + plural(-st.daysLeft, 'day', 'days') + ': ' + inr(st.neededPaise) + ' to go'));
      el.appendChild(E('p', 'w-pace', paceLine(st)));
      var acts = E('div', 'acts');
      if (st.state !== 'reached') acts.appendChild(btn('Add savings', '', function () { openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
      acts.appendChild(btn('Edit', '', function () { openGoal(g.id); }, 'Edit goal ' + g.name));
      el.appendChild(acts); box.appendChild(el);
    });
    var n = C.noSpendStreak(state.entries, t), ul = $('medals'); clear(ul);
    $('streak').textContent = n ? 'No-spend streak: ' + n + ' ' + plural(n, 'day', 'days') + '.' : 'No streak running. A day without spending starts one.';
    C.badges(state, t).forEach(function (x) { var li = E('li', x.earned ? 'on' : ''); li.appendChild(medal(x.earned)); li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (earned)' : ' (not yet)')); ul.appendChild(li); });
  }

  // ---------- markets ----------
  function chartW(box) { return Math.max(280, Math.round(box.clientWidth || 600)); }
  function renderMarkets() {
    var wp = weekPair(), days = C.dailySpend(state.entries, wp.wk.from, wp.wk.to), free = days.filter(function (d) { return !d.paise; }).length;
    $('wk-tot').textContent = inr(wp.now);
    weekChart(days);
    $('wk-line').textContent = (wp.prev ? (wp.now === wp.prev ? 'Level with' : inr(Math.abs(wp.now - wp.prev)) + (wp.now > wp.prev ? ' more than' : ' less than')) + ' the 7 days before. ' : '') + free + ' no-spend ' + plural(free, 'day', 'days') + '.';
    indexChart();
    var L = lead(), ul = $('tips'); clear(ul);
    var list = tips().filter(function (x) { return x.indexOf('At your current saving pace') !== 0 && !(L.tip && x === L.d); });
    if (!list.length) ul.appendChild(E('li', 'empty', 'File a few weeks of reports and advice appears here.'));
    list.forEach(function (x) { ul.appendChild(E('li', '', x)); });
  }
  function weekChart(days) {
    var box = $('week-chart'); clear(box); var t = today(); weekDays = days;
    var W = chartW(box), H = 176, pl = 2, pr = 2, pt = 24, pb = 28, max = Math.max.apply(null, days.map(function (d) { return d.paise; }).concat([100])), slot = (W - pl - pr) / 7, bw = Math.min(40, slot * 0.56);
    var lbl = days.every(function (d) { return inr(d.paise).length * 7 < slot - 4; }) ? inr : short;
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending per day, last 7 days: ' + days.map(function (d) { return WK[C.parseISO(d.date).getDay()] + ' ' + inr(d.paise); }).join(', ') });
    s.appendChild(S('line', { x1: pl, x2: W - pr, y1: H - pb, y2: H - pb, class: 'axis' }));
    days.forEach(function (d, i) {
      var cx = pl + (i + 0.5) * slot, h = d.paise ? Math.max(3, (H - pb - pt) * d.paise / max) : 0, y = H - pb - h, now = d.date === t;
      if (h) { var r = S('rect', { x: cx - bw / 2, y: y, width: bw, height: h, class: 'col' + (now ? ' now' : '') }); var tt = S('title', {}); tt.textContent = longDay(d.date) + ': ' + inr(d.paise); r.appendChild(tt); s.appendChild(r); }
      var v = S('text', { x: cx, y: h ? y - 7 : H - pb - 7, class: 'val', 'text-anchor': 'middle' }); v.textContent = d.paise ? lbl(d.paise) : '0'; s.appendChild(v);
      var l = S('text', { x: cx, y: H - 8, class: 'lab' + (now ? ' now' : ''), 'text-anchor': 'middle' }); l.textContent = now ? 'Today' : WK[C.parseISO(d.date).getDay()]; s.appendChild(l);
    });
    box.appendChild(s);
  }
  function indexChart() {
    var box = $('index-chart'); clear(box); var t = today();
    var mon = C.addDays(t, -((C.parseISO(t).getDay() + 6) % 7)), weeks = [];
    for (var i = 11; i >= 0; i--) { var f = C.addDays(mon, -7 * i), to = C.addDays(f, 6); weeks.push({ from: f, paise: C.spendBetween(state.entries, f, to > t ? t : to) }); }
    var avg = Math.round(weeks.slice(0, 11).reduce(function (a, w) { return a + w.paise; }, 0) / 11 / 100) * 100;
    var W = chartW(box), H = 190, pl = 52, pr = 8, pt = 14, pb = 28, max = Math.max.apply(null, weeks.map(function (w) { return w.paise; }).concat([avg, 100]));
    var mag = Math.pow(10, Math.floor(Math.log10(max / 100))), nice = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag * 100; }).filter(function (v) { return v >= max; })[0];
    var x = function (k) { return pl + k * (W - pl - pr) / 11; }, y = function (v) { return H - pb - (H - pb - pt) * v / nice; };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending per week for 12 weeks, from ' + inr(weeks[0].paise) + ' to ' + inr(weeks[11].paise) + ' this week; average ' + inr(avg) });
    [0, 0.5, 1].forEach(function (k) { var yy = y(nice * k); s.appendChild(S('line', { x1: pl, x2: W - pr, y1: yy, y2: yy, class: k ? 'grid' : 'axis' })); var tl = S('text', { x: pl - 8, y: yy + 4, 'text-anchor': 'end' }); tl.textContent = inr(nice).length > 7 ? short(nice * k) : inr(nice * k); s.appendChild(tl); });
    var d = weeks.map(function (w, k) { return (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(w.paise).toFixed(1); }).join(' ');
    s.appendChild(S('path', { d: d + ' L' + x(11) + ' ' + (H - pb) + ' L' + x(0) + ' ' + (H - pb) + 'Z', class: 'area' }));
    if (avg) { s.appendChild(S('line', { x1: pl, x2: W - pr, y1: y(avg), y2: y(avg), class: 'avg' })); }
    s.appendChild(S('path', { d: d, class: 'line' }));
    weeks.forEach(function (w, k) { var c = S('circle', { cx: x(k), cy: y(w.paise), r: k === 11 ? 4.5 : 2.6, class: 'pt' + (k === 11 ? ' now' : '') }); var tt = S('title', {}); tt.textContent = 'Week of ' + C.formatDate(w.from, t) + ': ' + inr(w.paise); c.appendChild(tt); s.appendChild(c); });
    [0, 6, 11].forEach(function (k) { var tl = S('text', { x: x(k), y: H - 8, 'text-anchor': k === 0 ? 'start' : k === 11 ? 'end' : 'middle' }); tl.textContent = k === 11 ? 'This week' : C.formatDate(weeks[k].from, t); s.appendChild(tl); });
    box.appendChild(s);
  }
  function drawCharts() { if (weekDays) weekChart(weekDays); indexChart(); }

  // ---------- settings ----------
  function renderSettings() {
    var th = TH.get();
    document.querySelectorAll('#set-theme button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === th)); });
    $('btn-theme').setAttribute('aria-label', TH.isDark() ? 'Switch to light theme' : 'Switch to dark theme');
    $('budget-now').textContent = state.budget ? 'Currently ' + inr(state.budget.monthlyPaise) + ' a month. The budget weather on the front page reports how it is going.' : 'No budget set. Set one and the front page gets a budget weather report, with a storm warning at 80%.';
    $('b-clear').hidden = !state.budget;
    $('b-set').textContent = state.budget ? 'Change' : 'Set';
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
      var lab = E('label', '', c.label); lab.htmlFor = id;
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
    $('f-amount').value = e ? String(e.amountPaise / 100) : '';
    $('f-date').max = today(); $('f-date').value = e ? e.date : today();
    $('f-note').value = e ? e.note || '' : '';
    $('e-title').textContent = e ? 'Correction' : pre.category === 'savings' ? 'Add savings' : 'File a report';
    $('f-submit').textContent = e ? 'Save correction' : 'File report'; $('f-delete').hidden = !e;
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
      $('sheet-entry').close(); toast('Correction printed.');
      return;
    }
    var e = { id: C.newId(), date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: now, updatedAt: now };
    if (v.value.goalId) e.goalId = v.value.goalId;
    var tok = 'add-' + e.id, g = e.goalId ? goalOf(e.goalId) : null;
    mutate(function (s) { s.entries.push(e); }, tok);
    $('sheet-entry').close();
    toast('Filed: ' + inr(e.amountPaise) + (g ? ' for ' + g.name : ' · ' + cat(e.category).label) + '.', 'Undo', function () { if (undo(tok)) toast('Report withdrawn.'); });
  }
  function delEntry(id) {
    var e = state.entries.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var tok = 'del-' + id;
    mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== id; }); }, tok);
    toast('Retracted ' + cat(e.category).label + ' ' + inr(e.amountPaise) + '.', 'Undo', function () { if (undo(tok)) toast('Entry restored.'); });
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
    toast(id ? 'Goal updated.' : 'Ad placed: ' + v.value.name + ', ' + inr(v.value.targetPaise) + ' by ' + longDay(v.value.deadline) + '.');
    nav('goals');
  }
  function delGoal(id) {
    var g = goalOf(id); if (!g) return;
    var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
    if (n && !window.confirm('Delete "' + g.name + '"? Its ' + n + ' savings ' + plural(n, 'entry', 'entries') + ' will be removed too, and that money goes back in hand.')) return;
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
  function nav(tab) { if (location.hash !== '#' + tab) location.hash = tab; else show(tab, true); }
  function show(tab, focus) {
    if (!TABS[tab]) tab = 'front';
    Object.keys(TABS).forEach(function (k) { $('s-' + k).hidden = k !== tab; });
    document.querySelectorAll('#tabs a[data-tab]').forEach(function (a) { if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.setAttribute('data-tab', tab);
    $('bar-t').textContent = TABS[tab];
    document.title = (tab === 'front' ? '' : TABS[tab] + ' · ') + 'The Pocket Times';
    if (current !== tab) { window.scrollTo(0, 0); if (tab === 'markets') drawCharts(); }
    if (focus && current !== null) { var h = $('s-' + tab).querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
    current = tab;
  }

  // ---------- render ----------
  function render(first) {
    renderFront(!first); renderList(); renderGoals(); renderMarkets(); renderSettings();
    $('note-sample').hidden = !(state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (g) { return g.sample; }));
    fillGoalSel($('f-goal').value);
  }

  function boot() {
    var r = ST.load();
    if (!r.storageOk) $('note-storage').hidden = false;
    if (r.state) state = r.state; else { state = MW.sample.build(today()); ST.save(state); }
    fillCatFilter(); setType('out', '');

    $('btn-add').addEventListener('click', function () { openEntry(null); });
    $('btn-theme').addEventListener('click', function () { TH.toggle(); renderSettings(); });
    document.querySelectorAll('#set-theme button').forEach(function (b) { b.addEventListener('click', function () { TH.set(b.getAttribute('data-v')); renderSettings(); }); });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderSettings);
    ['f-out', 'f-in'].forEach(function (id) { $(id).addEventListener('change', function () { setType($(id).value, ''); setErr('err-category', ''); }); });
    $('f-today').addEventListener('click', function () { $('f-date').value = today(); });
    $('f-yday').addEventListener('click', function () { $('f-date').value = C.addDays(today(), -1); });
    $('entry-form').addEventListener('submit', submitEntry);
    $('f-delete').addEventListener('click', function () { var id = editingId; $('sheet-entry').close(); delEntry(id); });
    $('btn-goal').addEventListener('click', function () { openGoal(null); });
    $('goal-form').addEventListener('submit', submitGoal);
    $('g-delete').addEventListener('click', function () { delGoal(editingGoalId); });
    document.querySelectorAll('dialog [data-close]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
    document.querySelectorAll('dialog').forEach(function (d) {
      d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });
      d.addEventListener('close', function () { var el = $('toast'); if (el.parentNode === d) document.body.appendChild(el); if (d.id === 'sheet-entry') editingId = null; if (d.id === 'sheet-goal') editingGoalId = null; });
    });
    $('budget-form').addEventListener('submit', function (ev) {
      ev.preventDefault(); var v = C.validateBudget($('b-amount').value);
      if (!v.ok) { setErr('err-budget', v.error, 'b-amount'); $('b-amount').focus(); return; }
      setErr('err-budget', '', 'b-amount'); $('b-amount').value = '';
      mutate(function (s) { s.budget = { monthlyPaise: v.paise }; }); toast('Budget set: ' + inr(v.paise) + ' a month.');
    });
    $('b-clear').addEventListener('click', function () { mutate(function (s) { s.budget = null; }); toast('Budget removed.'); });
    document.querySelectorAll('#cat-period button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); catChart(); }); });
    $('q-search').addEventListener('input', function () { filt.q = $('q-search').value; listLimit = 40; renderList(); });
    document.querySelectorAll('#q-type button').forEach(function (b) { b.addEventListener('click', function () { filt.type = b.getAttribute('data-t'); syncFilters(); renderList(); }); });
    $('q-category').addEventListener('change', function () { filt.category = $('q-category').value; renderList(); });
    ['from', 'to'].forEach(function (k) { $('q-' + k).addEventListener('change', function () { filt[k] = $('q-' + k).value; renderList(); }); });
    document.querySelectorAll('.presets [data-p]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-p');
        if (p === 'dates') { datesOpen = !datesOpen; if (!datesOpen) { filt.from = ''; filt.to = ''; syncFilters(); } renderList(); if (datesOpen) $('q-from').focus(); return; }
        var rg = range(p); datesOpen = false; filt.from = rg ? rg.from : ''; filt.to = rg ? rg.to : ''; syncFilters(); renderList();
      });
    });
    $('q-clear').addEventListener('click', clearFilters);
    $('list-more').addEventListener('click', function () { listLimit += 40; renderList(); });
    $('t-sample').addEventListener('click', function () { var smp = MW.sample.build(today()); mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }).concat(smp.entries); s.goals = s.goals.filter(function (g) { return !g.sample; }).concat(smp.goals); if (!s.budget) s.budget = smp.budget; }); toast('Sample edition loaded.'); });
    $('t-export').addEventListener('click', function () { var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast('Backup downloaded.'); });
    $('t-import').addEventListener('click', function () { $('file-import').click(); });
    $('file-import').addEventListener('change', function () { var f = this.files && this.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { var r2 = ST.importJSON(String(rd.result)); if (!r2.ok) { toast(r2.error); return; } if (state.entries.length && !window.confirm('Replace the ' + state.entries.length + ' entries here with the ' + r2.state.entries.length + ' in this backup?')) return; mutate(function (s) { s.entries = r2.state.entries; s.goals = r2.state.goals; s.budget = r2.state.budget; }); toast('Imported ' + r2.state.entries.length + ' entries.' + (r2.dropped ? ' Skipped ' + r2.dropped + ' invalid.' : '')); }; rd.readAsText(f); this.value = ''; });
    $('t-reset').addEventListener('click', function () { if (!window.confirm('Delete ALL entries, goals and the budget from this browser? This cannot be undone.')) return; state = { entries: [], goals: [], budget: null }; ST.save(state); undoSnap = null; render(); toast('All data deleted.'); nav('front'); });
    $('btn-clear-sample').addEventListener('click', function () { mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); }, 'clr'); toast('Sample cleared. A blank page is yours.', 'Undo', function () { if (undo('clr')) toast('Sample restored.'); }); });
    ST.onExternalChange(function (st) { state = st; render(); });
    var lastW = window.innerWidth, rz = null;
    window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(drawCharts, 120); });
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });

    show(location.hash.slice(1), false);
    render(true);
  }
  boot();
})();
