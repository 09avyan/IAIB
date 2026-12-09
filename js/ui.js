/* MoneyWise UI: rendering and event wiring. All user text is inserted with textContent (no innerHTML). */
(function () {
  'use strict';
  var C = window.MW.core;
  var $ = function (id) { return document.getElementById(id); };
  var H = {};            // handlers supplied by app.js
  var S = null;          // latest state
  var ui = { limit: 20, editingId: null, editingGoalId: null, filters: { preset: 'all', q: '', type: 'all', category: 'all', from: '', to: '' } };
  var toastTimer = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  var NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function today() { return C.todayISO(); }

  // ---------- errors ----------
  function setErr(id, msg, inputId) {
    var p = $(id);
    if (p) p.textContent = msg || '';
    var inp = inputId && $(inputId);
    if (inp) { if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
  }
  function clearEntryErrors() {
    [['err-type'], ['err-date', 'f-date'], ['err-category', 'f-category'], ['err-goalId', 'f-goal'], ['err-amount', 'f-amount'], ['err-note', 'f-note']].forEach(function (p) { setErr(p[0], '', p[1]); });
  }
  var ENTRY_FIELDS = { type: ['err-type', 'type-out'], date: ['err-date', 'f-date'], category: ['err-category', 'f-category'], goalId: ['err-goalId', 'f-goal'], amount: ['err-amount', 'f-amount'], note: ['err-note', 'f-note'] };

  // ---------- entry form ----------
  function currentType() { return $('type-in').checked ? 'in' : 'out'; }
  function fillCategories(type, selected) {
    var sel = $('f-category');
    clear(sel);
    var ph = el('option', '', 'Choose a category'); ph.value = ''; sel.appendChild(ph);
    (type === 'in' ? C.IN_CATS : C.OUT_CATS).forEach(function (c) {
      var o = el('option', '', c.label); o.value = c.id; sel.appendChild(o);
    });
    sel.value = selected || '';
    toggleGoalField();
  }
  function fillGoalSelect(selected) {
    var sel = $('f-goal');
    clear(sel);
    if (!S.goals.length) {
      var none = el('option', '', 'No goals yet - add one below'); none.value = ''; sel.appendChild(none);
    } else {
      var ph = el('option', '', 'Choose a goal'); ph.value = ''; sel.appendChild(ph);
      S.goals.forEach(function (g) { var o = el('option', '', g.name); o.value = g.id; sel.appendChild(o); });
    }
    sel.value = selected || '';
  }
  function toggleGoalField() { $('goal-field').hidden = !(currentType() === 'out' && $('f-category').value === 'savings'); }
  function resetEntryForm() {
    ui.editingId = null;
    $('entry-form').reset();
    $('type-out').checked = true;
    fillCategories('out');
    fillGoalSelect('');
    $('f-date').value = today();
    $('entry-title').textContent = 'Add an entry';
    $('entry-submit').textContent = 'Add entry';
    $('entry-cancel').hidden = true;
    clearEntryErrors();
  }
  function startEdit(id) {
    var e = S.entries.filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    ui.editingId = id;
    $(e.type === 'in' ? 'type-in' : 'type-out').checked = true;
    fillCategories(e.type, e.category);
    fillGoalSelect(e.goalId || '');
    $('f-date').value = e.date;
    $('f-amount').value = String(e.amountPaise / 100);
    $('f-note').value = e.note || '';
    $('entry-title').textContent = 'Edit entry';
    $('entry-submit').textContent = 'Save changes';
    $('entry-cancel').hidden = false;
    clearEntryErrors();
    toggleGoalField();
    renderHistory();
    $('entry-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('f-amount').focus({ preventScroll: true });
  }
  function submitEntry(ev) {
    ev.preventDefault();
    var input = { date: $('f-date').value, type: currentType(), category: $('f-category').value, goalId: $('f-goal').value, amount: $('f-amount').value, note: $('f-note').value };
    var r = C.validateEntry(input, today(), S.goals);
    clearEntryErrors();
    if (!r.ok) {
      var first = null;
      Object.keys(r.errors).forEach(function (k) {
        var f = ENTRY_FIELDS[k]; if (!f) return;
        setErr(f[0], r.errors[k], f[1]);
        if (!first) first = $(f[1]);
      });
      if (first) first.focus();
      return;
    }
    var wasEdit = !!ui.editingId;
    H.saveEntry(r.value, ui.editingId);
    resetEntryForm();
    toast(wasEdit ? 'Entry updated.' : 'Entry added.');
  }

  // ---------- summary / alerts ----------
  function icon(id) {
    var sv = svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' });
    var u = svg('use', {}); u.setAttributeNS('http://www.w3.org/1999/xlink', 'href', '#' + id); u.setAttribute('href', '#' + id);
    sv.appendChild(u);
    return sv;
  }
  function pctOf(part, whole) { return whole > 0 ? part * 100 / whole : 0; }
  function renderSummary() {
    var t = C.totals(S.entries);
    var bal = C.formatINR(t.balancePaise);
    $('v-balance').textContent = bal;
    $('v-balance').setAttribute('data-len', bal.length > 11 ? 'xl' : bal.length > 8 ? 'l' : 's');
    $('v-in').textContent = C.formatINR(t.inPaise);
    $('v-out').textContent = C.formatINR(t.spentPaise);
    $('v-saved').textContent = C.formatINR(t.savedPaise);
    $('stat-balance').classList.toggle('neg', t.balancePaise < 0);
    $('hero-sub').textContent = t.balancePaise < 0 ? 'You have spent more than you received.' : 'Received − spent − saved to goals';
    var rb = $('ribbon'); clear(rb);
    var left = Math.max(t.balancePaise, 0);
    var base = Math.max(t.inPaise, t.spentPaise + t.savedPaise);
    [['r-out', t.spentPaise], ['r-sv', t.savedPaise]].forEach(function (p) {
      if (p[1] > 0 && base > 0) { var sp = el('span', p[0]); sp.style.width = pctOf(p[1], base) + '%'; rb.appendChild(sp); }
    });
    rb.classList.toggle('intro', !ui.introDone); ui.introDone = true;
    rb.setAttribute('aria-label', base ? 'Of ' + C.formatINR(base) + ': spent ' + C.formatINR(t.spentPaise) + ', saved to goals ' + C.formatINR(t.savedPaise) + ', left ' + C.formatINR(left) : 'No money recorded yet');
    $('welcome').hidden = !(S.entries.length === 0 && S.goals.length === 0);
  }
  var LEVEL_WORD = { info: 'Info', warn: 'Heads up', good: 'Good news' };
  var LEVEL_ICON = { info: 'i-info', warn: 'i-warn', good: 'i-good' };
  function renderAlerts() {
    var ul = $('alerts'); clear(ul);
    C.buildAlerts(S, today()).forEach(function (a) {
      var li = el('li', 'alert ' + a.level);
      li.appendChild(icon(LEVEL_ICON[a.level]));
      var body = el('div');
      var t = el('div', 't'); t.appendChild(el('span', 'sr', LEVEL_WORD[a.level] + ': ')); t.appendChild(document.createTextNode(a.text));
      body.appendChild(t);
      if (a.detail) body.appendChild(el('div', 'd', a.detail));
      li.appendChild(body);
      ul.appendChild(li);
    });
  }

  // ---------- goals ----------
  function renderGoals() {
    var box = $('goals-list'); clear(box);
    var sts = C.goalStatuses(S, today());
    if (!sts.length) box.appendChild(el('p', 'empty', 'No goal yet. Add one to see your progress and how much to save each day.'));
    sts.forEach(function (s) {
      var g = s.goal;
      var wrap = el('div', 'goal' + (s.state === 'reached' ? ' done' : ''));
      var top = el('div', 'goal-top');
      var left = el('div');
      left.appendChild(el('div', 'goal-name', g.name));
      var meta = s.state === 'reached' ? 'Goal reached' : s.state === 'active' ? 'by ' + C.formatDate(g.deadline, today()) + ' · ' + s.daysLeft + (s.daysLeft === 1 ? ' day left' : ' days left') : s.state === 'due' ? 'Due today' : 'Date passed ' + (-s.daysLeft) + (s.daysLeft === -1 ? ' day ago' : ' days ago');
      left.appendChild(el('div', 'goal-meta', meta));
      var rate = el('div', 'goal-rate');
      if (s.state === 'active') { rate.appendChild(el('b', '', C.formatINR(s.perDayRupees * 100))); rate.appendChild(el('span', '', 'to save a day')); }
      else if (s.state === 'reached') { rate.appendChild(el('b', '', 'Done')); rate.appendChild(el('span', '', 'well saved')); }
      else { rate.appendChild(el('b', '', C.formatINR(s.neededPaise))); rate.appendChild(el('span', '', 'still to go')); }
      top.appendChild(left); top.appendChild(rate);
      wrap.appendChild(top);
      var pr = el('progress'); pr.max = 100; pr.value = s.pctExact;
      pr.setAttribute('aria-label', 'Progress towards ' + g.name + ': ' + s.pct + '%');
      pr.textContent = s.pct + '%';
      wrap.appendChild(pr);
      var line = C.formatINR(s.savedPaise) + ' of ' + C.formatINR(g.targetPaise) + ' · ' + s.pct + '%';
      if (s.state === 'active') line += ' · ' + C.formatINR(s.neededPaise) + ' to go';
      wrap.appendChild(el('p', 'goal-line', line));
      var acts = el('div', 'goal-actions');
      var add = el('button', 'btn small', 'Add savings'); add.type = 'button';
      add.setAttribute('aria-label', 'Add savings for ' + g.name);
      add.addEventListener('click', function () { savingsFor(g.id); });
      var ed = el('button', 'btn small', 'Edit'); ed.type = 'button'; ed.setAttribute('aria-label', 'Edit goal ' + g.name);
      ed.addEventListener('click', function () { startGoalEdit(g.id); });
      var del = el('button', 'btn small danger-text', 'Delete'); del.type = 'button'; del.setAttribute('aria-label', 'Delete goal ' + g.name);
      del.addEventListener('click', function () { H.deleteGoal(g.id); });
      acts.appendChild(add); acts.appendChild(ed); acts.appendChild(del);
      wrap.appendChild(acts);
      box.appendChild(wrap);
    });
  }
  function savingsFor(goalId) {
    resetEntryForm();
    $('type-out').checked = true;
    fillCategories('out', 'savings');
    fillGoalSelect(goalId);
    $('entry-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('f-amount').focus({ preventScroll: true });
  }
  function clearGoalErrors() { setErr('err-g-name', '', 'g-name'); setErr('err-g-target', '', 'g-target'); setErr('err-g-deadline', '', 'g-deadline'); }
  function resetGoalForm() {
    ui.editingGoalId = null;
    $('goal-form').reset();
    $('goal-summary').textContent = 'Add a goal';
    $('goal-submit').textContent = 'Save goal';
    $('goal-details').open = false;
    clearGoalErrors();
  }
  function startGoalEdit(id) {
    var g = S.goals.filter(function (x) { return x.id === id; })[0];
    if (!g) return;
    ui.editingGoalId = id;
    $('g-name').value = g.name; $('g-target').value = String(g.targetPaise / 100); $('g-deadline').value = g.deadline;
    $('goal-summary').textContent = 'Editing goal';
    $('goal-submit').textContent = 'Save changes';
    $('goal-details').open = true;
    clearGoalErrors();
    $('goal-details').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('g-name').focus({ preventScroll: true });
  }
  function submitGoal(ev) {
    ev.preventDefault();
    var r = C.validateGoal({ name: $('g-name').value, target: $('g-target').value, deadline: $('g-deadline').value }, today());
    clearGoalErrors();
    if (!r.ok) {
      var map = { name: ['err-g-name', 'g-name'], target: ['err-g-target', 'g-target'], deadline: ['err-g-deadline', 'g-deadline'] };
      var first = null;
      Object.keys(r.errors).forEach(function (k) { setErr(map[k][0], r.errors[k], map[k][1]); if (!first) first = $(map[k][1]); });
      if (first) first.focus();
      return;
    }
    var edit = !!ui.editingGoalId;
    H.saveGoal(r.value, ui.editingGoalId);
    resetGoalForm();
    toast(edit ? 'Goal updated.' : 'Goal saved.');
  }

  // ---------- charts ----------
  function renderDonut() {
    var wrap = $('donut-wrap'); clear(wrap);
    var sp = C.spendByCategory(S.entries);
    if (!sp.list.length) { wrap.appendChild(el('p', 'empty', 'No spending yet. Add a "Money out" entry to see where your money goes.')); return; }
    var s = svg('svg', { viewBox: '0 0 42 42', class: 'donut', role: 'group' });
    s.setAttribute('aria-label', 'Spending by category');
    var track = svg('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', 'stroke-width': 6 }); track.style.stroke = 'var(--line)';
    s.appendChild(track);
    var offset = 25; // start at 12 o'clock
    sp.list.forEach(function (x) {
      var len = Math.max(x.exact - (sp.list.length > 1 ? 0.9 : 0), 0.3); // small gap between slices
      var c = svg('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', 'stroke-width': 6, 'stroke-dasharray': len.toFixed(3) + ' ' + (100 - len).toFixed(3), 'stroke-dashoffset': offset.toFixed(3), tabindex: 0, role: 'img' });
      c.style.stroke = x.color;
      var tip = x.label + ': ' + C.formatINR(x.paise) + ' (' + x.pct + '%)';
      c.setAttribute('data-tip', tip); c.setAttribute('aria-label', tip);
      s.appendChild(c);
      offset -= x.exact;
    });
    var t1 = svg('text', { x: 21, y: 21, 'text-anchor': 'middle', 'font-size': 4.6, 'font-weight': 700 }); t1.textContent = C.formatINR(sp.totalPaise);
    var t2 = svg('text', { x: 21, y: 25.8, 'text-anchor': 'middle', 'font-size': 2.7, opacity: 0.7 }); t2.textContent = 'spent in total';
    s.appendChild(t1); s.appendChild(t2);
    wrap.appendChild(s);
    var ul = el('ul', 'legend');
    sp.list.forEach(function (x) {
      var li = el('li');
      var sw = el('span', 'sw'); sw.style.background = x.color; sw.setAttribute('aria-hidden', 'true');
      li.appendChild(sw); li.appendChild(el('span', 'nm', x.label)); li.appendChild(el('span', 'am', C.formatINR(x.paise))); li.appendChild(el('span', 'pc', x.pct + '%'));
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
  }
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function renderWeek() {
    var wrap = $('week-wrap'); clear(wrap);
    var w = C.lastNDays(7, today());
    var days = C.dailySpend(S.entries, w.from, w.to);
    var total = days.reduce(function (a, d) { return a + d.paise; }, 0);
    $('week-sub').textContent = 'Today and the 6 days before. You spent ' + C.formatINR(total) + '.';
    var max = Math.max.apply(null, days.map(function (d) { return d.paise; }).concat([1]));
    var W = 300, Hh = 140, bw = 28, gap = (W - 7 * bw) / 8, base = 100;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + Hh, class: 'bars', role: 'group' });
    s.setAttribute('aria-label', 'Spending in the last 7 days');
    [0.5, 1].forEach(function (f) { var gl = svg('line', { x1: 0, x2: W, y1: base - 80 * f, y2: base - 80 * f, 'stroke-width': 1, 'stroke-dasharray': '2 4' }); gl.style.stroke = 'var(--line)'; s.appendChild(gl); });
    days.forEach(function (d, i) {
      var x = gap + i * (bw + gap);
      var isToday = d.date === today();
      var h = d.paise ? Math.max(4, Math.round(d.paise / max * 80)) : 0;
      var dt = C.parseISO(d.date);
      var tip = WD[dt.getDay()] + ' ' + C.formatDate(d.date, today()) + ': ' + (d.paise ? C.formatINR(d.paise) + ' spent' : 'no spending');
      var hit = svg('rect', { x: x - gap / 2, y: 8, width: bw + gap, height: base - 8 + 36, fill: 'transparent', 'data-tip': tip, tabindex: 0, role: 'img', 'aria-label': tip });
      if (h) { var r = svg('rect', { x: x, y: base - h, width: bw, height: h, rx: 5 }); r.style.fill = isToday ? 'var(--accent)' : 'var(--bar)'; if (isToday) { r.style.stroke = 'var(--ink)'; r.style.strokeWidth = '1.5'; } s.appendChild(r); }
      var axis = svg('line', { x1: x, x2: x + bw, y1: base + 0.5, y2: base + 0.5, 'stroke-width': 1.5 }); axis.style.stroke = 'var(--line-strong)'; s.appendChild(axis);
      if (d.paise) { var v = svg('text', { x: x + bw / 2, y: base - h - 5, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 600 }); v.textContent = String(Math.round(d.paise / 100)); s.appendChild(v); }
      var lb = svg('text', { x: x + bw / 2, y: base + 17, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': isToday ? 700 : 500 }); lb.textContent = isToday ? 'Today' : WD[dt.getDay()]; s.appendChild(lb);
      var dn = svg('text', { x: x + bw / 2, y: base + 30, 'text-anchor': 'middle', 'font-size': 9, opacity: 0.65 }); dn.textContent = String(dt.getDate()); s.appendChild(dn);
      s.appendChild(hit);
    });
    wrap.appendChild(s);
  }

  // ---------- budget, streak, badges, coach ----------
  function renderExtras() {
    var view = $('budget-view'); clear(view);
    if (S.budget) {
      var used = C.monthSpend(S.entries, today());
      var pct = Math.min(100, used * 100 / S.budget.monthlyPaise);
      view.appendChild(el('p', '', C.formatINR(used) + ' of ' + C.formatINR(S.budget.monthlyPaise) + ' spent in ' + C.monthLabel(today())));
      var pr = el('progress'); pr.max = 100; pr.value = pct; pr.setAttribute('aria-label', 'Budget used: ' + Math.floor(used * 100 / S.budget.monthlyPaise) + '%');
      view.appendChild(pr);
    } else view.appendChild(el('p', 'muted small', 'Set a monthly spending budget to get a warning before you overspend.'));
    $('budget-clear').hidden = !S.budget;
    var st = C.noSpendStreak(S.entries, today());
    var sk = $('streak'); clear(sk); sk.appendChild(icon('i-flame'));
    sk.appendChild(el('span', '', st + (st === 1 ? ' no-spend day' : ' no-spend days in a row') + (S.entries.length ? '' : ' (add entries to start)')));
    var ul = $('badges'); clear(ul);
    C.badges(S, today()).forEach(function (b) {
      var li = el('li', 'badge' + (b.earned ? ' on' : ''));
      li.appendChild(icon(b.earned ? 'i-good' : 'i-lock')); li.appendChild(document.createTextNode(b.label));
      li.setAttribute('aria-label', b.label + (b.earned ? ' - earned' : ' - locked'));
      ul.appendChild(li);
    });
    var tips = $('coach'); clear(tips);
    C.coachTips(S, today()).forEach(function (t) { tips.appendChild(el('li', '', t)); });
  }

  // ---------- history & filters ----------
  function currentFilter() {
    var f = ui.filters;
    return { q: f.q, type: f.type, category: f.category, from: f.from, to: f.to };
  }
  function fillFilterCategories() {
    var sel = $('q-category'); var prev = ui.filters.category;
    clear(sel);
    var all = el('option', '', 'All categories'); all.value = 'all'; sel.appendChild(all);
    var g1 = el('optgroup'); g1.label = 'Money in'; C.IN_CATS.forEach(function (c) { var o = el('option', '', c.label); o.value = c.id; g1.appendChild(o); }); sel.appendChild(g1);
    var g2 = el('optgroup'); g2.label = 'Money out'; C.OUT_CATS.forEach(function (c) { var o = el('option', '', c.label); o.value = c.id; g2.appendChild(o); }); sel.appendChild(g2);
    sel.value = prev;
  }
  function applyPreset(p) {
    var t = today();
    ui.filters.preset = p; ui.limit = 20;
    if (p === 'week') { var w = C.lastNDays(7, t); ui.filters.from = w.from; ui.filters.to = w.to; }
    else if (p === 'month') { var m = C.monthRange(t, 0); ui.filters.from = m.from; ui.filters.to = m.to; }
    else { ui.filters.from = ''; ui.filters.to = ''; }
    syncFilterInputs();
    renderHistory();
  }
  function syncFilterInputs() {
    var f = ui.filters;
    $('q-search').value = f.q; $('q-type').value = f.type; $('q-category').value = f.category; $('q-from').value = f.from; $('q-to').value = f.to;
    document.querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === f.preset)); });
  }
  function readFilterInputs() {
    var f = ui.filters;
    f.q = $('q-search').value; f.type = $('q-type').value; f.category = $('q-category').value; f.from = $('q-from').value; f.to = $('q-to').value;
    f.preset = ''; ui.limit = 20;
    var t = today();
    if (!f.from && !f.to) f.preset = 'all';
    else if (f.from === C.lastNDays(7, t).from && f.to === t) f.preset = 'week';
    else if (f.from === C.monthRange(t, 0).from && f.to === C.monthRange(t, 0).to) f.preset = 'month';
    document.querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === f.preset)); });
    renderHistory();
  }
  function renderHistory() {
    var f = currentFilter();
    var v = C.validateFilter(f);
    var msg = v.errors.range || v.errors.from || v.errors.to || '';
    $('err-filter').textContent = msg;
    if (!v.ok) { f.from = ''; f.to = ''; } // ignore an invalid date range rather than showing wrong results
    var rows = C.sortEntries(C.filterEntries(S.entries, f));
    var ul = $('history'); clear(ul);
    var inP = 0, outP = 0;
    rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else outP += e.amountPaise; });
    var filtered = rows.length !== S.entries.length;
    $('list-summary').textContent = S.entries.length
      ? 'Showing ' + rows.length + ' of ' + S.entries.length + ' ' + (S.entries.length === 1 ? 'entry' : 'entries') + ' · In ' + C.formatINR(inP) + ' · Out ' + C.formatINR(outP) + (filtered ? ' (filtered)' : '')
      : '';
    if (!S.entries.length) { ul.appendChild(el('li', 'empty', 'No entries yet. Add your first one using the form.')); return; }
    if (!rows.length) { ul.appendChild(el('li', 'empty', 'No entries match these filters. Try clearing them.')); return; }
    var shown = rows.slice(0, ui.limit);
    var goalName = {}; S.goals.forEach(function (g) { goalName[g.id] = g.name; });
    var daySpend = {}, dayIn = {};
    rows.forEach(function (e) { if (C.isSpend(e)) daySpend[e.date] = (daySpend[e.date] || 0) + e.amountPaise; else if (e.type === 'in') dayIn[e.date] = (dayIn[e.date] || 0) + e.amountPaise; });
    var yday = C.addDays(today(), -1), lastDay = null;
    function dayLabel(d) { return d === today() ? 'Today' : d === yday ? 'Yesterday' : WD[C.parseISO(d).getDay()] + ' ' + C.formatDate(d, today()); }
    shown.forEach(function (e) {
      if (e.date !== lastDay) {
        lastDay = e.date;
        var dh = el('li', 'day'); dh.appendChild(el('span', '', dayLabel(e.date)));
        var parts = [];
        if (dayIn[e.date]) parts.push('Received ' + C.formatINR(dayIn[e.date]));
        if (daySpend[e.date]) parts.push('Spent ' + C.formatINR(daySpend[e.date]));
        dh.appendChild(el('span', '', parts.join(' · ')));
        ul.appendChild(dh);
      }
      var cat = C.CAT[e.category];
      var li = el('li', 'entry' + (e.id === ui.editingId ? ' editing' : ''));
      var sw = el('span', 'sw'); sw.style.background = cat.color; sw.setAttribute('aria-hidden', 'true');
      var main = el('div', 'main');
      main.appendChild(el('div', 'cat', cat.label + (e.goalId && goalName[e.goalId] ? ' → ' + goalName[e.goalId] : '')));
      if (e.note) main.appendChild(el('div', 'note', e.note));
      var sign = e.type === 'in' ? '+' : '-';
      var amt = el('div', 'amt ' + (e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out'), sign + C.formatINR(e.amountPaise));
      var acts = el('div', 'acts');
      var label = cat.label + ' ' + C.formatINR(e.amountPaise) + ', ' + C.formatDate(e.date, today());
      var ed = el('button', 'btn small', 'Edit'); ed.type = 'button'; ed.setAttribute('aria-label', 'Edit ' + label);
      ed.addEventListener('click', function () { startEdit(e.id); });
      var del = el('button', 'btn small danger-text', 'Delete'); del.type = 'button'; del.setAttribute('aria-label', 'Delete ' + label);
      del.addEventListener('click', function () { if (ui.editingId === e.id) resetEntryForm(); H.deleteEntry(e.id); });
      acts.appendChild(ed); acts.appendChild(del);
      li.appendChild(sw); li.appendChild(main); li.appendChild(amt); li.appendChild(acts);
      ul.appendChild(li);
    });
    if (rows.length > shown.length) {
      var more = el('li', 'more'); var mb = el('button', 'btn', 'Show 20 more (' + (rows.length - shown.length) + ' left)'); mb.type = 'button';
      mb.addEventListener('click', function () { ui.limit += 20; renderHistory(); });
      more.appendChild(mb); ul.appendChild(more);
    }
  }

  // ---------- toast ----------
  function toast(msg, actionLabel, onAction) {
    var t = $('toast'); var a = $('toast-action');
    $('toast-msg').textContent = msg;
    a.hidden = !actionLabel;
    a.textContent = actionLabel || '';
    a.onclick = function () { t.hidden = true; if (onAction) onAction(); };
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, actionLabel ? 7000 : 3000);
  }

  // ---------- main render ----------
  function render(state, ctx) {
    S = state;
    var t = today();
    $('f-date').max = t;
    $('q-from').max = ''; $('q-to').max = '';
    $('g-deadline').min = C.addDays(t, 1);
    if (ui.editingId && !S.entries.some(function (e) { return e.id === ui.editingId; })) resetEntryForm();
    if (ui.editingGoalId && !S.goals.some(function (g) { return g.id === ui.editingGoalId; })) resetGoalForm();
    // keep the goal dropdown current without disturbing the user's choice
    var chosen = $('f-goal').value; fillGoalSelect(chosen);
    if (!$('f-date').value) $('f-date').value = t;
    $('banner-storage').hidden = !(ctx && ctx.storageBlocked);
    $('banner-sample').hidden = !(S.entries.some(function (e) { return e.sample; }) || S.goals.some(function (g) { return g.sample; }));
    renderSummary(); renderAlerts(); renderGoals(); renderDonut(); renderWeek(); renderExtras(); renderHistory();
  }

  // ---------- init ----------
  function init(handlers, state) {
    H = handlers; S = state;
    fillCategories('out'); fillFilterCategories();
    $('f-date').value = today();
    document.querySelectorAll('input[name=type]').forEach(function (r) {
      r.addEventListener('change', function () { fillCategories(currentType()); setErr('err-category', '', 'f-category'); });
    });
    $('f-category').addEventListener('change', toggleGoalField);
    $('entry-form').addEventListener('submit', submitEntry);
    $('entry-cancel').addEventListener('click', function () { resetEntryForm(); renderHistory(); });
    $('goal-form').addEventListener('submit', submitGoal);
    $('goal-cancel').addEventListener('click', resetGoalForm);
    $('budget-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var r = C.validateBudget($('b-amount').value);
      setErr('err-budget', r.ok ? '' : r.error, 'b-amount');
      if (!r.ok) return;
      H.setBudget(r.paise); $('b-amount').value = ''; toast('Budget set.');
    });
    $('budget-clear').addEventListener('click', function () { H.setBudget(null); toast('Budget removed.'); });
    ['q-search', 'q-type', 'q-category', 'q-from', 'q-to'].forEach(function (id) { $(id).addEventListener('input', readFilterInputs); $(id).addEventListener('change', readFilterInputs); });
    document.querySelectorAll('.chip').forEach(function (b) { b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); }); });
    $('filter-clear').addEventListener('click', function () { ui.filters = { preset: 'all', q: '', type: 'all', category: 'all', from: '', to: '' }; syncFilterInputs(); renderHistory(); });
    $('fab').addEventListener('click', function () { $('entry-card').scrollIntoView({ behavior: 'smooth' }); $('f-amount').focus({ preventScroll: true }); });
    // chart tooltips (hover, focus and touch)
    var tip = $('tip');
    function showTip(target, x, y) {
      tip.textContent = target.getAttribute('data-tip'); tip.hidden = false;
      var w = tip.offsetWidth, h = tip.offsetHeight;
      var left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8);
      var top = y - h - 12; if (top < 8) top = y + 18;
      tip.style.left = left + 'px'; tip.style.top = top + 'px';
    }
    document.addEventListener('pointerover', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) showTip(t, ev.clientX, ev.clientY); });
    document.addEventListener('pointermove', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) showTip(t, ev.clientX, ev.clientY); else tip.hidden = true; });
    document.addEventListener('pointerout', function (ev) { if (ev.target.closest && ev.target.closest('[data-tip]')) tip.hidden = true; });
    document.addEventListener('focusin', function (ev) { var t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) { var r = t.getBoundingClientRect(); showTip(t, r.left + r.width / 2, r.top); } });
    document.addEventListener('focusout', function () { tip.hidden = true; });
    window.addEventListener('scroll', function () { tip.hidden = true; }, { passive: true });
    $('welcome-add').addEventListener('click', function () { $('entry-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('f-amount').focus({ preventScroll: true }); });
    $('welcome-sample').addEventListener('click', function () { H.loadSample(); });
    if (window.innerWidth < 600) $('filters').open = false; // keep the history visible on phones
    // menu
    function closeMenu() { $('menu').open = false; }
    $('btn-sample').addEventListener('click', function () { closeMenu(); H.loadSample(); });
    $('btn-export').addEventListener('click', function () { closeMenu(); H.exportData(); });
    $('btn-import').addEventListener('click', function () { closeMenu(); $('file-import').click(); });
    $('btn-reset').addEventListener('click', function () { closeMenu(); H.resetAll(); });
    $('btn-clear-sample').addEventListener('click', function () { H.clearSample(); });
    $('file-import').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { H.importData(String(rd.result)); };
      rd.readAsText(f);
      ev.target.value = '';
    });
    document.addEventListener('click', function (ev) { if (!$('menu').contains(ev.target)) closeMenu(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && H.refresh) H.refresh(); });
  }

  window.MW.ui = { init: init, render: render, toast: toast, resetEntryForm: resetEntryForm };
})();
