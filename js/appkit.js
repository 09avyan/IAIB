/* MoneyWise app kit: the app shell (tabs, sheets, history, settings) under the main view.
   State + undo, the entry and goal sheets, history with filters, settings, toasts and the hash router.
   A view supplies its markup (same ids) and a render(K) for its own screens. */
(function () {
  'use strict';
  var MW = window.MW, C = MW.core, ST = MW.storage, TH = MW.theme;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // category glyphs on a 24px grid, one stroke weight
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
    other_in: 'M12 6v12M6 12h12',
    lent: 'M5 12h12M13 7.5l4.5 4.5-4.5 4.5M5 5v14',
    got_back: 'M19 12H7M11 7.5L6.5 12l4.5 4.5M19 5v14',
    borrowed: 'M19 12H7M11 7.5L6.5 12l4.5 4.5M5 5v14',
    paid_back: 'M5 12h12M13 7.5l4.5 4.5-4.5 4.5M19 5v14'
  };
  var LV = { info: 'M12 11v5.5M12 7.8h.01', warn: 'M12 7.5v6M12 16.8h.01', good: 'M7.5 12.5l3 3 6-6.5' };

  function E(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function S(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function svgPath(d, cls, vb) { var s = S('svg', { viewBox: vb || '0 0 24 24', 'aria-hidden': 'true' }); if (cls) s.setAttribute('class', cls); s.appendChild(S('path', { d: d })); return s; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function inr(p) { return C.formatINR(p); }
  function today() { return C.todayISO(); }
  // short labels for tight chart space: <₹1, ₹950, ₹2.5k, ₹1.2L, ₹3Cr (the exact value goes in the tooltip)
  function inrShort(p) {
    var r = p / 100, f = function (v, u) { var x = v >= 100 ? Math.round(v) : Math.round(v * 10) / 10; return '₹' + x + u; };
    return r < 1 ? '<₹1' : r < 1000 ? '₹' + Math.round(r) : r < 1e5 ? f(r / 1e3, 'k') : r < 1e7 ? f(r / 1e5, 'L') : f(r / 1e7, 'Cr');
  }
  function cat(id) { return C.CAT[id] || { label: id, type: 'out' }; }
  function plural(n, a, b) { return n === 1 ? a : b; }
  function dash(s) { return s.replace(/ - /g, ' – ').replace(/"([^"]*)"/g, '“$1”'); }
  function shortDay(iso) { var d = C.parseISO(iso); return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + (iso.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.getFullYear() : ''); }
  function dayMonth(iso) { var d = C.parseISO(iso); return d.getDate() + ' ' + MON[d.getMonth()] + (iso.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.getFullYear() : ''); }
  function dayLabel(iso) { var t = today(); return iso === t ? 'Today' : iso === C.addDays(t, -1) ? 'Yesterday' : shortDay(iso); }
  function btn(label, cls, fn, aria) { var b = E('button', cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; }
  function chev() { return svgPath('M6 3.5l4.5 4.5L6 12.5', 'chev', '0 0 16 16'); }
  function catIcon(id, cls) {
    var c = cat(id), el = E('span', 'ci k-' + id + ' t-' + (c.loan ? 'fr' : c.type === 'in' ? 'in' : id === 'savings' ? 'sv' : 'out') + (cls ? ' ' + cls : ''));
    el.appendChild(svgPath(GLYPH[id] || GLYPH.other_out)); el.setAttribute('aria-hidden', 'true'); return el;
  }
  function range(p) { var t = today(); if (p === 'week') return C.lastNDays(7, t); if (p === 'month') return { from: C.monthRange(t, 0).from, to: t }; return null; }

  var cfg, state, undoSnap = null, undoOwner = null, editingId = null, editingGoalId = null, entryType = 'out';
  var filt = { q: '', type: 'all', category: 'all', from: '', to: '' }, customOpen = false, histLimit = 50, current = null;

  function goalOf(id) { return state.goals.filter(function (g) { return g.id === id; })[0]; }
  function hasSample() { return state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (g) { return g.sample; }); }
  function snapshot() { return JSON.parse(JSON.stringify(state)); }
  function mutate(fn, owner) { var before = snapshot(); fn(state); if (!ST.save(state)) $('note-storage').hidden = false; undoSnap = before; undoOwner = owner || null; render(); }
  function undo(owner) { if (!undoSnap || undoOwner !== owner) return false; state = undoSnap; undoSnap = null; undoOwner = null; ST.save(state); render(); return true; }

  // projection from the last 30 days of saving for one goal
  function paceLine(st) {
    var g = st.goal;
    if (st.state === 'reached') return 'Reached';
    if (st.state !== 'active') return 'Date passed. Edit to reset';
    var win = C.lastNDays(30, today()), last30 = state.entries.reduce(function (s, e) { return s + (C.isSaving(e) && e.goalId === g.id && C.inRange(e.date, win.from, win.to) ? e.amountPaise : 0); }, 0);
    if (!last30) return 'Nothing saved in 30 days';
    var proj = st.savedPaise + Math.round(last30 / 30 * st.daysLeft);
    return proj >= g.targetPaise ? 'On pace' : inr(g.targetPaise - proj) + ' short at this pace';
  }
  // where an alert leads
  function alertGo(x) {
    if (x.id.indexOf('goal-') === 0 && x.id !== 'goal-none') return function () { nav(cfg.goalsTab); };
    if (x.id === 'goal-none') return function () { openGoal(null); };
    if (x.id === 'share' || x.id === 'week' || x.id === 'budget') return function () { nav(cfg.statsTab); };
    if (x.id === 'inactive') return function () { openEntry(null); };
    if (x.id.indexOf('loan-') === 0) return function () { showHistory({ q: x.person || '' }); };
    return function () { nav(cfg.feedTab); };
  }
  function alertGoal(x) { return x.id.indexOf('goal-') === 0 && x.id !== 'goal-none' ? goalOf(x.id.slice(5)) : null; }

  // ---------- history ----------
  function fillCatFilter() {
    var sel = $('q-cat'); clear(sel); var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a);
    [['Money in', C.IN_CATS], ['Money out', C.OUT_CATS], ['Friends', C.LOAN_CATS]].forEach(function (g) { var og = E('optgroup'); og.label = g[0]; g[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); });
  }
  function syncFilters() {
    $('q').value = filt.q; $('q-cat').value = filt.category; $('q-from').value = filt.from; $('q-to').value = filt.to;
    document.querySelectorAll('#q-type button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === filt.type)); });
  }
  function showHistory(f) { filt = { q: f.q || '', type: f.type || 'all', category: f.category || 'all', from: f.from || '', to: f.to || '' }; histLimit = 50; customOpen = false; syncFilters(); renderHistory(); nav(cfg.feedTab); }
  function clearFilters() { filt = { q: '', type: 'all', category: 'all', from: '', to: '' }; customOpen = false; syncFilters(); renderHistory(); }
  function entRow(e) {
    var c = cat(e.category), g = e.goalId ? goalOf(e.goalId) : null, kind = c.loan ? 'fr' : e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
    var li = E('li'), b = E('button', 'ent'); b.type = 'button'; b.setAttribute('data-id', e.id);
    var who = c.loan ? loanLine(e) : '';
    b.setAttribute('aria-label', (c.loan ? who + ' ' : kind === 'in' ? 'Received ' : kind === 'sv' ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + ', ' + (c.loan ? '' : c.label) + (e.note ? ', ' + e.note : '') + ', ' + shortDay(e.date) + '. Edit');
    b.appendChild(catIcon(e.category));
    var tx = E('span', 'e-t'); tx.appendChild(E('span', 'e-n', c.loan ? who : e.note || (kind === 'sv' ? (g ? g.name : 'Savings') : c.label)));
    tx.appendChild(E('span', 'e-c', c.loan ? 'Friends' + (e.note ? ' · ' + e.note : '') : kind === 'sv' ? 'Saved' + (g && e.note ? ' · ' + g.name : '') : c.label)); b.appendChild(tx);
    b.appendChild(E('span', 'e-a ' + kind, (e.type === 'in' ? '+' : '−') + inr(e.amountPaise)));
    b.addEventListener('click', function () { openEntry(e.id); });
    li.appendChild(b); return li;
  }
  // "Lent to Ravi", "Ravi paid back", "Borrowed from Meera", "Paid back Meera"
  function loanLine(e) {
    var p = e.person || 'a friend';
    return e.category === 'lent' ? 'Lent to ' + p : e.category === 'got_back' ? p + ' paid back' : e.category === 'borrowed' ? 'Borrowed from ' + p : 'Paid back ' + p;
  }
  function renderHistory() {
    var t = today(), v = C.validateFilter(filt), f = { q: filt.q, type: filt.type, category: filt.category, from: v.ok ? filt.from : '', to: v.ok ? filt.to : '' };
    $('err-filter').textContent = v.errors.range || v.errors.from || v.errors.to || '';
    var wk = C.lastNDays(7, t), mo = range('month'), when = !filt.from && !filt.to ? 'all' : filt.from === wk.from && filt.to === wk.to ? 'week' : filt.from === mo.from && filt.to === mo.to ? 'month' : 'custom';
    if (when === 'custom') customOpen = true;
    document.querySelectorAll('#q-when .chip').forEach(function (b) { var w = b.getAttribute('data-w'); if (w === 'custom') b.setAttribute('aria-expanded', String(customOpen)); else b.setAttribute('aria-pressed', String(!customOpen && w === when)); });
    $('q-range').hidden = !customOpen;
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), box = $('hist'); clear(box);
    var all = state.entries.length, filtered = rows.length !== all || !!(filt.q || filt.type !== 'all' || filt.category !== 'all' || filt.from || filt.to);
    var inP = 0, outP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else outP += e.amountPaise; });
    var sum = $('hist-sum'); sum.hidden = !filtered || !all;
    sum.textContent = rows.length + ' of ' + all + (outP ? ' · −' + inr(outP) : '') + (inP ? ' · +' + inr(inP) : '');
    if (!all) { var em = E('div', 'empty'); em.appendChild(E('p', '', 'Nothing yet.')); em.appendChild(btn('Add an entry', 'btn primary', function () { openEntry(null); })); box.appendChild(em); }
    else if (!rows.length) { var e2 = E('div', 'empty'); e2.appendChild(E('p', '', 'No matches.')); e2.appendChild(btn('Clear filters', 'btn', clearFilters)); box.appendChild(e2); }
    var cur = null, ul = null;
    rows.slice(0, histLimit).forEach(function (e) {
      if (e.date !== cur) {
        if (cfg.histBreak) { var br = cfg.histBreak(cur, e.date, filtered); if (br) box.appendChild(br); }
        cur = e.date; var sec = E('section', 'day'); sec.appendChild(E('h2', '', dayLabel(cur))); ul = E('ul'); sec.appendChild(ul); box.appendChild(sec);
      }
      ul.appendChild(entRow(e));
    });
    if (cfg.onHistory) cfg.onHistory(filtered, rows.length);
    var more = $('hist-more'); more.hidden = rows.length <= histLimit; more.textContent = 'Show ' + Math.min(50, rows.length - histLimit) + ' more';
  }

  // ---------- settings ----------
  function renderSettings() {
    var th = TH.get();
    document.querySelectorAll('#set-theme button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === th)); });
    $('btn-theme').setAttribute('aria-label', TH.isDark() ? 'Switch to light theme' : 'Switch to dark theme');
    var bn = $('budget-now'); bn.hidden = !state.budget; bn.textContent = state.budget ? inr(state.budget.monthlyPaise) + ' a month' : '';
    $('b-clear').hidden = !state.budget; $('b-save').textContent = state.budget ? 'Change' : 'Set';
    $('t-sample-l').textContent = hasSample() ? 'Remove sample data' : 'Load sample data';
  }

  // ---------- entry sheet ----------
  var FIELDS = [['amount', 'f-amount'], ['category', null], ['person', 'f-person'], ['goalId', 'f-goal'], ['date', 'f-date'], ['note', 'f-note']];
  function setErr(id, msg, input) { $(id).textContent = msg || ''; if (input) { if (msg) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); } }
  // four kinds of entry: Spent (a category), Got (a source), Saved (a goal; stored as money out, category savings)
  // and Friends (lent, borrowed or paid back, with a name; stored as money in or out by its category)
  function setType(t, keep) {
    var save = t === 'save' || (t === 'out' && keep === 'savings'), fr = t === 'friend' || !!(cat(keep).loan && C.CAT[keep]);
    entryType = save ? 'save' : fr ? 'friend' : t; $(save ? 'f-save' : fr ? 'f-friend' : t === 'in' ? 'f-in' : 'f-out').checked = true;
    var box = $('f-cats'); clear(box); $('f-cat-wrap').hidden = save; box.classList.toggle('fr', fr);
    $('f-person-wrap').hidden = !fr;
    if (!save) (fr ? C.LOAN_CATS : t === 'in' ? C.IN_CATS : C.OUT_CATS.filter(function (c) { return c.id !== 'savings'; })).forEach(function (c) {
      var id = 'f-cat-' + c.id, inp = E('input'); inp.type = 'radio'; inp.name = 'cat'; inp.id = id; inp.value = c.id; if (keep === c.id) inp.checked = true;
      inp.addEventListener('change', function () { toggleGoal(); setErr('err-category', ''); });
      var lab = E('label'); lab.htmlFor = id; lab.appendChild(catIcon(c.id)); lab.appendChild(E('span', '', c.label));
      box.appendChild(inp); box.appendChild(lab);
    });
    toggleGoal();
  }
  function curCat() { if (entryType === 'save') return 'savings'; var c = document.querySelector('#f-cats input:checked'); return c ? c.value : ''; }
  function fillPeople() { var dl = $('f-people'), seen = {}; clear(dl); C.loans(state.entries, today()).concat(state.entries.filter(C.isLoan).map(function (e) { return { person: e.person }; })).forEach(function (p) { var k = String(p.person || '').toLowerCase(); if (!k || seen[k]) return; seen[k] = true; var o = E('option'); o.value = p.person; dl.appendChild(o); }); }
  function toggleGoal() { $('f-goal-wrap').hidden = entryType !== 'save'; }
  function fillGoalSel(val) { var sel = $('f-goal'); clear(sel); var o = E('option', '', state.goals.length ? 'Choose a goal' : 'Create a goal first'); o.value = ''; sel.appendChild(o); state.goals.forEach(function (g) { var x = E('option', '', g.name); x.value = g.id; if (g.id === val) x.selected = true; sel.appendChild(x); }); }
  function openEntry(id, pre) {
    pre = pre || {}; editingId = id || null;
    var e = id ? state.entries.filter(function (x) { return x.id === id; })[0] : null;
    $('entry-form').reset(); FIELDS.forEach(function (f) { setErr('err-' + f[0], '', f[1]); });
    setType(e ? e.type : pre.type || 'out', e ? e.category : pre.category || '');
    fillGoalSel(e ? e.goalId : pre.goalId); fillPeople();
    $('f-person').value = e ? e.person || '' : pre.person || '';
    $('f-amount').value = e ? String(e.amountPaise / 100) : pre.amount ? String(pre.amount) : '';
    $('f-date').max = today(); $('f-date').value = e ? e.date : today();
    $('f-note').value = e ? e.note || '' : '';
    $('e-title').textContent = e ? 'Edit entry' : pre.category === 'savings' ? 'Add savings' : pre.type === 'friend' || cat(pre.category).loan ? 'Friends' : 'New entry';
    $('f-submit').textContent = e ? 'Save changes' : pre.category === 'savings' ? 'Save it' : 'Add';
    $('f-delete').hidden = !e;
    toggleGoal();
    var d = $('sheet-entry'); if (!d.open) d.showModal();
    setTimeout(function () { $('f-amount').focus(); }, 30);
  }
  function submitEntry(ev) {
    ev.preventDefault();
    var cc = curCat(), t = today(), input = { type: entryType === 'save' ? 'out' : entryType === 'friend' ? (C.CAT[cc] ? C.CAT[cc].type : 'friend') : entryType, category: cc, amount: $('f-amount').value, date: $('f-date').value, note: $('f-note').value, goalId: $('f-goal').value, person: $('f-person').value };
    if (entryType === 'friend' && !cc) input.type = 'out';
    var v = C.validateEntry(input, t, state.goals), first = null;
    FIELDS.forEach(function (f) { var msg = v.errors[f[0]] || (f[0] === 'category' && v.errors.type) || ''; setErr('err-' + f[0], msg, f[1]); if (msg && !first) first = f[1] || 'f-cats'; });
    if (!v.ok) { var fe = first === 'f-cats' ? document.querySelector('#f-cats input') : $(first); if (fe) fe.focus(); return; }
    var now = Date.now(), id = editingId;
    if (id) {
      mutate(function (s) { s.entries = s.entries.map(function (x) { if (x.id !== id) return x; var n = { id: x.id, date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: x.createdAt, updatedAt: now }; if (v.value.goalId) n.goalId = v.value.goalId; if (v.value.person) n.person = v.value.person; return n; }); });
      $('sheet-entry').close(); toast('Updated'); return;
    }
    var e = { id: C.newId(), date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: now, updatedAt: now };
    if (v.value.goalId) e.goalId = v.value.goalId;
    if (v.value.person) e.person = v.value.person;
    var tok = 'add-' + e.id, g = e.goalId ? goalOf(e.goalId) : null;
    mutate(function (s) { s.entries.push(e); }, tok);
    $('sheet-entry').close();
    toast((e.type === 'in' ? '+' : '−') + inr(e.amountPaise) + ' · ' + (g ? g.name : C.isLoan(e) ? loanLine(e) : cat(e.category).label), 'Undo', function () { if (undo(tok)) toast('Removed'); });
  }
  function delEntry(id) {
    var e = state.entries.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var tok = 'del-' + id;
    mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== id; }); }, tok);
    toast('Deleted ' + inr(e.amountPaise) + ' · ' + (C.isLoan(e) ? loanLine(e) : cat(e.category).label), 'Undo', function () { if (undo(tok)) toast('Restored'); });
  }

  // ---------- goal sheet ----------
  var GF = [['name', 'g-name'], ['target', 'g-target'], ['deadline', 'g-deadline']];
  function openGoal(id) {
    editingGoalId = id || null; var g = id ? goalOf(id) : null;
    $('goal-form').reset(); GF.forEach(function (f) { setErr('err-g-' + f[0], '', f[1]); });
    $('g-name').value = g ? g.name : ''; $('g-target').value = g ? String(g.targetPaise / 100) : ''; $('g-deadline').value = g ? g.deadline : ''; $('g-deadline').min = C.addDays(today(), 1);
    $('g-title').textContent = g ? 'Edit goal' : 'New goal'; $('g-submit').textContent = g ? 'Save changes' : 'Create goal'; $('g-delete').hidden = !g;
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
    toast(id ? 'Goal updated' : 'Goal created');
    nav(cfg.goalsTab);
  }
  function delGoal(id) {
    var g = goalOf(id); if (!g) return;
    var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
    if (n && !window.confirm('Delete "' + g.name + '" and its ' + n + ' savings ' + plural(n, 'entry', 'entries') + '? That money counts as yours to spend again.')) return;
    var tok = 'delg-' + id;
    mutate(function (s) { s.goals = s.goals.filter(function (x) { return x.id !== id; }); s.entries = s.entries.filter(function (e) { return e.goalId !== id; }); }, tok);
    $('sheet-goal').close();
    toast('Deleted ' + g.name, 'Undo', function () { if (undo(tok)) toast('Restored'); });
  }

  // ---------- toast ----------
  var tt = null;
  function toast(msg, action, fn) {
    var el = $('toast'), a = $('toast-action'), dialogs = document.querySelectorAll('dialog[open]'), host = dialogs.length ? dialogs[dialogs.length - 1] : document.body;
    if (el.parentNode !== host) host.appendChild(el);
    $('toast-msg').textContent = msg;
    a.hidden = !action; a.textContent = action || ''; a.onclick = action ? function () { el.hidden = true; fn(); } : null;
    el.hidden = false; clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, action ? 7000 : 2600);
  }

  // ---------- navigation ----------
  function nav(tab) { if (location.hash !== '#' + tab) location.hash = tab; else show(tab, true); }
  function show(tab, focus) {
    if (!cfg.tabs[tab]) tab = cfg.home;
    Object.keys(cfg.tabs).forEach(function (k) { $('s-' + k).hidden = k !== tab; });
    document.querySelectorAll('[data-tab]').forEach(function (a) { if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.setAttribute('data-tab', tab);
    document.title = cfg.tabs[tab] + ' · MoneyWise' + (cfg.name ? ' ' + cfg.name : '');
    if (cfg.onShow) cfg.onShow(tab);
    if (current !== tab) window.scrollTo(0, 0);
    if (focus && current !== null) { var h = $('h-' + tab); if (h) h.focus({ preventScroll: true }); }
    current = tab;
  }

  function render() {
    renderHistory(); renderSettings(); cfg.render(K);
    $('note-sample').hidden = !hasSample();
    fillGoalSel($('f-goal').value);
  }
  function clearSample() {
    mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); }, 'clr');
    toast('Sample removed', 'Undo', function () { if (undo('clr')) toast('Sample restored'); });
  }

  function boot() {
    var r = ST.load();
    if (!r.storageOk) $('note-storage').hidden = false;
    if (r.state) state = r.state; else { state = MW.sample.build(today()); ST.save(state); }
    fillCatFilter(); setType('out', '');

    $('btn-add').addEventListener('click', function () { openEntry(null); });
    $('btn-theme').addEventListener('click', function () { TH.toggle(); renderSettings(); if (cfg.onTheme) cfg.onTheme(); });
    document.querySelectorAll('#set-theme button').forEach(function (b) { b.addEventListener('click', function () { TH.set(b.getAttribute('data-v')); renderSettings(); if (cfg.onTheme) cfg.onTheme(); }); });
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { renderSettings(); if (cfg.onTheme) cfg.onTheme(); });
    ['f-out', 'f-in', 'f-save', 'f-friend'].forEach(function (id) { $(id).addEventListener('change', function () { setType($(id).value, ''); setErr('err-category', ''); setErr('err-goalId', '', 'f-goal'); setErr('err-person', '', 'f-person'); }); });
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
      mutate(function (s) { s.budget = { monthlyPaise: v.paise }; }); toast('Budget: ' + inr(v.paise) + ' a month');
    });
    $('b-clear').addEventListener('click', function () { mutate(function (s) { s.budget = null; }, 'bud'); toast('Budget removed', 'Undo', function () { undo('bud'); }); });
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
    $('t-sample').addEventListener('click', function () {
      if (hasSample()) { clearSample(); return; }
      var smp = MW.sample.build(today());
      mutate(function (s) { s.entries = s.entries.concat(smp.entries); s.goals = s.goals.concat(smp.goals); s.sampleAnchor = smp.sampleAnchor; if (!s.budget) s.budget = smp.budget; }, 'smp');
      toast('Sample added', 'Undo', function () { undo('smp'); });
    });
    $('t-export').addEventListener('click', function () { var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast('Backup downloaded'); });
    $('t-import').addEventListener('click', function () { $('file-import').click(); });
    $('file-import').addEventListener('change', function () { var f = this.files && this.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { var r2 = ST.importJSON(String(rd.result)); if (!r2.ok) { toast(r2.error); return; } if (state.entries.length && !window.confirm('Replace the ' + state.entries.length + ' entries here with the ' + r2.state.entries.length + ' in this backup?')) return; MW.core.reanchorSample(r2.state, today()); mutate(function (s) { s.entries = r2.state.entries; s.goals = r2.state.goals; s.budget = r2.state.budget; s.sampleAnchor = r2.state.sampleAnchor; }, 'imp'); toast('Imported ' + r2.state.entries.length + (r2.dropped ? ', skipped ' + r2.dropped : ''), 'Undo', function () { undo('imp'); }); }; rd.readAsText(f); this.value = ''; });
    $('t-reset').addEventListener('click', function () {
      if (!window.confirm('Delete all entries, goals and the budget from this browser? This cannot be undone.')) return;
      state = { entries: [], goals: [], budget: null }; ST.save(state); undoSnap = null;
      try { localStorage.removeItem('moneywise:prefs'); localStorage.removeItem('moneywise:check-skips'); } catch (e) { /* an older view's setting, and Check's skipped purchases */ }
      render(); toast('All data deleted'); nav(cfg.home);
    });
    $('btn-clear-sample').addEventListener('click', clearSample);
    ST.onExternalChange(function (st) { state = st; render(); });
    window.addEventListener('scroll', function () { document.body.classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });

    if (cfg.boot) cfg.boot(K);
    show(location.hash.slice(1), false);
    render();
    // the app can stay open past midnight: when the date changes, every date-based figure is worked out again
    var day = today();
    function newDay() { var t = today(); if (t === day) return; day = t; if (C.reanchorSample(state, t)) ST.save(state); render(); }
    setInterval(newDay, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) newDay(); });
  }

  var K = {
    C: C, $: $, E: E, S: S, svgPath: svgPath, clear: clear, inr: inr, inrShort: inrShort, today: today, cat: cat, plural: plural, dash: dash,
    shortDay: shortDay, dayMonth: dayMonth, dayLabel: dayLabel, loanLine: loanLine, btn: btn, chev: chev, catIcon: catIcon, range: range,
    GLYPH: GLYPH, LV: LV, WD: WD, MON: MON, MONTH: MONTH, DAY: DAY,
    state: function () { return state; }, goalOf: goalOf, hasSample: hasSample, paceLine: paceLine, alertGo: alertGo, alertGoal: alertGoal,
    mutate: mutate, undo: undo, toast: toast, nav: nav, showHistory: showHistory, openEntry: openEntry, openGoal: openGoal,
    current: function () { return current; }, filters: function () { return filt; }, clearFilters: clearFilters, renderHistory: renderHistory
  };
  MW.kit = { start: function (c) { cfg = c; cfg.goalsTab = cfg.goalsTab || 'goals'; cfg.statsTab = cfg.statsTab || 'stats'; cfg.feedTab = cfg.feedTab || 'feed'; boot(); return K; } };
})();
