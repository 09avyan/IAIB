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
  function renderSummary() {
    var t = C.totals(S.entries);
    $('v-balance').textContent = C.formatINR(t.balancePaise);
    $('v-in').textContent = C.formatINR(t.inPaise);
    $('v-out').textContent = C.formatINR(t.spentPaise);
    $('v-saved').textContent = C.formatINR(t.savedPaise);
    $('stat-balance').classList.toggle('neg', t.balancePaise < 0);
  }
  var ICONS = { info: 'ℹ️', warn: '⚠️', good: '🎉' };
  var LEVEL_WORD = { info: 'Info', warn: 'Heads up', good: 'Good news' };
  function renderAlerts() {
    var ul = $('alerts'); clear(ul);
    C.buildAlerts(S, today()).forEach(function (a) {
      var li = el('li', 'alert ' + a.level);
      var ic = el('span', 'ic', ICONS[a.level]); ic.setAttribute('aria-hidden', 'true');
      var body = el('div');
      var sr = el('span', 'sr', LEVEL_WORD[a.level] + ': ');
      var t = el('div', 't'); t.appendChild(sr); t.appendChild(document.createTextNode(a.text));
      body.appendChild(t);
      if (a.detail) body.appendChild(el('div', 'd', a.detail));
      li.appendChild(ic); li.appendChild(body);
      ul.appendChild(li);
    });
  }

  // ---------- goals ----------
  function renderGoals() {
    var box = $('goals-list'); clear(box);
    var sts = C.goalStatuses(S, today());
    if (!sts.length) box.appendChild(el('p', 'empty', 'No goal yet. Add one to see your progress and a daily saving target.'));
    sts.forEach(function (s) {
      var g = s.goal;
      var wrap = el('div', 'goal');
      var head = el('div', 'goal-head');
      head.appendChild(el('span', 'goal-name', g.name));
      var meta = s.state === 'reached' ? 'Reached 🎉' : s.state === 'active' ? 'by ' + C.formatDate(g.deadline, today()) + ' · ' + s.daysLeft + (s.daysLeft === 1 ? ' day left' : ' days left') : s.state === 'due' ? 'due today' : 'passed ' + (-s.daysLeft) + (s.daysLeft === -1 ? ' day ago' : ' days ago');
      head.appendChild(el('span', 'goal-meta', meta));
      wrap.appendChild(head);
      var pr = el('progress'); pr.max = 100; pr.value = s.pctExact;
      pr.setAttribute('aria-label', 'Progress towards ' + g.name + ': ' + s.pct + '%');
      pr.textContent = s.pct + '%';
      wrap.appendChild(pr);
      var line = C.formatINR(s.savedPaise) + ' of ' + C.formatINR(g.targetPaise) + ' · ' + s.pct + '%';
      if (s.state === 'active') line += ' · save ' + C.formatINR(s.perDayRupees * 100) + '/day';
      else if (s.state !== 'reached') line += ' · ' + C.formatINR(s.neededPaise) + ' to go';
      wrap.appendChild(el('p', 'goal-line', line));
      var acts = el('div', 'goal-actions');
      var add = el('button', 'btn small', '＋ Add savings'); add.type = 'button';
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
    $('goal-summary').textContent = '＋ Add a goal';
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
    if (!sp.list.length) { wrap.appendChild(el('p', 'empty', 'No spending yet. Add a "Money out" entry to see your categories.')); return; }
    var s = svg('svg', { viewBox: '0 0 42 42', class: 'donut', role: 'img' });
    s.setAttribute('aria-label', 'Spending by category: ' + sp.list.map(function (x) { return x.label + ' ' + x.pct + '%'; }).join(', '));
    s.appendChild(svg('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', stroke: 'var(--line)', 'stroke-width': 6 }));
    var offset = 25; // start at 12 o'clock
    sp.list.forEach(function (x) {
      var len = x.exact;
      var c = svg('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', stroke: x.color, 'stroke-width': 6, 'stroke-dasharray': len.toFixed(3) + ' ' + (100 - len).toFixed(3), 'stroke-dashoffset': offset.toFixed(3) });
      s.appendChild(c);
      offset -= len;
    });
    var t1 = svg('text', { x: 21, y: 20.5, 'text-anchor': 'middle', 'font-size': 4.6, 'font-weight': 700 }); t1.textContent = C.formatINR(sp.totalPaise);
    var t2 = svg('text', { x: 21, y: 26, 'text-anchor': 'middle', 'font-size': 2.8 }); t2.textContent = 'spent';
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
  function renderWeek() {
    var wrap = $('week-wrap'); clear(wrap);
    var w = C.lastNDays(7, today());
    var days = C.dailySpend(S.entries, w.from, w.to);
    var total = days.reduce(function (a, d) { return a + d.paise; }, 0);
    $('week-sub').textContent = 'Today and the 6 days before · spent ' + C.formatINR(total);
    var max = Math.max.apply(null, days.map(function (d) { return d.paise; }).concat([1]));
    var W = 280, Hh = 130, bw = 26, gap = (W - 7 * bw) / 8;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + Hh, class: 'bars', role: 'img' });
    s.setAttribute('aria-label', 'Spending in the last 7 days: ' + days.map(function (d) { return C.formatDate(d.date, today()) + ' ' + C.formatINR(d.paise); }).join(', '));
    days.forEach(function (d, i) {
      var x = gap + i * (bw + gap);
      var h = d.paise ? Math.max(3, Math.round(d.paise / max * 80)) : 0;
      s.appendChild(svg('rect', { x: x, y: 96 - h, width: bw, height: h, rx: 4, fill: d.date === today() ? 'var(--brand)' : 'var(--out)', opacity: d.paise ? 1 : 0 }));
      s.appendChild(svg('line', { x1: x, x2: x + bw, y1: 96.5, y2: 96.5, stroke: 'var(--line)', 'stroke-width': 1 }));
      if (d.paise) { var v = svg('text', { x: x + bw / 2, y: 92 - h, 'text-anchor': 'middle', 'font-size': 9 }); v.textContent = String(Math.round(d.paise / 100)); s.appendChild(v); }
      var dn = C.parseISO(d.date).getDay();
      var lb = svg('text', { x: x + bw / 2, y: 112, 'text-anchor': 'middle', 'font-size': 10 }); lb.textContent = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][dn]; s.appendChild(lb);
      var dt = svg('text', { x: x + bw / 2, y: 124, 'text-anchor': 'middle', 'font-size': 8.5, opacity: .7 }); dt.textContent = String(C.parseISO(d.date).getDate()); s.appendChild(dt);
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
    $('streak').textContent = '🔥 ' + st + (st === 1 ? ' no-spend day' : ' no-spend days') + (S.entries.length ? '' : ' (add entries to start)');
    var ul = $('badges'); clear(ul);
    C.badges(S, today()).forEach(function (b) {
      var li = el('li', 'badge' + (b.earned ? ' on' : ''), (b.earned ? '🏅 ' : '🔒 ') + b.label);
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
    shown.forEach(function (e) {
      var cat = C.CAT[e.category];
      var li = el('li', 'entry' + (e.id === ui.editingId ? ' editing' : ''));
      var main = el('div', 'main');
      main.appendChild(el('div', 'cat', cat.label + (e.goalId && goalName[e.goalId] ? ' → ' + goalName[e.goalId] : '')));
      main.appendChild(el('div', 'when', C.formatDate(e.date, today())));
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
      li.appendChild(main); li.appendChild(amt); li.appendChild(acts);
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
