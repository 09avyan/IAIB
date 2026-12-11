/* MoneyWise Daily (v2). One number you can act on: what you can safely spend today.
   Rule: each figure lives in exactly one place.
   Today   = the number, how it is worked out (the only place for totals), and alerts (one-line pointers).
   History = every entry.  Goals = progress per goal.  Trends = patterns.  Settings = everything you can change. */
(function () {
  'use strict';
  var MW = window.MW, C = MW.core, ST = MW.storage, TH = MW.theme;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var TABS = { today: 'Today', history: 'History', goals: 'Goals', trends: 'Trends', settings: 'Settings' };
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var PREFS = 'moneywise:prefs';

  // category glyphs, drawn on a 24px grid
  var GLYPH = {
    food: 'M4 12h16a8 8 0 0 1-16 0zM9 8.5c0-1.2 1-1.6 1-2.8M13 8.5c0-1.2 1-1.6 1-2.8',
    travel: 'M6 4.5h12a2 2 0 0 1 2 2V17H4V6.5a2 2 0 0 1 2-2zM4 11.5h16M7.5 17v2.5M16.5 17v2.5M7.5 14.3h.01M16.5 14.3h.01',
    books: 'M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5zM12 6.5v13',
    fun: 'M4 8.5V6h16v2.5a2.5 2.5 0 0 0 0 5V18H4v-4.5a2.5 2.5 0 0 0 0-5zM14 6v12',
    shopping: 'M5.5 8h13l-1 12h-11zM9 10V7a3 3 0 0 1 6 0v3',
    recharge: 'M8.5 3h7a1.5 1.5 0 0 1 1.5 1.5v15a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5v-15A1.5 1.5 0 0 1 8.5 3zM11 18h2',
    other_out: 'M7 12h.01M12 12h.01M17 12h.01',
    savings: 'M12 4v10M8 10.5l4 4 4-4M5 16.5V20h14v-3.5',
    pocket: 'M4 7.5h15a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 19 20H5.5A1.5 1.5 0 0 1 4 18.5zM4 7.5V6.5A2 2 0 0 1 6 4.5h10M16.5 14h.01',
    gift: 'M4 10h16v4H4zM5.5 14v6h13v-6M12 10v10M12 10c-1.5-3-5.5-3.6-5.5-1.3 0 1.3 2.3 1.3 5.5 1.3zM12 10c1.5-3 5.5-3.6 5.5-1.3 0 1.3-2.3 1.3-5.5 1.3z',
    earned: 'M4 8.5h16V19H4zM9 8.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v2.5M4 13h16',
    other_in: 'M12 6v12M6 12h12'
  };
  var LV = { info: 'M12 11v5.5M12 7.8h.01', warn: 'M12 7.5v6M12 16.8h.01', good: 'M7.5 12.5l3 3 6-6.5' };

  function E(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function S(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function svgPath(d, cls) { var s = S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); if (cls) s.setAttribute('class', cls); s.appendChild(S('path', { d: d })); return s; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function inr(p) { return C.formatINR(p); }
  function today() { return C.todayISO(); }
  function cat(id) { return C.CAT[id] || { label: id, type: 'out' }; }
  function plural(n, a, b) { return n === 1 ? a : b; }
  function dash(s) { return s.replace(/ - /g, ' — ').replace(/"([^"]*)"/g, '“$1”'); }
  function shortDay(iso) { var d = C.parseISO(iso); return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + (iso.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.getFullYear() : ''); }
  function dayLabel(iso) { var t = today(); return iso === t ? 'Today' : iso === C.addDays(t, -1) ? 'Yesterday' : shortDay(iso); }
  function goalOf(id) { return state.goals.filter(function (g) { return g.id === id; })[0]; }
  function btn(label, cls, fn, aria) { var b = E('button', cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; }
  function chev() { var s = svgPath('M6 3.5l4.5 4.5L6 12.5', 'chev'); s.setAttribute('viewBox', '0 0 16 16'); return s; }
  function catIcon(id, small) {
    var c = cat(id), el = E('span', 'ci k-' + id + (c.type === 'in' ? ' t-in' : '') + (small ? ' sm' : ''));
    if (c.type === 'out' && id !== 'savings') el.style.setProperty('--cc', 'var(--c-' + id + ')');
    el.appendChild(svgPath(GLYPH[id] || GLYPH.other_out)); el.setAttribute('aria-hidden', 'true'); return el;
  }

  // ---------- preferences (pocket money day) ----------
  var prefs = { payday: 1 };
  try { var pj = JSON.parse(localStorage.getItem(PREFS) || '{}'); if (pj && pj.payday >= 1 && pj.payday <= 28) prefs.payday = Math.floor(pj.payday); } catch (e) { /* defaults */ }
  function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* this visit only */ } }

  // ---------- state ----------
  var state, undoSnap = null, undoOwner = null, editingId = null, editingGoalId = null, entryType = 'out';
  var filt = { q: '', type: 'all', category: 'all', from: '', to: '' }, customOpen = false, histLimit = 50, catP = 'all', calOff = 0;
  function snapshot() { return JSON.parse(JSON.stringify({ entries: state.entries, goals: state.goals, budget: state.budget })); }
  function mutate(fn, owner) { var before = snapshot(); fn(state); if (!ST.save(state)) $('note-storage').hidden = false; undoSnap = before; undoOwner = owner || null; render(); }
  function undo(owner) { if (!undoSnap || undoOwner !== owner) return false; state = undoSnap; undoSnap = null; undoOwner = null; ST.save(state); render(); return true; }
  function range(p) { var t = today(); if (p === 'week') return C.lastNDays(7, t); if (p === 'month') return { from: C.monthRange(t, 0).from, to: t }; return null; }

  // ---------- today ----------
  function renderToday() {
    var t = today(), d = C.parseISO(t);
    $('today-date').textContent = DAY[d.getDay()] + ', ' + d.getDate() + ' ' + MONTH[d.getMonth()];
    var hero = $('hero'), has = state.entries.length > 0;
    $('hero-empty').hidden = has; $('hero-v').hidden = !has; $('hero-meter').hidden = !has; $('hero-s').hidden = !has; $('how').hidden = !has;
    hero.classList.remove('over');
    if (!has) { $('hero-k').textContent = 'Safe to spend today'; renderAlerts(); return; }
    var s = C.safeToSpend(state, t, prefs.payday), tot = C.totals(state.entries), m = $('hero-meter'), v = $('hero-v'), hs = $('hero-s');
    var over = s.leftPaise < 0;
    hero.classList.toggle('over', over);
    $('hero-k').textContent = over ? 'Over today’s amount by' : 'Safe to spend today';
    clear(v); v.appendChild(document.createTextNode(inr(Math.abs(s.leftPaise))));
    if (s.spentTodayPaise && !over) v.appendChild(E('small', '', 'left'));
    var pct = s.perDayPaise ? Math.min(100, s.spentTodayPaise * 100 / s.perDayPaise) : (s.spentTodayPaise ? 100 : 0);
    m.firstChild.style.width = pct + '%'; m.classList.toggle('over', over); m.setAttribute('aria-valuenow', String(Math.round(pct)));
    m.setAttribute('aria-valuetext', inr(s.spentTodayPaise) + ' spent of ' + inr(s.perDayPaise));
    clear(hs);
    if (s.spentTodayPaise) { hs.appendChild(document.createTextNode(inr(s.spentTodayPaise) + ' spent of ' + inr(s.perDayPaise) + ' today · ')); hs.appendChild(btn('See entries', '', function () { showHistory({ from: t, to: t }); })); }
    else if (s.perDayPaise) hs.textContent = 'Nothing spent yet today. The amount resets each morning.';
    else hs.textContent = tot.balancePaise < 0 ? 'You have spent more than you have received.' : 'Your goals need everything in hand until your next pocket money.';
    // how it's worked out: the only place totals appear
    var dl = $('how-l'); clear(dl);
    function row(k, val, extra, cls) { var w = E('div', cls || ''); w.appendChild(E('dt', '', k)); w.appendChild(E('dd', '', val)); if (extra) w.appendChild(E('p', 'x', extra)); dl.appendChild(w); }
    row('Money in hand', inr(tot.balancePaise), inr(tot.inPaise) + ' received − ' + inr(tot.spentPaise) + ' spent − ' + inr(tot.savedPaise) + ' saved for goals');
    if (s.spentTodayPaise) row('Today’s spending, counted against today', '+ ' + inr(s.spentTodayPaise));
    if (s.goals.length) row('Kept back for goals until ' + shortDay(s.payday), '− ' + inr(s.goalsPaise), s.goals.map(function (g) { return g.goal.name + ' ' + inr(g.paise); }).join(' · '));
    row('Free to spend', inr(Math.max(0, s.freePaise)), s.freePaise < 0 ? 'Short by ' + inr(-s.freePaise) + ', so nothing is free today.' : null, 'tot');
    row('Days until pocket money', String(s.days), 'Including today. Next pocket money: ' + shortDay(s.payday) + '.');
    row(s.budgetCapped ? 'Per day, capped by your budget' : 'Per day, rounded down', inr(s.perDayPaise), null, 'tot');
    var n = $('how-n'); clear(n);
    if (s.budgetCapped) n.appendChild(document.createTextNode('Your monthly budget leaves ' + inr(s.budgetPerDayPaise) + ' a day for the rest of ' + MONTH[d.getMonth()] + ', which is less than what is free. '));
    n.appendChild(document.createTextNode('Pocket money day and budget are in '));
    var a = E('a', '', 'Settings'); a.href = '#settings'; n.appendChild(a); n.appendChild(document.createTextNode('.'));
    renderAlerts();
  }
  function renderAlerts() {
    var ul = $('alerts'), list = C.buildAlerts(state, today()); clear(ul);
    if (!list.length) { ul.appendChild(E('li', 'none', 'Nothing needs your attention.')); return; }
    list.forEach(function (x) {
      var gid = x.id.indexOf('goal-') === 0 && x.id !== 'goal-none' ? x.id.slice(5) : null, g = gid ? goalOf(gid) : null, go;
      if (gid) go = function () { nav('goals'); };
      else if (x.id === 'goal-none') go = function () { openGoal(null); };
      else if (x.id === 'share') go = function () { catP = 'all'; nav('trends'); };
      else if (x.id === 'week') go = function () { calOff = 0; nav('trends'); };
      else if (x.id === 'budget') go = function () { calOff = 0; nav('trends'); };
      else if (x.id === 'inactive') go = function () { openEntry(null); };
      else go = function () { nav('history'); };
      var li = E('li'), b = E('button', 'al ' + x.level); b.type = 'button'; b.setAttribute('data-alert', x.id);
      var dot = E('span', 'dot'); dot.appendChild(svgPath(LV[x.level] || LV.info)); b.appendChild(dot);
      var tx = E('span'); tx.appendChild(E('p', '', dash(x.text))); if (g) tx.lastChild.appendChild(E('small', '', g.name)); b.appendChild(tx);
      b.appendChild(chev()); b.addEventListener('click', go);
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // ---------- history ----------
  function fillCatFilter() {
    var sel = $('q-cat'); clear(sel); var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a);
    [['Money in', C.IN_CATS], ['Money out', C.OUT_CATS]].forEach(function (g) { var og = E('optgroup'); og.label = g[0]; g[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); });
  }
  function syncFilters() {
    $('q').value = filt.q; $('q-cat').value = filt.category; $('q-from').value = filt.from; $('q-to').value = filt.to;
    document.querySelectorAll('#q-type button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === filt.type)); });
  }
  function showHistory(f) { filt = { q: f.q || '', type: f.type || 'all', category: f.category || 'all', from: f.from || '', to: f.to || '' }; histLimit = 50; customOpen = false; syncFilters(); renderHistory(); nav('history'); }
  function entRow(e) {
    var c = cat(e.category), g = e.goalId ? goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
    var li = E('li'), b = E('button', 'ent'); b.type = 'button'; b.setAttribute('data-id', e.id);
    b.setAttribute('aria-label', (kind === 'in' ? 'Received ' : kind === 'sv' ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + ', ' + c.label + (e.note ? ', ' + e.note : '') + ', ' + shortDay(e.date) + '. Edit');
    b.appendChild(catIcon(e.category));
    var tx = E('span'); tx.appendChild(E('span', 'e-n', e.note || (kind === 'sv' ? 'Saved for ' + (g ? g.name : 'a goal') : c.label)));
    tx.appendChild(E('span', 'e-c', kind === 'sv' ? 'Savings' + (g ? ' · ' + g.name : '') : c.label)); b.appendChild(tx);
    b.appendChild(E('span', 'h-a ' + kind, (kind === 'in' ? '+' : '') + inr(e.amountPaise)));
    b.addEventListener('click', function () { openEntry(e.id); });
    li.appendChild(b); return li;
  }
  function renderHistory() {
    var t = today(), v = C.validateFilter(filt), f = { q: filt.q, type: filt.type, category: filt.category, from: v.ok ? filt.from : '', to: v.ok ? filt.to : '' };
    $('err-filter').textContent = v.errors.range || v.errors.from || v.errors.to || '';
    var wk = C.lastNDays(7, t), mo = range('month'), when = !filt.from && !filt.to ? 'all' : filt.from === wk.from && filt.to === wk.to ? 'week' : filt.from === mo.from && filt.to === mo.to ? 'month' : 'custom';
    if (when === 'custom') customOpen = true;
    document.querySelectorAll('#q-when .chip').forEach(function (b) { var w = b.getAttribute('data-w'); if (w === 'custom') b.setAttribute('aria-expanded', String(customOpen)); else b.setAttribute('aria-pressed', String(!customOpen && w === when)); });
    $('q-range').hidden = !customOpen;
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), box = $('hist'); clear(box);
    var all = state.entries.length, filtered = rows.length !== all;
    var inP = 0, outP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else outP += e.amountPaise; });
    $('hist-sum').textContent = !all ? 'No entries yet.' : filtered ? rows.length + ' of ' + all + ' entries · ' + inr(outP) + ' out · ' + inr(inP) + ' in' : all + ' ' + plural(all, 'entry', 'entries') + ', newest first. Tap one to edit.';
    if (!all) { var em = E('div', 'empty'); em.appendChild(E('p', '', 'Every rupee you receive or spend shows up here, newest first.')); em.appendChild(btn('Add your first entry', 'btn primary', function () { openEntry(null); })); box.appendChild(em); }
    else if (!rows.length) { var e2 = E('div', 'empty'); e2.appendChild(E('p', '', 'No entries match these filters.')); e2.appendChild(btn('Clear filters', 'btn', clearFilters)); box.appendChild(e2); }
    var cur = null, ul = null;
    rows.slice(0, histLimit).forEach(function (e) {
      if (e.date !== cur) { cur = e.date; var sec = E('section', 'day'); sec.appendChild(E('h2', '', dayLabel(cur))); ul = E('ul'); sec.appendChild(ul); box.appendChild(sec); }
      ul.appendChild(entRow(e));
    });
    var more = $('hist-more'); more.hidden = rows.length <= histLimit; more.textContent = 'Show ' + Math.min(50, rows.length - histLimit) + ' more';
  }
  function clearFilters() { filt = { q: '', type: 'all', category: 'all', from: '', to: '' }; customOpen = false; syncFilters(); renderHistory(); }

  // ---------- goals ----------
  function paceLine(st) {
    var t = today(), g = st.goal;
    if (st.state === 'reached') return 'Reached. Well done.';
    if (st.state !== 'active') return 'The date has passed. Edit the goal to pick a new one.';
    var win = C.lastNDays(30, t), last30 = state.entries.reduce(function (s, e) { return s + (C.isSaving(e) && e.goalId === g.id && C.inRange(e.date, win.from, win.to) ? e.amountPaise : 0); }, 0);
    if (!last30) return 'Nothing saved for it in the last 30 days.';
    var proj = st.savedPaise + Math.round(last30 / 30 * st.daysLeft);
    return proj >= g.targetPaise ? 'At your last 30 days’ pace, you’ll get there in time.' : 'At your last 30 days’ pace, you’d be ' + inr(g.targetPaise - proj) + ' short.';
  }
  function renderGoals() {
    var t = today(), sts = C.goalStatuses(state, t), box = $('goal-cards'); clear(box);
    $('goals-sum').textContent = sts.length ? 'Nearest deadline first.' : 'What are you saving for?';
    if (!sts.length) { var em = E('div', 'card empty'); em.appendChild(E('p', '', 'Name something you want, its price and a date. Daily keeps that money aside and tells you how much to save each day.')); em.appendChild(btn('Create a goal', 'btn primary', function () { openGoal(null); })); box.appendChild(em); }
    sts.forEach(function (st) {
      var g = st.goal, late = st.state === 'overdue' || st.state === 'due', el = E('article', 'card goal ' + st.state + (late ? ' late' : '')); el.setAttribute('data-goal', g.id);
      var top = E('div', 'g-top'); top.appendChild(E('h2', '', g.name));
      top.appendChild(E('span', 'g-by', st.state === 'reached' ? 'Reached' : st.state === 'due' ? 'Due today' : st.state === 'overdue' ? 'Was due ' + shortDay(g.deadline) : 'By ' + shortDay(g.deadline))); el.appendChild(top);
      var m = E('div', 'meter' + (st.state === 'reached' ? ' done' : late ? ' over' : '')), f = E('span'); f.style.width = Math.min(100, st.pctExact) + '%'; m.appendChild(f);
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(st.pct)); m.setAttribute('aria-label', g.name + ' progress'); el.appendChild(m);
      var amt = E('p', 'g-amt'); amt.appendChild(E('b', '', inr(st.savedPaise))); amt.appendChild(document.createTextNode(' of ' + inr(g.targetPaise) + ' saved')); el.appendChild(amt);
      el.appendChild(E('p', 'g-pace', paceLine(st)));
      var acts = E('div', 'g-acts');
      if (st.state !== 'reached') acts.appendChild(btn('Add savings', 'btn primary', function () { openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
      acts.appendChild(btn('Edit', 'btn', function () { openGoal(g.id); }, 'Edit goal ' + g.name));
      el.appendChild(acts); box.appendChild(el);
    });
    var n = C.noSpendStreak(state.entries, t), ul = $('badges'); clear(ul);
    $('streak').textContent = n ? 'No-spend streak: ' + n + ' ' + plural(n, 'day', 'days') + ' in a row.' : 'A day without spending starts a no-spend streak.';
    C.badges(state, t).forEach(function (x) { var li = E('li', x.earned ? 'on' : ''); li.appendChild(svgPath(x.earned ? 'M6.5 12.5l3.5 3.5 7.5-8' : 'M12 7v5l3 2')); li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (earned)' : ' (not yet)')); ul.appendChild(li); });
  }

  // ---------- trends ----------
  function renderCats() {
    var r = range(catP), list = r ? state.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : state.entries, sp = C.spendByCategory(list), box = $('cbars'); clear(box);
    document.querySelectorAll('#cat-p button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catP)); });
    if (!sp.list.length) { box.appendChild(E('p', 'empty', 'No spending ' + (catP === 'all' ? 'yet' : catP === 'week' ? 'in the last 7 days' : 'this month') + '.')); return; }
    var max = sp.list[0].paise;
    sp.list.forEach(function (x) {
      var b = E('button', 'cb'); b.type = 'button'; b.setAttribute('aria-label', x.label + ': ' + inr(x.paise) + ', ' + x.pct + '% of spending. Show entries');
      b.appendChild(catIcon(x.category, true)); b.appendChild(E('span', 'cb-l', x.label));
      var v = E('span', 'cb-v', inr(x.paise)); v.appendChild(E('span', '', x.pct + '%')); b.appendChild(v);
      var tr = E('span', 'cb-t'), i = E('i'); i.style.width = Math.max(1.5, x.paise * 100 / max) + '%'; tr.appendChild(i); b.appendChild(tr);
      b.addEventListener('click', function () { showHistory({ category: x.category, type: 'out', from: r ? r.from : '', to: r ? r.to : '' }); });
      box.appendChild(b);
    });
  }
  function renderCal() {
    var t = today(), mr = C.monthRange(t, calOff), first = C.parseISO(mr.from), y = first.getFullYear(), mo = first.getMonth();
    var to = mr.to > t ? t : mr.to, days = mr.from <= t ? C.dailySpend(state.entries, mr.from, to) : [], map = {}, max = 0, sum = 0, free = 0;
    days.forEach(function (d) { map[d.date] = d.paise; max = Math.max(max, d.paise); sum += d.paise; if (!d.paise) free++; });
    $('cal-t').textContent = MONTH[mo] + ' ' + y;
    $('cal-next').disabled = calOff >= 0; $('cal-prev').disabled = calOff <= -24;
    var s = inr(sum) + ' spent';
    if (calOff === 0 && state.budget) s += ' of your ' + inr(state.budget.monthlyPaise) + ' budget';
    $('cal-s').textContent = s + ' · ' + free + ' no-spend ' + plural(free, 'day', 'days');
    var g = $('cal'); clear(g);
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach(function (w) { g.appendChild(E('span', 'wd', w.charAt(0))).setAttribute('aria-hidden', 'true'); });
    var lead = (first.getDay() + 6) % 7; for (var i = 0; i < lead; i++) g.appendChild(E('span', 'pad'));
    var n = C.daysBetween(mr.from, mr.to) + 1;
    for (var k = 0; k < n; k++) {
      var iso = C.addDays(mr.from, k), dd = k + 1;
      if (iso > t) { var sp = E('span', 'd', String(dd)); sp.setAttribute('aria-hidden', 'true'); g.appendChild(sp); continue; }
      var p = map[iso] || 0, lv = p ? Math.max(1, Math.min(5, Math.ceil(p * 5 / max))) : 0;
      var b = E('button', 'l' + lv + (iso === t ? ' today' : ''), String(dd)); b.type = 'button';
      var lab = shortDay(iso) + ': ' + (p ? inr(p) + ' spent' : 'no spending');
      b.setAttribute('aria-label', lab + '. Show entries'); b.title = lab;
      (function (d) { b.addEventListener('click', function () { showHistory({ from: d, to: d }); }); })(iso);
      g.appendChild(b);
    }
  }
  function renderTips() {
    var ul = $('tips'); clear(ul);
    var list = C.coachTips(state, today()).filter(function (x) { return x.indexOf('At your current saving pace') !== 0; }).map(dash);
    if (!list.length) list = ['Add a few weeks of entries and ideas appear here.'];
    list.forEach(function (x) { ul.appendChild(E('li', '', x)); });
  }

  // ---------- settings ----------
  function renderSettings() {
    var th = TH.get();
    document.querySelectorAll('#set-theme button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === th)); });
    $('btn-theme').setAttribute('aria-label', TH.isDark() ? 'Switch to light theme' : 'Switch to dark theme');
    $('set-payday').value = String(prefs.payday);
    $('budget-now').textContent = state.budget ? 'Currently ' + inr(state.budget.monthlyPaise) + ' a month. If it allows less than what is free, it caps the daily amount.' : 'Optional. A monthly limit that can cap the daily amount.';
    $('b-clear').hidden = !state.budget; $('b-save').textContent = state.budget ? 'Change' : 'Save';
    $('t-sample').querySelector('.row-l').firstChild.textContent = hasSample() ? 'Remove sample data' : 'Load sample data';
    $('t-sample').querySelector('small').textContent = hasSample() ? 'Keep only the entries you added' : 'Add a fictional student’s month to explore';
  }
  function hasSample() { return state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (g) { return g.sample; }); }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  // ---------- entry sheet ----------
  var FIELDS = [['amount', 'f-amount'], ['category', null], ['goalId', 'f-goal'], ['date', 'f-date'], ['note', 'f-note']];
  function setErr(id, msg, input) { $(id).textContent = msg || ''; if (input) { if (msg) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); } }
  function setType(t, keep) {
    entryType = t; $(t === 'in' ? 'f-in' : 'f-out').checked = true;
    var box = $('f-cats'); clear(box);
    (t === 'in' ? C.IN_CATS : C.OUT_CATS).forEach(function (c) {
      var id = 'f-cat-' + c.id, inp = E('input'); inp.type = 'radio'; inp.name = 'cat'; inp.id = id; inp.value = c.id; if (keep === c.id) inp.checked = true;
      inp.addEventListener('change', function () { toggleGoal(); setErr('err-category', ''); });
      var lab = E('label'); lab.htmlFor = id; lab.appendChild(catIcon(c.id)); lab.appendChild(E('span', '', c.label.replace(' & ', ' & ')));
      box.appendChild(inp); box.appendChild(lab);
    });
    toggleGoal();
  }
  function curCat() { var c = document.querySelector('#f-cats input:checked'); return c ? c.value : ''; }
  function toggleGoal() { $('f-goal-wrap').hidden = curCat() !== 'savings'; }
  function fillGoalSel(val) { var sel = $('f-goal'); clear(sel); var o = E('option', '', state.goals.length ? 'Choose a goal' : 'No goals yet. Create one first.'); o.value = ''; sel.appendChild(o); state.goals.forEach(function (g) { var x = E('option', '', g.name); x.value = g.id; if (g.id === val) x.selected = true; sel.appendChild(x); }); }
  function openEntry(id, pre) {
    pre = pre || {}; editingId = id || null;
    var e = id ? state.entries.filter(function (x) { return x.id === id; })[0] : null;
    $('entry-form').reset(); FIELDS.forEach(function (f) { setErr('err-' + f[0], '', f[1]); });
    setType(e ? e.type : pre.type || 'out', e ? e.category : pre.category || '');
    fillGoalSel(e ? e.goalId : pre.goalId);
    $('f-amount').value = e ? String(e.amountPaise / 100) : '';
    $('f-date').max = today(); $('f-date').value = e ? e.date : today();
    $('f-note').value = e ? e.note || '' : '';
    $('e-title').textContent = e ? 'Edit entry' : pre.category === 'savings' ? 'Add savings' : 'Add entry';
    $('f-submit').textContent = e ? 'Save changes' : pre.category === 'savings' ? 'Add savings' : 'Add entry'; $('f-delete').hidden = !e;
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
      $('sheet-entry').close(); toast('Entry updated.'); return;
    }
    var e = { id: C.newId(), date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: now, updatedAt: now };
    if (v.value.goalId) e.goalId = v.value.goalId;
    var tok = 'add-' + e.id, g = e.goalId ? goalOf(e.goalId) : null;
    mutate(function (s) { s.entries.push(e); }, tok);
    $('sheet-entry').close();
    toast((e.type === 'in' ? 'Added ' : g ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + (g ? ' for ' + g.name : ' · ' + cat(e.category).label), 'Undo', function () { if (undo(tok)) toast('Entry removed.'); });
  }
  function delEntry(id) {
    var e = state.entries.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var tok = 'del-' + id;
    mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== id; }); }, tok);
    toast('Deleted ' + cat(e.category).label + ' ' + inr(e.amountPaise), 'Undo', function () { if (undo(tok)) toast('Entry restored.'); });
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
    var v = C.validateGoal({ name: $('g-name').value, target: $('g-target').value, deadline: $('g-deadline').value }, today()), first = null;
    GF.forEach(function (f) { setErr('err-g-' + f[0], v.errors[f[0]], f[1]); if (v.errors[f[0]] && !first) first = f[1]; });
    if (!v.ok) { $(first).focus(); return; }
    var id = editingGoalId;
    mutate(function (s) {
      if (id) s.goals = s.goals.map(function (x) { return x.id === id ? { id: x.id, name: v.value.name, targetPaise: v.value.targetPaise, deadline: v.value.deadline, createdAt: x.createdAt } : x; });
      else s.goals.push({ id: C.newId(), name: v.value.name, targetPaise: v.value.targetPaise, deadline: v.value.deadline, createdAt: Date.now() });
    });
    $('sheet-goal').close();
    toast(id ? 'Goal updated.' : 'Goal created: ' + v.value.name + '.');
    nav('goals');
  }
  function delGoal(id) {
    var g = goalOf(id); if (!g) return;
    var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
    if (n && !window.confirm('Delete "' + g.name + '"? Its ' + n + ' savings ' + plural(n, 'entry', 'entries') + ' will be deleted too, and that money counts as in hand again.')) return;
    var tok = 'delg-' + id;
    mutate(function (s) { s.goals = s.goals.filter(function (x) { return x.id !== id; }); s.entries = s.entries.filter(function (e) { return e.goalId !== id; }); }, tok);
    $('sheet-goal').close();
    toast('Deleted goal ' + g.name, 'Undo', function () { if (undo(tok)) toast('Goal restored.'); });
  }

  // ---------- toast ----------
  var tt = null;
  function toast(msg, action, fn) {
    var el = $('toast'), a = $('toast-action'), dialogs = document.querySelectorAll('dialog[open]'), host = dialogs.length ? dialogs[dialogs.length - 1] : document.body;
    if (el.parentNode !== host) host.appendChild(el);
    $('toast-msg').textContent = msg;
    a.hidden = !action; a.textContent = action || ''; a.onclick = action ? function () { el.hidden = true; fn(); } : null;
    el.hidden = false; clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, action ? 7000 : 3000);
  }

  // ---------- navigation ----------
  var current = null;
  function nav(tab) { if (location.hash !== '#' + tab) location.hash = tab; else show(tab, true); }
  function show(tab, focus) {
    if (!TABS[tab]) tab = 'today';
    Object.keys(TABS).forEach(function (k) { $('s-' + k).hidden = k !== tab; });
    document.querySelectorAll('#tabs a[data-tab]').forEach(function (a) { if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.setAttribute('data-tab', tab);
    document.title = TABS[tab] + ' · MoneyWise Daily';
    if (tab === 'trends') { renderCats(); renderCal(); }
    if (current !== tab) window.scrollTo(0, 0);
    if (focus && current !== null) { var h = $('h-' + tab); if (h) h.focus({ preventScroll: true }); }
    current = tab;
  }

  function render() {
    renderToday(); renderHistory(); renderGoals(); renderCats(); renderCal(); renderTips(); renderSettings();
    $('note-sample').hidden = !hasSample();
    fillGoalSel($('f-goal').value);
  }

  function boot() {
    var r = ST.load();
    if (!r.storageOk) $('note-storage').hidden = false;
    if (r.state) state = r.state; else { state = MW.sample.build(today()); ST.save(state); }
    fillCatFilter(); setType('out', '');
    var ps = $('set-payday'); for (var i = 1; i <= 28; i++) { var o = E('option', '', ordinal(i)); o.value = String(i); ps.appendChild(o); }

    $('btn-add').addEventListener('click', function () { openEntry(null); });
    $('btn-first').addEventListener('click', function () { openEntry(null, { type: 'in', category: 'pocket' }); });
    $('btn-theme').addEventListener('click', function () { TH.toggle(); renderSettings(); });
    document.querySelectorAll('#set-theme button').forEach(function (b) { b.addEventListener('click', function () { TH.set(b.getAttribute('data-v')); renderSettings(); }); });
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderSettings);
    ps.addEventListener('change', function () { prefs.payday = parseInt(ps.value, 10) || 1; savePrefs(); renderToday(); toast('Pocket money day: the ' + ordinal(prefs.payday) + '.'); });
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
    $('b-clear').addEventListener('click', function () { mutate(function (s) { s.budget = null; }, 'bud'); toast('Budget removed.', 'Undo', function () { undo('bud'); }); });
    $('q').addEventListener('input', function () { filt.q = $('q').value; histLimit = 50; renderHistory(); });
    document.querySelectorAll('#q-type button').forEach(function (b) { b.addEventListener('click', function () { filt.type = b.getAttribute('data-t'); syncFilters(); renderHistory(); }); });
    $('q-cat').addEventListener('change', function () { filt.category = $('q-cat').value; renderHistory(); });
    ['from', 'to'].forEach(function (k) { $('q-' + k).addEventListener('change', function () { filt[k] = $('q-' + k).value; renderHistory(); }); });
    document.querySelectorAll('#q-when .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var w = b.getAttribute('data-w');
        if (w === 'custom') { customOpen = !customOpen; if (!customOpen) { filt.from = ''; filt.to = ''; syncFilters(); } renderHistory(); if (customOpen) $('q-from').focus(); return; }
        var rg = range(w); customOpen = false; filt.from = rg ? rg.from : ''; filt.to = rg ? rg.to : ''; syncFilters(); renderHistory();
      });
    });
    $('hist-more').addEventListener('click', function () { histLimit += 50; renderHistory(); });
    document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catP = b.getAttribute('data-p'); renderCats(); }); });
    $('cal-prev').addEventListener('click', function () { calOff -= 1; renderCal(); });
    $('cal-next').addEventListener('click', function () { if (calOff < 0) { calOff += 1; renderCal(); } });
    $('t-sample').addEventListener('click', function () {
      if (hasSample()) { clearSample(); return; }
      var smp = MW.sample.build(today());
      mutate(function (s) { s.entries = s.entries.concat(smp.entries); s.goals = s.goals.concat(smp.goals); if (!s.budget) s.budget = smp.budget; }, 'smp');
      toast('Sample data added.', 'Undo', function () { undo('smp'); });
    });
    $('t-export').addEventListener('click', function () { var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast('Backup downloaded.'); });
    $('t-import').addEventListener('click', function () { $('file-import').click(); });
    $('file-import').addEventListener('change', function () { var f = this.files && this.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { var r2 = ST.importJSON(String(rd.result)); if (!r2.ok) { toast(r2.error); return; } if (state.entries.length && !window.confirm('Replace the ' + state.entries.length + ' entries here with the ' + r2.state.entries.length + ' in this backup?')) return; mutate(function (s) { s.entries = r2.state.entries; s.goals = r2.state.goals; s.budget = r2.state.budget; }, 'imp'); toast('Imported ' + r2.state.entries.length + ' entries.' + (r2.dropped ? ' Skipped ' + r2.dropped + ' invalid.' : ''), 'Undo', function () { undo('imp'); }); }; rd.readAsText(f); this.value = ''; });
    $('t-reset').addEventListener('click', function () { if (!window.confirm('Delete ALL entries, goals and the budget from this browser? This cannot be undone.')) return; state = { entries: [], goals: [], budget: null }; ST.save(state); undoSnap = null; render(); toast('All data deleted.'); nav('today'); });
    $('btn-clear-sample').addEventListener('click', clearSample);
    ST.onExternalChange(function (st) { state = st; render(); });
    window.addEventListener('storage', function (ev) { if (ev.key === PREFS) { try { var p = JSON.parse(ev.newValue || '{}'); prefs.payday = p.payday >= 1 && p.payday <= 28 ? p.payday : 1; } catch (e) { prefs.payday = 1; } render(); } });
    window.addEventListener('scroll', function () { document.body.classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });

    show(location.hash.slice(1), false);
    render();
  }
  function clearSample() {
    mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); }, 'clr');
    toast('Sample data removed.', 'Undo', function () { if (undo('clr')) toast('Sample data restored.'); });
  }
  boot();
})();
