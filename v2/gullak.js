/* MoneyWise v2 "Gullak": track pocket money by chatting with a clay piggy bank.
   The conversation is built from your saved entries (so it survives a refresh), plus the questions
   you ask in this visit. Data layer (core, storage, sample) is shared with the other views. */
(function () {
  'use strict';
  var MW = window.MW, C = MW.core, ST = MW.storage, P = MW.parse;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function E(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function S(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function inr(p) { return C.formatINR(p); }
  function today() { return C.todayISO(); }
  function btn(label, cls, fn, aria) { var b = E('button', cls || 'btn', label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', fn); return b; }
  function cat(id) { return C.CAT[id] || { label: id, type: 'out' }; }
  function catColor(id) { return 'var(--k-' + id + ')'; }
  function dlabel(iso) { var t = today(); if (iso === t) return 'today'; if (iso === C.addDays(t, -1)) return 'yesterday'; return 'on ' + WK[C.parseISO(iso).getDay()] + ' ' + C.formatDate(iso, t); }
  function dayHead(iso) { var t = today(); if (iso === t) return 'Today'; if (iso === C.addDays(t, -1)) return 'Yesterday'; return WK[C.parseISO(iso).getDay()] + ' ' + C.formatDate(iso, t); }
  function plural(n, a, b) { return n === 1 ? a : b; }

  // ---------- state ----------
  var state, bootTs = Date.now(), session = [], undoSnap = null, flashId = null, daysShown = 14, donutPeriod = 'all';
  var lf = { q: '', type: 'all', category: 'all', from: '', to: '' }, ledgerLimit = 40;
  var editingId = null, editingGoalId = null, entryType = 'out', undoOwner = null;

  function snapshot() { return JSON.parse(JSON.stringify({ entries: state.entries, goals: state.goals, budget: state.budget })); }
  function mutate(fn, owner) {
    var before = snapshot(); undoOwner = owner || null;
    fn(state);
    if (!ST.save(state)) $('note-storage').hidden = false;
    undoSnap = before;
    render();
  }
  function undo() {
    if (!undoSnap) return false;
    state = undoSnap; undoSnap = null; ST.save(state); render(); return true;
  }

  // ---------- art ----------
  var GLYPH = {
    food: 'M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2 2 0 0 1 0 4H16M8.5 3.5v2.5M12 3.5v2.5',
    travel: 'M6 4h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 11h16M8 17v2.5M16 17v2.5M8 14h.01M16 14h.01',
    books: 'M5 5a2 2 0 0 1 2-2h11v15H7a2 2 0 0 0-2 2zM5 20a2 2 0 0 1 2-2h11v3H7a2 2 0 0 1-2-1',
    fun: 'M12 3.5l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z',
    shopping: 'M5.5 8h13l-1 12.5h-11zM9 8V6.5a3 3 0 0 1 6 0V8',
    recharge: 'M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM12.5 7l-2 4h3l-2 4',
    other_out: 'M6 12h.01M12 12h.01M18 12h.01',
    savings: 'M12 2.5v6M9.5 6l2.5 2.5L14.5 6M4.5 14a7.5 6 0 0 1 15 0c0 3.5-3.4 6-7.5 6s-7.5-2.5-7.5-6z',
    pocket: 'M4 7.5h14a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7.5 15 4v3.5M16 13.8h1.5',
    gift: 'M4 9.5h16v4H4zM5.5 13.5h13V20h-13zM12 9.5V20M12 9.5C10 5.5 6.5 6 7 8.2 7.4 10 12 9.5 12 9.5s4.6.5 5-1.3c.5-2.2-3-2.7-5 1.3',
    earned: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
    other_in: 'M12 5v14M5 12h14'
  };
  function glyph(id) {
    var w = E('span', 'gl'); w.style.setProperty('--k', catColor(id)); w.setAttribute('aria-hidden', 'true');
    var s = S('svg', { viewBox: '0 0 24 24' }); s.appendChild(S('path', { d: GLYPH[id] || GLYPH.other_out, fill: 'none', stroke: 'currentColor', 'stroke-width': id === 'other_out' ? 3.2 : 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); w.appendChild(s); return w;
  }
  // Gullak: a clay piggy bank whose face follows your money
  var MOUTH = { happy: 'M19.5 31q4.5 4.2 9 0', hmm: 'M20 32.2h8', worried: 'M19.5 33.5q4.5-3.6 9 0', party: 'M19 30.5q5 6.5 10 0z' };
  function gullakSVG(mood) {
    var eyes = mood === 'party' ? '<path d="M16.6 25.4q2.4-3 4.8 0M26.6 25.4q2.4-3 4.8 0" stroke="#2b0f06" stroke-width="2.1" fill="none" stroke-linecap="round"/>' :
      '<circle cx="19" cy="25" r="2.4" fill="#2b0f06"/><circle cx="29" cy="25" r="2.4" fill="#2b0f06"/><circle cx="19.8" cy="24.2" r=".8" fill="#fff"/><circle cx="29.8" cy="24.2" r=".8" fill="#fff"/>';
    var brows = mood === 'worried' ? '<path d="M16 20.5l5 1.6M32 20.5l-5 1.6" stroke="#2b0f06" stroke-width="1.8" stroke-linecap="round"/>' : '';
    var mouth = mood === 'party' ? '<path d="' + MOUTH.party + '" fill="#2b0f06"/>' : '<path d="' + MOUTH[mood] + '" stroke="#2b0f06" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    var extra = mood === 'party' ? '<path d="M40 6l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z" fill="#f2b33d"/>' : '';
    return '<svg viewBox="0 0 48 48"><ellipse cx="24" cy="43" rx="13" ry="2.2" fill="currentColor" opacity=".13"/>' +
      '<rect x="17" y="5" width="14" height="6.5" rx="3.2" fill="#a8401f"/><path d="M7 27c0-10 7.5-16.5 17-16.5S41 17 41 27c0 8.5-7 14.5-17 14.5S7 35.5 7 27z" fill="#d4572f"/>' +
      '<path d="M11.5 22c1.5-4.5 5-7.5 9-8.5" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<rect x="18.5" y="13.8" width="11" height="2.6" rx="1.3" fill="#5a1d0c"/>' +
      '<circle cx="14.5" cy="30" r="2.6" fill="#f08a6a" opacity=".7"/><circle cx="33.5" cy="30" r="2.6" fill="#f08a6a" opacity=".7"/>' +
      brows + eyes + mouth + extra + '</svg>';
  }
  function moodOf() {
    var t = today(), tot = C.totals(state.entries), sts = C.goalStatuses(state, t);
    var over = state.budget && C.monthSpend(state.entries, t) > state.budget.monthlyPaise;
    if (tot.balancePaise < 0 || over || sts.some(function (s) { return s.state === 'overdue'; })) return 'worried';
    if (sts.some(function (s) { return s.state === 'reached'; })) return 'party';
    if (C.buildAlerts(state, t).some(function (a) { return a.level === 'warn'; })) return 'hmm';
    return 'happy';
  }

  // ---------- charts ----------
  function periodRange(p) {
    var t = today();
    if (p === 'week') return C.lastNDays(7, t);
    if (p === 'prevweek') return { from: C.addDays(t, -13), to: C.addDays(t, -7) };
    if (p === 'month') return { from: C.monthRange(t, 0).from, to: t };
    if (p === 'prevmonth') return C.monthRange(t, -1);
    if (p === 'today') return { from: t, to: t };
    if (p === 'yesterday') { var y = C.addDays(t, -1); return { from: y, to: y }; }
    return null;
  }
  var PNAME = { all: 'all time', week: 'this week', prevweek: 'the week before', month: 'this month', prevmonth: 'last month', today: 'today', yesterday: 'yesterday' };
  function inPeriod(p) { var r = periodRange(p); return r ? state.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : state.entries; }

  function donut(p, onPick) {
    var sp = C.spendByCategory(inPeriod(p)), wrap = E('div', 'donut-wrap');
    if (!sp.list.length) { wrap.appendChild(E('p', 'empty', 'No spending ' + PNAME[p] + '. Log something like “40 samosa”.')); return wrap; }
    var fig = E('div', 'donut'), s = S('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': 'Spending by category, ' + PNAME[p] + ': ' + sp.list.map(function (x) { return x.label + ' ' + x.pct + '%'; }).join(', ') });
    s.appendChild(S('circle', { cx: 60, cy: 60, r: 46, fill: 'none', stroke: 'var(--line)', 'stroke-width': 18 }));
    var acc = 0;
    sp.list.forEach(function (x) {
      var len = Math.max(x.exact - (sp.list.length > 1 ? 0.8 : 0), 0.4);
      var c = S('circle', { cx: 60, cy: 60, r: 46, fill: 'none', stroke: catColor(x.category), 'stroke-width': 18, pathLength: 100, 'stroke-dasharray': len + ' ' + (100 - len), 'stroke-dashoffset': String(25 - acc) });
      var tt = S('title', {}); tt.textContent = x.label + ': ' + inr(x.paise) + ' (' + x.pct + '%)'; c.appendChild(tt); s.appendChild(c); acc += x.exact;
    });
    fig.appendChild(s);
    var mid = E('div', 'd-mid'); mid.appendChild(E('b', '', inr(sp.totalPaise))); mid.appendChild(E('span', '', 'spent')); fig.appendChild(mid);
    wrap.appendChild(fig);
    var ul = E('ul', 'legend');
    sp.list.forEach(function (x) {
      var li = E('li'), b = btn('', 'lg', function () { onPick(x.category); }, x.label + ': ' + inr(x.paise) + ', ' + x.pct + '%. Show these entries');
      var dot = E('i'); dot.style.background = catColor(x.category); b.appendChild(dot);
      b.appendChild(E('span', 'lg-n', x.label)); b.appendChild(E('span', 'lg-p', x.pct + '%')); b.appendChild(E('span', 'lg-a', inr(x.paise)));
      li.appendChild(b); ul.appendChild(li);
    });
    wrap.appendChild(ul);
    return wrap;
  }
  function weekBars() {
    var t = today(), r = C.lastNDays(7, t), days = C.dailySpend(state.entries, r.from, r.to);
    var max = Math.max.apply(null, days.map(function (d) { return d.paise; }).concat([1])), W = 300, H = 128, gap = 10, bw = (W - gap * 8) / 7;
    var total = days.reduce(function (s, d) { return s + d.paise; }, 0);
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'bars', 'aria-label': 'Spending each day this week: ' + days.map(function (d) { return WK[C.parseISO(d.date).getDay()] + ' ' + inr(d.paise); }).join(', ') });
    days.forEach(function (d, i) {
      var x = gap + i * (bw + gap), h = d.paise ? Math.max(4, (H - 40) * d.paise / max) : 3, y = H - 20 - h, isT = d.date === t;
      var rc = S('rect', { x: x, y: y, width: bw, height: h, rx: Math.min(8, bw / 2), fill: d.paise ? (isT ? 'var(--clay)' : 'var(--ink)') : 'var(--line)', opacity: d.paise && !isT ? 0.85 : 1 });
      var tt = S('title', {}); tt.textContent = dayHead(d.date) + ': ' + inr(d.paise); rc.appendChild(tt); s.appendChild(rc);
      if (d.paise) { var v = S('text', { x: x + bw / 2, y: y - 5, 'text-anchor': 'middle', class: 'bv' }); v.textContent = inr(d.paise).replace('₹', '₹'); s.appendChild(v); }
      var l = S('text', { x: x + bw / 2, y: H - 4, 'text-anchor': 'middle', class: 'bl' + (isT ? ' now' : '') }); l.textContent = isT ? 'Today' : WK[C.parseISO(d.date).getDay()].charAt(0); s.appendChild(l);
    });
    return { svg: s, total: total };
  }
  function progress(pct, label, cls) {
    var p = E('div', 'prog' + (cls ? ' ' + cls : '')); p.setAttribute('role', 'progressbar'); p.setAttribute('aria-valuemin', '0'); p.setAttribute('aria-valuemax', '100'); p.setAttribute('aria-valuenow', String(Math.round(pct))); p.setAttribute('aria-label', label);
    var i = E('i'); i.style.width = Math.min(pct, 100) + '%'; p.appendChild(i); return p;
  }
  function goalLine(st) {
    var g = st.goal;
    if (st.state === 'reached') return 'Reached. ' + inr(st.savedPaise) + ' saved.';
    if (st.state === 'active') return 'Save ' + inr(st.perDayRupees * 100) + ' a day · ' + st.daysLeft + ' ' + plural(st.daysLeft, 'day', 'days') + ' left';
    if (st.state === 'due') return 'Due today · ' + inr(st.neededPaise) + ' to go';
    return 'Date passed ' + (-st.daysLeft) + ' ' + plural(-st.daysLeft, 'day', 'days') + ' ago · ' + inr(st.neededPaise) + ' to go';
  }

  // ---------- wallet (desktop sidebar, and the morning brief in the chat) ----------
  var ICO = {
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 10.6v6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.4" r="1.25" fill="currentColor"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4 21.4 19.6H2.6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.6v4.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.9" r="1.2" fill="currentColor"/></svg>',
    good: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m7.9 12.3 2.8 2.8 5.5-5.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function medalSVG(on) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 2.5 11 8.6M15.5 2.5 13 8.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
      (on ? '<circle cx="12" cy="14.6" r="6.6" fill="currentColor"/><path class="st" d="m12 10.9 1.1 2.3 2.5.35-1.8 1.75.45 2.5L12 16.6l-2.25 1.2.45-2.5-1.8-1.75 2.5-.35Z"/>'
          : '<circle cx="12" cy="14.6" r="6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.6 2.2"/>') + '</svg>';
  }
  function walletInto(el) {
    clear(el);
    var t = today(), tot = C.totals(state.entries);
    var hero = E('section', 'w-sec hero'), neg = tot.balancePaise < 0;
    var big = E('p', 'big' + (neg ? ' neg' : '')); big.appendChild(E('span', 'big-n', inr(Math.abs(tot.balancePaise)))); big.appendChild(E('span', 'big-u', neg ? 'overspent' : 'left to spend')); hero.appendChild(big);
    hero.appendChild(E('p', 'of', tot.inPaise ? 'Out of ' + inr(tot.inPaise) + ' received so far.' : 'Nothing received yet.'));
    if (tot.inPaise > 0) {
      var fb = E('div', 'flow'); fb.setAttribute('role', 'img'); fb.setAttribute('aria-label', 'Of every rupee received: ' + Math.round(tot.spentPaise * 100 / tot.inPaise) + '% spent, ' + Math.round(tot.savedPaise * 100 / tot.inPaise) + '% saved, the rest left');
      [[tot.spentPaise, 'out'], [tot.savedPaise, 'sv'], [Math.max(tot.balancePaise, 0), 'left']].forEach(function (x) { if (x[0] > 0) { var i = E('i', x[1]); i.style.flexGrow = String(x[0]); fb.appendChild(i); } });
      hero.appendChild(fb);
    }
    var key = E('ul', 'flow-k');
    [['Spent', tot.spentPaise, 'out'], ['Saved', tot.savedPaise, 'sv'], ['Left', Math.max(tot.balancePaise, 0), 'left']].forEach(function (r) { var li = E('li', r[2]); li.appendChild(E('i')); li.appendChild(document.createTextNode(r[0] + ' ')); li.appendChild(E('b', '', inr(r[1]))); key.appendChild(li); });
    hero.appendChild(key);
    el.appendChild(hero);

    var dsec = E('section', 'w-sec'); var dh = E('div', 'w-h'); dh.appendChild(E('h3', '', 'Where it went'));
    var seg = E('div', 'seg mini'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Period');
    [['all', 'All'], ['month', 'Month'], ['week', 'Week']].forEach(function (p) { var b = btn(p[1], '', function () { donutPeriod = p[0]; render(); }); b.setAttribute('aria-pressed', String(donutPeriod === p[0])); seg.appendChild(b); });
    dh.appendChild(seg); dsec.appendChild(dh);
    dsec.appendChild(donut(donutPeriod, function (c) { openLedger({ category: c }); }));
    el.appendChild(dsec);

    var gsec = E('section', 'w-sec'); var gh = E('div', 'w-h'); gh.appendChild(E('h3', '', 'Goals')); gh.appendChild(btn('New', 'link', function () { openGoal(null); }, 'New savings goal')); gsec.appendChild(gh);
    var sts = C.goalStatuses(state, t);
    if (!sts.length) gsec.appendChild(E('p', 'empty', 'No goal yet. Type “goal headphones 2000 by 31 jan”.'));
    sts.forEach(function (st) {
      var row = E('div', 'g-row'); var top = E('div', 'g-top'); top.appendChild(E('b', '', st.goal.name)); top.appendChild(E('span', '', st.pct + '%')); row.appendChild(top);
      row.appendChild(progress(st.pctExact, st.goal.name + ': ' + st.pct + '% saved', st.state === 'reached' ? 'done' : st.state === 'active' ? '' : 'late'));
      row.appendChild(E('p', 'g-sub', inr(st.savedPaise) + ' of ' + inr(st.goal.targetPaise) + ' · ' + goalLine(st)));
      gsec.appendChild(row);
    });
    el.appendChild(gsec);

    var wsec = E('section', 'w-sec'), wb = weekBars(), wh = E('div', 'w-h'); wh.appendChild(E('h3', '', 'This week')); wh.appendChild(E('span', 'w-tot', inr(wb.total))); wsec.appendChild(wh);
    wsec.appendChild(wb.svg);
    el.appendChild(wsec);
  }

  // ---------- conversation ----------
  function say(text) { var s = $('say'); s.textContent = ''; setTimeout(function () { s.textContent = text; }, 40); }
  function post(who, type, data) { var m = { id: C.newId(), ts: Date.now() + session.length * 0.001, who: who, type: type, data: data || {} }; session.push(m); return m; }
  function ask(text) { post('me', 'text', { text: text }); }

  function bubbleThem(content, cls) {
    var li = E('li', 'm them' + (cls ? ' ' + cls : '')), av = E('span', 'ava-s'); av.setAttribute('aria-hidden', 'true'); av.innerHTML = gullakSVG(currentMood);
    var b = E('div', 'b'); if (typeof content === 'string') b.appendChild(E('p', '', content)); else (Array.isArray(content) ? content : [content]).forEach(function (n) { if (n) b.appendChild(n); });
    li.appendChild(av); li.appendChild(b); return li;
  }
  function P_(text, cls) { return E('p', cls || '', text); }
  function row() { var r = E('div', 'b-acts'); for (var i = 0; i < arguments.length; i++) if (arguments[i]) r.appendChild(arguments[i]); return r; }

  function entryBubble(e) {
    var li = E('li', 'm me'), c = cat(e.category), kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
    li.setAttribute('data-id', e.id); if (e.id === flashId) li.classList.add('flash');
    var goal = e.goalId ? state.goals.filter(function (g) { return g.id === e.goalId; })[0] : null;
    var b = E('button', 'pay ' + kind); b.type = 'button'; b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-label', (e.type === 'in' ? 'Money in ' : kind === 'sv' ? 'Saved ' : 'Money out ') + inr(e.amountPaise) + ', ' + c.label + (goal ? ' for ' + goal.name : '') + (e.note ? ', ' + e.note : '') + ', ' + dayHead(e.date) + '. Show edit and delete');
    b.appendChild(E('span', 'pay-a', (e.type === 'in' ? '+' : kind === 'sv' ? '' : '−') + inr(e.amountPaise)));
    var tag = E('span', 'pay-c'); var dot = E('i'); dot.style.background = catColor(e.category); tag.appendChild(dot); tag.appendChild(document.createTextNode(kind === 'sv' ? 'Into gullak' + (goal ? ' for ' + goal.name : '') : c.label)); b.appendChild(tag);
    if (e.note) b.appendChild(E('span', 'pay-n', e.note));
    var acts = E('div', 'pay-acts'); acts.hidden = true;
    acts.appendChild(btn('Edit', 'btn sm', function () { openEntry(e.id); }, 'Edit ' + c.label + ' ' + inr(e.amountPaise) + ' ' + dayHead(e.date)));
    acts.appendChild(btn('Delete', 'btn sm danger', function () { delEntry(e.id); }, 'Delete ' + c.label + ' ' + inr(e.amountPaise) + ' ' + dayHead(e.date)));
    b.addEventListener('click', function () { var open = acts.hidden; acts.hidden = !open; b.setAttribute('aria-expanded', String(open)); });
    li.appendChild(b); li.appendChild(acts); return li;
  }

  function weekRecap(mon) {
    var sun = C.addDays(mon, 6), list = state.entries.filter(function (e) { return C.inRange(e.date, mon, sun); });
    var sp = C.spendByCategory(list), days = C.dailySpend(state.entries, mon, sun), free = days.filter(function (d) { return !d.paise; }).length;
    var t = 'Week of ' + C.formatDate(mon, today()) + ' – ' + C.formatDate(sun, today()) + ': ' + inr(sp.totalPaise) + ' spent';
    if (sp.list.length) t += ', mostly ' + sp.list[0].label + ' (' + sp.list[0].pct + '%)';
    t += '. ' + free + ' no-spend ' + plural(free, 'day', 'days') + '.';
    return bubbleThem(P_(t, 'recap'), 'quiet');
  }
  function mondayOf(iso) { var d = C.parseISO(iso).getDay(); return C.addDays(iso, -((d + 6) % 7)); }

  var currentMood = 'happy';
  function nearBottom() { return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160; }

  // only bubbles that were not on screen before get the entrance animation
  var seenKeys = null;
  function renderThread(scrollMode) {
    var th = $('thread'), keep = window.scrollY, nowKeys = {}; clear(th);
    function put(node, key) {
      if (!node) return; th.appendChild(node);
      if (!key) return; nowKeys[key] = 1;
      if (seenKeys && scrollMode !== 'keep' && !seenKeys[key] && node.classList.contains('m')) node.classList.add('new');
    }
    var t = today(), from = C.addDays(t, -(daysShown - 1));
    var all = state.entries.slice().sort(function (a, b) { return a.date !== b.date ? (a.date < b.date ? -1 : 1) : (a.createdAt || 0) - (b.createdAt || 0); });
    var earlier = all.length && all[0].date < from;
    if (earlier) {
      var li0 = E('li', 'more'); li0.appendChild(btn('Show earlier days', 'btn ghost', function () { daysShown += 30; renderThread('keep'); })); th.appendChild(li0);
    } else {
      put(bubbleThem([P_('Hi, I’m Gullak, your pocket-money buddy. Tell me what you spend or get in plain words and I’ll keep the books. Ask me anything about your money.'), P_('Everything stays on this device. I work things out myself: no AI service, no account.', 'fine'), row(btn('Show me how', 'btn sm', function () { ask('help'); answerIntent({ intent: 'help' }); render('bottom'); }))]), 'intro');
    }
    var shown = all.filter(function (e) { return e.date >= from && e.date < t; }), lastDay = null, lastMon = null;
    shown.forEach(function (e) {
      if (e.date !== lastDay) {
        var mon = mondayOf(e.date);
        if (lastMon && mon !== lastMon) put(weekRecap(lastMon), 'r:' + lastMon);
        lastMon = mon; lastDay = e.date;
        var sep = E('li', 'day'); sep.appendChild(E('span', '', dayHead(e.date))); th.appendChild(sep);
      }
      put(entryBubble(e), 'e:' + e.id);
    });
    if (lastMon && lastMon !== mondayOf(t)) put(weekRecap(lastMon), 'r:' + lastMon);

    // today: entries, the morning brief, alerts and this visit's messages, in time order
    var sepT = E('li', 'day today'); sepT.id = 'today-sep'; sepT.appendChild(E('span', '', 'Today · ' + WK[C.parseISO(t).getDay()] + ' ' + C.formatDate(t, t))); th.appendChild(sepT);
    var items = all.filter(function (e) { return e.date === t; }).map(function (e) { return { ts: e.createdAt || 0, key: 'e:' + e.id, node: function () { return entryBubble(e); } }; });
    if (!DESK.matches) items.push({ ts: bootTs, key: 'brief', node: function () { var w = E('div', 'brief-body'); walletInto(w); var hi = E('p', 'hello'); hi.textContent = greeting(); return bubbleThem([hi, w], 'brief'); } });
    C.buildAlerts(state, t).forEach(function (a, i) {
      items.push({ ts: bootTs + 0.01 + i * 0.001, key: 'a:' + a.id, node: function () { var p = E('p', 'alert ' + a.level); var ic = E('span', 'a-ico'); ic.innerHTML = ICO[a.level] || ICO.info; p.appendChild(ic); var tx = E('span'); tx.appendChild(document.createTextNode(a.text)); if (a.detail) tx.appendChild(E('small', '', a.detail)); p.appendChild(tx); return bubbleThem(p, 'al'); } });
    });
    session.forEach(function (m) { items.push({ ts: m.ts, key: 'm:' + m.id, node: function () { return renderMsg(m); } }); });
    items.sort(function (a, b) { return a.ts - b.ts; }).forEach(function (it) { put(it.node(), it.key); });
    if (!seenKeys) seenKeys = {};
    for (var k in nowKeys) seenKeys[k] = 1;

    if (scrollMode === 'today') { sepT.scrollIntoView({ block: 'start' }); }
    else if (scrollMode === 'bottom') { window.scrollTo(0, document.documentElement.scrollHeight); }
    else if (scrollMode === 'flash' && flashId) { var f = th.querySelector('[data-id="' + flashId + '"]'); if (f) f.scrollIntoView({ block: 'center' }); }
    else window.scrollTo(0, keep);
  }
  function greeting() {
    var h = new Date().getHours(), tot = C.totals(state.entries);
    var hi = h < 12 ? 'Good morning!' : h < 17 ? 'Good afternoon!' : 'Good evening!';
    if (!state.entries.length) return hi + ' Your gullak is empty. Tell me what you got or spent and I’ll start counting.';
    return hi + (tot.balancePaise < 0 ? ' You’ve spent more than you received. Here’s the damage.' : ' Here’s where your money stands today.');
  }

  // one message from this visit
  function renderMsg(m) {
    var d = m.data;
    if (m.who === 'me') { var li = E('li', 'm me'); li.appendChild(E('p', 'said', d.text)); return li; }
    if (m.type === 'text') return bubbleThem(d.text);
    if (m.type === 'err') { var p = E('p', 'oops'); p.textContent = d.text; return bubbleThem([p, d.hint ? P_(d.hint, 'fine') : null], 'err'); }
    if (m.type === 'confirm') {
      var e = state.entries.filter(function (x) { return x.id === d.entryId; })[0];
      var nodes = [P_(d.text, 'strong')];
      (d.lines || []).forEach(function (l) { nodes.push(P_(l)); });
      if (d.undone) nodes.push(P_('Undone.', 'fine'));
      else nodes.push(row(m.id === lastConfirmId && undoSnap && undoOwner === m.id ? btn('Undo', 'btn sm', function () { if (undo()) { d.undone = true; post('them', 'text', { text: 'Done, I took it back out.' }); say('Undone'); render('bottom'); } }) : null, e ? btn('Edit', 'btn sm ghost', function () { openEntry(e.id); }) : null));
      return bubbleThem(nodes);
    }
    if (m.type === 'pick') return pickMsg(m);
    if (m.type === 'answer') return answerNode(d);
    return null;
  }
  var lastConfirmId = null;

  // ask which category / goal when a sentence didn't say
  function pickMsg(m) {
    var d = m.data, draft = d.draft, nodes = [];
    if (d.done) { nodes.push(P_(d.question)); nodes.push(P_('Picked: ' + d.done, 'fine')); return bubbleThem(nodes); }
    nodes.push(P_(d.question));
    var wrap = E('div', 'pick');
    if (d.missing === 'category') {
      (draft.type === 'in' ? C.IN_CATS : C.OUT_CATS.filter(function (c) { return c.id !== 'savings'; })).forEach(function (c) {
        var b = btn('', 'chip cat', function () { draft.category = c.id; d.done = c.label; commit(draft, true); }); var dot = E('i'); dot.style.background = catColor(c.id); b.appendChild(dot); b.appendChild(document.createTextNode(c.label)); wrap.appendChild(b);
      });
    } else if (d.missing === 'goal') {
      state.goals.forEach(function (g) { wrap.appendChild(btn(g.name, 'chip', function () { draft.goalId = g.id; d.done = g.name; commit(draft, true); })); });
    } else if (d.missing === 'nogoal') {
      wrap.appendChild(btn('Create a goal', 'chip', function () { d.done = 'Creating a goal'; openGoal(null); render(); }));
    }
    wrap.appendChild(btn('Use the form', 'chip ghost', function () { d.done = 'Used the form'; openEntry(null, draft); render(); }));
    nodes.push(wrap);
    return bubbleThem(nodes);
  }

  // turn a draft into an entry (validated by the same rules as the form)
  function commit(draft, fromPick) {
    var t = today(), v = C.validateEntry(draft, t, state.goals);
    if (!v.ok) {
      var k = ['amount', 'date', 'category', 'goalId', 'note'].filter(function (x) { return v.errors[x]; })[0];
      post('them', 'err', { text: 'I can’t log that yet. ' + v.errors[k], hint: k === 'date' ? 'Try “today”, “yesterday” or a date like “5 dec”.' : k === 'amount' ? 'Write the amount as a number, like 40 or 49.50.' : null });
      if (!fromPick) $('msg').setAttribute('aria-invalid', 'true');
      say('Not logged. ' + v.errors[k]); render('bottom'); return false;
    }
    var now = Date.now(), e = { id: C.newId(), date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: now, updatedAt: now };
    if (v.value.goalId) e.goalId = v.value.goalId;
    var beforeShare = topShare();
    mutate(function (s) { s.entries.push(e); });
    if (e.date < C.addDays(t, -(daysShown - 1))) daysShown = C.daysBetween(e.date, t) + 2;
    var c = cat(e.category), tot = C.totals(state.entries), lines = [];
    var goal = e.goalId ? state.goals.filter(function (g) { return g.id === e.goalId; })[0] : null;
    var head = (e.type === 'in' ? 'Added +' : e.category === 'savings' ? 'Saved ' : 'Logged −') + inr(e.amountPaise) + (e.category === 'savings' ? ' for ' + (goal ? goal.name : 'your goal') : ' · ' + c.label) + ', ' + dlabel(e.date) + '.';
    if (e.category === 'savings' && goal) { var st = C.goalStatus(goal, state.entries, t); lines.push(goal.name + ': ' + inr(st.savedPaise) + ' of ' + inr(goal.targetPaise) + ' (' + st.pct + '%). ' + (st.state === 'active' ? 'Now ' + inr(st.perDayRupees * 100) + ' a day gets you there.' : st.state === 'reached' ? 'Goal reached! 🎉' : '')); }
    lines.push(tot.balancePaise >= 0 ? inr(tot.balancePaise) + ' left to spend.' : 'You’re ' + inr(-tot.balancePaise) + ' over what you received.');
    var after = topShare();
    if (C.isSpend(e) && after && (!beforeShare || after.text !== beforeShare.text)) lines.push(after.text);
    flashId = e.id;
    var m = post('them', 'confirm', { entryId: e.id, text: head, lines: lines }); lastConfirmId = m.id; undoOwner = m.id;
    say(head + ' ' + lines.join(' '));
    $('msg').value = ''; $('msg').removeAttribute('aria-invalid'); updatePreview();
    render('bottom');
    return true;
  }
  function topShare() { var a = C.buildAlerts(state, today()).filter(function (x) { return x.id === 'share'; })[0]; return a || null; }

  // ---------- answers ----------
  function answerIntent(q) { var m = post('them', 'answer', q); return m; }
  function card(title, body) { var c = E('div', 'card'); if (title) c.appendChild(E('h4', '', title)); (Array.isArray(body) ? body : [body]).forEach(function (n) { if (n) c.appendChild(n); }); return c; }
  function answerNode(q) {
    var t = today(), tot = C.totals(state.entries);
    switch (q.intent) {
      case 'hello': return bubbleThem([P_('Hey! ' + (state.entries.length ? 'You have ' + inr(Math.max(tot.balancePaise, 0)) + ' left to spend.' : 'Tell me about your first pocket money.')), P_('Ask me “where did my money go?” or tell me “40 samosa”.', 'fine')]);
      case 'thanks': return bubbleThem('Anytime. Every rupee you log makes me smarter about your money.');
      case 'help': {
        var ex = ['40 samosa', '80 auto yesterday', 'got 500 pocket money', 'saved 200 for headphones', 'how much on food this week?', 'goal cycle 5000 by 31 jan', 'budget 2000', 'find pizza'];
        var w = E('div', 'pick'); ex.forEach(function (x) { w.appendChild(btn(x, 'chip', function () { $('msg').value = x; updatePreview(); $('msg').focus(); })); });
        return bubbleThem([P_('Talk to me like you’d text a friend:'), w, P_('Tap an example to try it. I understand amounts (₹40, 49.50, 1.5k), dates (yesterday, 3 days ago, last friday, 5 dec) and what it was for. If I can’t tell the category, I’ll ask. The + button opens a normal form.', 'fine')]);
      }
      case 'undo': return bubbleThem(q.done ? 'Undone.' : 'Nothing to undo right now.');
      case 'noamount': return bubbleThem([P_('How much was it? Put a number in, like “40 samosa” or “got 500 pocket money”.'), P_('Or ask me something: “where did my money go?”', 'fine')], 'err');
      case 'unknown': {
        var w2 = E('div', 'pick'); ['Where did my money go?', 'How’s this week?', 'My goals', 'Tips to save'].forEach(function (x) { w2.appendChild(btn(x, 'chip', function () { send(x); })); });
        return bubbleThem([P_('I didn’t catch that. I’m good with spending, savings and goals. Try one of these:'), w2]);
      }
      case 'where': {
        var p = q.period || 'all';
        return bubbleThem([P_(C.spendByCategory(inPeriod(p)).list.length ? 'Here’s where your money went, ' + PNAME[p] + '. Tap a category to see those entries.' : 'Nothing spent ' + PNAME[p] + '.'), card(null, donut(p, function (c) { openLedger({ category: c, from: periodRange(p) ? periodRange(p).from : '', to: periodRange(p) ? periodRange(p).to : '' }); }))]);
      }
      case 'catspend': case 'spend': {
        var r = periodRange(q.period), list = inPeriod(q.period).filter(function (e) { return q.intent === 'catspend' ? (q.category === 'savings' ? C.isSaving(e) : e.category === q.category && C.isSpend(e)) : C.isSpend(e); });
        var sum = list.reduce(function (s, e) { return s + e.amountPaise; }, 0), allSpend = C.spendByCategory(inPeriod(q.period)).totalPaise;
        var name = q.intent === 'catspend' ? cat(q.category).label : 'everything';
        var lead = 'You spent ' + inr(sum) + ' on ' + name + ' ' + PNAME[q.period] + ' (' + list.length + ' ' + plural(list.length, 'entry', 'entries') + ').';
        var nodes = [P_(lead, 'strong')];
        if (q.intent === 'catspend' && allSpend && q.category !== 'savings') nodes.push(P_('That’s ' + Math.round(sum * 100 / allSpend) + '% of your spending ' + PNAME[q.period] + '.'));
        var top = C.sortEntries(list).slice(0, 3); if (top.length) { var ul = E('ul', 'mini'); top.forEach(function (e) { var li = E('li'); li.appendChild(E('span', '', (e.note || cat(e.category).label) + ' · ' + C.formatDate(e.date, t))); li.appendChild(E('b', '', inr(e.amountPaise))); ul.appendChild(li); }); nodes.push(ul); }
        if (list.length) nodes.push(row(btn('Show all ' + list.length, 'btn sm ghost', function () { openLedger({ category: q.intent === 'catspend' ? q.category : 'all', type: q.intent === 'spend' ? 'out' : 'all', from: r ? r.from : '', to: r ? r.to : '' }); })));
        return bubbleThem(nodes);
      }
      case 'week': {
        var wb = weekBars(), prev = C.spendBetween(state.entries, C.addDays(t, -13), C.addDays(t, -7));
        var msg = 'This week (last 7 days, today included) you spent ' + inr(wb.total) + (prev ? ', ' + (wb.total === prev ? 'same as' : inr(Math.abs(wb.total - prev)) + (wb.total > prev ? ' more than' : ' less than')) + ' the 7 days before.' : '.');
        var sp = C.spendByCategory(inPeriod('week'));
        return bubbleThem([P_(msg, 'strong'), card(null, wb.svg), sp.list.length ? P_('Biggest: ' + sp.list[0].label + ' at ' + inr(sp.list[0].paise) + '.', 'fine') : null]);
      }
      case 'month': {
        var used = C.monthSpend(state.entries, t), lm = C.monthRange(t, -1), lastM = C.spendBetween(state.entries, lm.from, lm.to);
        var nodes2 = [P_('In ' + C.monthLabel(t) + ' so far you spent ' + inr(used) + '. Last month: ' + inr(lastM) + '.', 'strong')];
        if (state.budget) nodes2.push(budgetCard()); else nodes2.push(P_('Set a monthly budget and I’ll warn you at 80%: type “budget 2000”.', 'fine'));
        return bubbleThem(nodes2);
      }
      case 'budget': return bubbleThem([P_(state.budget ? 'Your monthly budget:' : 'No budget yet. Set one and I’ll warn you when you’ve used 80% of it.'), budgetCard()]);
      case 'goals': return bubbleThem(goalsNodes());
      case 'tips': {
        var ul2 = E('ul', 'tips'); C.coachTips(state, t).forEach(function (x) { ul2.appendChild(E('li', '', x)); });
        return bubbleThem([P_('Here’s what I see in your numbers:', 'strong'), ul2, P_('Worked out on this device from your own entries. No AI service involved.', 'fine')]);
      }
      case 'badges': {
        var bs = C.badges(state, t), grid = E('ul', 'badges'), streak = C.noSpendStreak(state.entries, t);
        bs.forEach(function (b) { var li = E('li', b.earned ? 'got' : ''); var md = E('span', 'medal'); md.innerHTML = medalSVG(b.earned); li.appendChild(md); li.appendChild(E('span', '', b.label)); li.setAttribute('aria-label', b.label + (b.earned ? ', earned' : ', not yet')); grid.appendChild(li); });
        return bubbleThem([P_(bs.filter(function (b) { return b.earned; }).length + ' of ' + bs.length + ' badges. No-spend streak: ' + streak + ' ' + plural(streak, 'day', 'days') + '.', 'strong'), grid]);
      }
      case 'balance': { var w3 = E('div', 'brief-body'); walletInto(w3); return bubbleThem([P_('Here’s everything at a glance:'), w3], 'brief show'); }
      case 'history': return bubbleThem([P_('Opened your full history, newest first. You can search, filter by category and dates, edit or delete there.'), row(btn('Open history', 'btn sm', function () { openLedger({}); }))]);
      case 'search': {
        var res = C.sortEntries(C.filterEntries(state.entries, { q: q.q }));
        var nodes3 = [P_(res.length ? 'Found ' + res.length + ' ' + plural(res.length, 'entry', 'entries') + ' for “' + q.q + '”.' : 'Nothing matches “' + q.q + '”.', 'strong')];
        if (res.length) { var ul3 = E('ul', 'mini'); res.slice(0, 5).forEach(function (e) { var li = E('li'); li.appendChild(E('span', '', (e.note || cat(e.category).label) + ' · ' + C.formatDate(e.date, t))); li.appendChild(E('b', '', (e.type === 'in' ? '+' : '−') + inr(e.amountPaise))); ul3.appendChild(li); }); nodes3.push(ul3); nodes3.push(row(btn('Open in history', 'btn sm ghost', function () { openLedger({ q: q.q }); }))); }
        return bubbleThem(nodes3);
      }
      case 'goalmade': return bubbleThem([P_(q.text, 'strong')].concat(goalsNodes(true)));
      case 'budgetset': return bubbleThem([P_(q.text, 'strong'), budgetCard()]);
    }
    return null;
  }
  function goalsNodes(skipIntro) {
    var t = today(), sts = C.goalStatuses(state, t), nodes = [];
    if (!skipIntro) nodes.push(P_(sts.length ? 'Your goals, nearest deadline first:' : 'No goals yet. A goal turns into a daily saving target.'));
    sts.forEach(function (st) {
      var g = st.goal, c = E('div', 'card goal');
      var h = E('div', 'g-top'); h.appendChild(E('b', '', g.name)); h.appendChild(E('span', '', st.pct + '%')); c.appendChild(h);
      c.appendChild(progress(st.pctExact, g.name + ': ' + st.pct + '% saved', st.state === 'reached' ? 'done' : st.state === 'active' ? '' : 'late'));
      c.appendChild(P_(inr(st.savedPaise) + ' of ' + inr(g.targetPaise) + ' by ' + C.formatDate(g.deadline, t) + '. ' + goalLine(st) + '.', 'fine'));
      c.appendChild(row(
        st.state !== 'reached' ? btn('Add savings', 'btn sm', function () { openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings for ' + g.name) : null,
        btn('Edit', 'btn sm ghost', function () { openGoal(g.id); }, 'Edit goal ' + g.name),
        btn('Delete', 'btn sm ghost danger', function () { delGoal(g.id); }, 'Delete goal ' + g.name)));
      nodes.push(c);
    });
    nodes.push(row(btn('New goal', 'btn sm', function () { openGoal(null); })));
    return nodes;
  }
  function budgetCard() {
    var t = today(), c = E('div', 'card');
    if (state.budget) {
      var used = C.monthSpend(state.entries, t), B = state.budget.monthlyPaise, pct = Math.round(used * 100 / B);
      var r = C.monthRange(t, 0), dim = C.daysBetween(r.from, r.to) + 1, day = C.daysBetween(r.from, t) + 1;
      c.appendChild(E('div', 'g-top')).append(E('b', '', inr(used) + ' of ' + inr(B)), E('span', '', pct + '%'));
      c.appendChild(progress(used * 100 / B, 'Budget used: ' + pct + '%', pct >= 100 ? 'late' : pct >= 80 ? 'warn' : ''));
      var pace = Math.round(B * day / dim / 100) * 100;
      c.appendChild(P_(used > B ? 'Over by ' + inr(used - B) + '.' : used > pace ? 'Ahead of pace: by day ' + day + ' you’d expect about ' + inr(pace) + '.' : 'On pace. ' + inr(B - used) + ' left for the rest of ' + C.monthLabel(t) + '.', 'fine'));
    }
    var f = E('form', 'inline'); f.noValidate = true;
    var id = 'bud-' + C.newId(), lab = E('label', 'sr', 'Monthly budget in rupees'); lab.htmlFor = id;
    var inp = E('input'); inp.id = id; inp.type = 'text'; inp.inputMode = 'decimal'; inp.placeholder = state.budget ? 'New amount' : 'e.g. 2000';
    var err = E('p', 'err'); err.setAttribute('role', 'alert');
    var sb = E('button', 'btn sm', state.budget ? 'Change' : 'Set budget'); sb.type = 'submit';
    f.append(lab, inp, sb); if (state.budget) f.appendChild(btn('Remove', 'btn sm ghost', function () { mutate(function (s) { s.budget = null; }); answerIntent({ intent: 'budgetset', text: 'Budget removed.' }); render('bottom'); }));
    f.addEventListener('submit', function (ev) { ev.preventDefault(); var v = C.validateBudget(inp.value); if (!v.ok) { err.textContent = v.error; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; } mutate(function (s) { s.budget = { monthlyPaise: v.paise }; }); answerIntent({ intent: 'budgetset', text: 'Budget set to ' + inr(v.paise) + ' a month.' }); render('bottom'); });
    c.appendChild(f); c.appendChild(err); return c;
  }

  // ---------- the composer ----------
  var LABEL = { where: 'Spending by category', week: 'This week', month: 'This month', goals: 'Your goals', budget: 'Your budget', tips: 'Tips from your numbers', badges: 'Badges and streak', balance: 'Your wallet', history: 'Open history', search: 'Search', hello: 'Say hi', thanks: 'You’re welcome', help: 'What I understand', undo: 'Undo the last change', catspend: 'How much on a category', spend: 'How much you spent', noamount: 'Needs an amount', unknown: 'Not sure' };
  function updatePreview() {
    var v = $('msg').value, pv = $('preview'), dock = document.querySelector('.dock');
    if (!v.trim()) { pv.hidden = true; dock.classList.remove('typing'); return; }
    dock.classList.add('typing'); pv.hidden = false; clear(pv); pv.className = 'preview';
    var r = P.parse(v, { today: today(), goals: state.goals });
    function part(text, cls) { pv.appendChild(E('span', cls || '', text)); }
    if (r.kind === 'entry') {
      var i = r.input;
      if (r.dateError) { pv.classList.add('bad'); part(r.dateError); return; }
      part(i.type === 'in' ? 'Money in' : i.category === 'savings' ? 'Saving' : 'Money out', 'pv-k');
      var a = C.parseAmount(i.amount, C.MAX_ENTRY_PAISE); part(a.ok ? inr(a.paise) : a.error, a.ok ? 'pv-a' : 'pv-bad');
      if (i.category === 'savings') { var g = state.goals.filter(function (x) { return x.id === i.goalId; })[0]; part(g ? 'for ' + g.name : r.missing === 'nogoal' ? 'needs a goal first' : 'which goal? I’ll ask'); }
      else if (i.category) { var s = E('span', 'pv-c'); var dot = E('i'); dot.style.background = catColor(i.category); s.appendChild(dot); s.appendChild(document.createTextNode(cat(i.category).label)); pv.appendChild(s); }
      else part('category? I’ll ask', 'pv-q');
      part(i.date > today() ? 'future date: not allowed' : dayHead(i.date), i.date > today() ? 'pv-bad' : '');
      if (i.note) part('“' + i.note + '”', 'pv-n');
    } else if (r.kind === 'ask') { part('Question', 'pv-k'); part(LABEL[r.intent] || 'Question'); }
    else if (r.kind === 'goal') { part('New goal', 'pv-k'); part(r.input.name || 'name?'); part(r.input.target ? '₹' + r.input.target : 'amount?'); part(r.dateError || (r.input.deadline ? 'by ' + C.formatDate(r.input.deadline, today()) : 'by when?')); }
    else if (r.kind === 'budget') { part('Budget', 'pv-k'); part('₹' + r.amount + ' a month'); }
    else if (r.kind === 'budget-clear') { part('Budget', 'pv-k'); part('remove it'); }
    else if (r.kind === 'error') { pv.classList.add('bad'); part(r.error); }
  }

  function send(text) {
    text = String(text || '').trim(); if (!text) return;
    var r = P.parse(text, { today: today(), goals: state.goals });
    if (r.kind !== 'entry' || r.dateError || r.missing || r.input.date !== today()) ask(text);
    if (r.kind === 'entry') {
      if (r.dateError) { post('them', 'err', { text: 'I can’t log that: ' + r.dateError, hint: 'Try “yesterday”, “3 days ago” or “5 dec”.' }); say(r.dateError); render('bottom'); return; }
      if (r.missing) {
        var a = C.parseAmount(r.input.amount, C.MAX_ENTRY_PAISE);
        if (!a.ok) { commit(r.input); return; }
        var q = r.missing === 'category' ? 'What was ' + inr(a.paise) + ' for?' : r.missing === 'goal' ? 'Which goal is ' + inr(a.paise) + ' for?' : 'You don’t have a goal yet. Create one first, then I can put money towards it.';
        post('them', 'pick', { draft: r.input, missing: r.missing, question: q }); say(q);
        $('msg').value = ''; updatePreview(); render('bottom'); return;
      }
      commit(r.input); return;
    }
    $('msg').value = ''; updatePreview();
    if (r.kind === 'error') { post('them', 'err', { text: r.error }); say(r.error); }
    else if (r.kind === 'budget') {
      var v = C.validateBudget(r.amount);
      if (!v.ok) post('them', 'err', { text: 'Budget not set. ' + v.error });
      else { mutate(function (s) { s.budget = { monthlyPaise: v.paise }; }); answerIntent({ intent: 'budgetset', text: 'Done. Your monthly budget is ' + inr(v.paise) + '. I’ll warn you at 80%.' }); }
    } else if (r.kind === 'budget-clear') {
      if (state.budget) mutate(function (s) { s.budget = null; });
      post('them', 'text', { text: 'Budget removed.' });
    } else if (r.kind === 'goal') {
      var gv = C.validateGoal(r.input, today());
      if (r.amountError || r.dateError || !gv.ok || !r.input.name) {
        post('them', 'text', { text: 'Let’s finish setting up that goal. I filled in what I understood.' });
        openGoal(null, r.input);
      } else {
        var g = { id: C.newId(), name: gv.value.name, targetPaise: gv.value.targetPaise, deadline: gv.value.deadline, createdAt: Date.now() };
        mutate(function (s) { s.goals.push(g); });
        var st = C.goalStatus(g, state.entries, today());
        answerIntent({ intent: 'goalmade', text: 'New goal: ' + g.name + ', ' + inr(g.targetPaise) + ' by ' + C.formatDate(g.deadline, today()) + '. Save ' + inr(st.perDayRupees * 100) + ' a day and you’ll make it.' });
      }
    } else if (r.kind === 'ask') {
      if (r.intent === 'undo') { var ok = undo(); answerIntent({ intent: 'undo', done: ok }); }
      else if (r.intent === 'history') { answerIntent(r); render('bottom'); openLedger({}); return; }
      else answerIntent(r);
    }
    var last = session[session.length - 1]; say(textOf(last));
    render('bottom');
  }
  function textOf(m) { if (!m) return ''; var d = m.data; return d.text || d.question || (LABEL[d.intent] || ''); }

  // ---------- history sheet ----------
  function fillCatSelect(sel, withAll) {
    clear(sel);
    if (withAll) { var a = E('option', '', 'All categories'); a.value = 'all'; sel.appendChild(a); }
    [['Money in', C.IN_CATS], ['Money out', C.OUT_CATS]].forEach(function (grp) { var og = E('optgroup'); og.label = grp[0]; grp[1].forEach(function (c) { var o = E('option', '', c.label); o.value = c.id; og.appendChild(o); }); sel.appendChild(og); });
  }
  function openLedger(f) {
    lf = { q: f.q || '', type: f.type || 'all', category: f.category || 'all', from: f.from || '', to: f.to || '' }; ledgerLimit = 40;
    syncLedgerInputs(); renderLedger();
    var d = $('ledger'); if (!d.open) d.showModal();
  }
  function syncLedgerInputs() {
    $('l-q').value = lf.q; $('l-cat').value = lf.category; $('l-from').value = lf.from; $('l-to').value = lf.to;
    document.querySelectorAll('#l-type button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === lf.type)); });
  }
  function renderLedger() {
    var t = today(), v = C.validateFilter(lf), f = { q: lf.q, type: lf.type, category: lf.category, from: v.ok ? lf.from : '', to: v.ok ? lf.to : '' };
    $('l-err').textContent = v.errors.range || v.errors.from || v.errors.to || '';
    var wk = C.lastNDays(7, t), mo = { from: C.monthRange(t, 0).from, to: t };
    document.querySelectorAll('.presets .chip[data-p]').forEach(function (b) { var p = b.getAttribute('data-p'); b.setAttribute('aria-pressed', String(p === 'all' ? !lf.from && !lf.to : p === 'week' ? lf.from === wk.from && lf.to === wk.to : lf.from === mo.from && lf.to === mo.to)); });
    var rows = C.sortEntries(C.filterEntries(state.entries, f)), ul = $('l-list'); clear(ul);
    var inP = 0, outP = 0; rows.forEach(function (e) { if (e.type === 'in') inP += e.amountPaise; else outP += e.amountPaise; });
    $('l-sum').textContent = !state.entries.length ? 'No entries yet.' : (rows.length === state.entries.length ? 'All ' : '') + rows.length + ' ' + plural(rows.length, 'entry', 'entries') + (rows.length !== state.entries.length ? ' of ' + state.entries.length : '') + ' · in ' + inr(inP) + ' · out ' + inr(outP);
    if (!rows.length && state.entries.length) { ul.appendChild(E('li', 'empty', 'Nothing matches these filters.')); return; }
    var cur = null;
    rows.slice(0, ledgerLimit).forEach(function (e) {
      if (e.date !== cur) { cur = e.date; ul.appendChild(E('li', 'l-day', dayHead(e.date))); }
      var c = cat(e.category), li = E('li', 'l-row'), goal = e.goalId ? state.goals.filter(function (g) { return g.id === e.goalId; })[0] : null;
      li.appendChild(glyph(e.category));
      var tx = E('div', 'l-t'); tx.appendChild(E('b', '', c.label + (goal ? ' · ' + goal.name : ''))); if (e.note) tx.appendChild(E('span', '', e.note)); li.appendChild(tx);
      li.appendChild(E('span', 'l-a ' + (e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out'), (e.type === 'in' ? '+' : '−') + inr(e.amountPaise)));
      var lab = c.label + ' ' + inr(e.amountPaise) + ' on ' + C.formatDate(e.date, t), acts = E('div', 'l-acts');
      acts.appendChild(btn('Edit', 'link', function () { openEntry(e.id); }, 'Edit ' + lab));
      acts.appendChild(btn('Delete', 'link danger', function () { delEntry(e.id); }, 'Delete ' + lab));
      li.appendChild(acts); ul.appendChild(li);
    });
    if (rows.length > ledgerLimit) { var m = E('li', 'more'); m.appendChild(btn('Show ' + Math.min(40, rows.length - ledgerLimit) + ' more', 'btn ghost', function () { ledgerLimit += 40; renderLedger(); })); ul.appendChild(m); }
  }

  // ---------- entry form ----------
  function setType(t, keepCat) {
    entryType = t;
    document.querySelectorAll('#e-type button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === t)); });
    var box = $('e-cats'); clear(box);
    (t === 'in' ? C.IN_CATS : C.OUT_CATS).forEach(function (c) {
      var id = 'e-cat-' + c.id, inp = E('input'); inp.type = 'radio'; inp.name = 'cat'; inp.id = id; inp.value = c.id; if (keepCat === c.id) inp.checked = true;
      inp.addEventListener('change', function () { toggleGoal(); $('e-err-category').textContent = ''; });
      var lab = E('label'); lab.htmlFor = id; var dot = E('i'); dot.style.background = catColor(c.id); lab.appendChild(dot); lab.appendChild(document.createTextNode(c.label));
      box.appendChild(inp); box.appendChild(lab);
    });
    toggleGoal();
  }
  function curCat() { var c = document.querySelector('#e-cats input:checked'); return c ? c.value : ''; }
  function toggleGoal() { $('e-goal-f').hidden = curCat() !== 'savings'; }
  function fillGoals(sel, val) { clear(sel); var o = E('option', '', state.goals.length ? 'Choose a goal' : 'No goals yet'); o.value = ''; sel.appendChild(o); state.goals.forEach(function (g) { var x = E('option', '', g.name); x.value = g.id; if (g.id === val) x.selected = true; sel.appendChild(x); }); }
  function setErr(id, msg, input) { $(id).textContent = msg || ''; if (input) { if (msg) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); } }
  var EF = [['amount', 'e-amount'], ['category', null], ['goalId', 'e-goal'], ['date', 'e-date'], ['note', 'e-note']];
  function openEntry(id, pre) {
    pre = pre || {}; editingId = id || null;
    var e = id ? state.entries.filter(function (x) { return x.id === id; })[0] : null;
    $('entry-form').reset(); EF.forEach(function (f) { setErr('e-err-' + f[0], '', f[1]); });
    setType(e ? e.type : pre.type || 'out', e ? e.category : pre.category || '');
    fillGoals($('e-goal'), e ? e.goalId : pre.goalId);
    $('e-amount').value = e ? String(e.amountPaise / 100) : pre.amount || '';
    $('e-date').max = today(); $('e-date').value = e ? e.date : pre.date || today();
    $('e-note').value = e ? e.note || '' : pre.note || '';
    $('e-title').textContent = e ? 'Edit entry' : 'New entry'; $('e-submit').textContent = e ? 'Save changes' : 'Save entry';
    toggleGoal();
    var d = $('sheet-entry'); if (!d.open) d.showModal();
    setTimeout(function () { $('e-amount').focus(); }, 20);
  }
  function submitEntry(ev) {
    ev.preventDefault();
    var t = today(), input = { type: entryType, category: curCat(), amount: $('e-amount').value, date: $('e-date').value, note: $('e-note').value, goalId: $('e-goal').value };
    var v = C.validateEntry(input, t, state.goals), first = null;
    EF.forEach(function (f) { var msg = v.errors[f[0]] || (f[0] === 'category' && v.errors.type) || ''; setErr('e-err-' + f[0], msg, f[1]); if (msg && !first) first = f[1] || 'e-cats'; });
    if (!v.ok) { var fe = first === 'e-cats' ? document.querySelector('#e-cats input') : $(first); if (fe) fe.focus(); return; }
    if (editingId) {
      var idv = editingId;
      mutate(function (s) { s.entries = s.entries.map(function (x) { if (x.id !== idv) return x; var n = { id: x.id, date: v.value.date, type: v.value.type, category: v.value.category, amountPaise: v.value.amountPaise, note: v.value.note, createdAt: x.createdAt, updatedAt: Date.now() }; if (v.value.goalId) n.goalId = v.value.goalId; return n; }); });
      $('sheet-entry').close(); flashId = idv; toast('Entry updated.');
      post('them', 'text', { text: 'Updated: ' + cat(v.value.category).label + ' ' + inr(v.value.amountPaise) + ', ' + dlabel(v.value.date) + '. Totals, charts and alerts are already redone.' });
      render($('ledger').open ? 'keep' : 'flash'); return;
    }
    $('sheet-entry').close();
    commit(input, true);
  }
  function delEntry(id) {
    var e = state.entries.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var tok = 'del-' + id;
    mutate(function (s) { s.entries = s.entries.filter(function (x) { return x.id !== id; }); }, tok);
    toast('Deleted ' + cat(e.category).label + ' ' + inr(e.amountPaise) + '.', 'Undo', function () { if (undoOwner === tok && undo()) toast('Entry restored.'); });
  }

  // ---------- goals ----------
  function openGoal(id, pre) {
    pre = pre || {}; editingGoalId = id || null;
    var g = id ? state.goals.filter(function (x) { return x.id === id; })[0] : null;
    $('goal-form').reset(); [['name', 'g-name'], ['target', 'g-target'], ['deadline', 'g-deadline']].forEach(function (f) { setErr('g-err-' + f[0], '', f[1]); });
    $('g-name').value = g ? g.name : pre.name || ''; $('g-target').value = g ? String(g.targetPaise / 100) : pre.target || ''; $('g-deadline').value = g ? g.deadline : pre.deadline || ''; $('g-deadline').min = C.addDays(today(), 1);
    $('g-title').textContent = g ? 'Edit goal' : 'New goal'; $('g-submit').textContent = g ? 'Save changes' : 'Save goal';
    var d = $('sheet-goal'); if (!d.open) d.showModal(); setTimeout(function () { $('g-name').focus(); }, 20);
  }
  function submitGoal(ev) {
    ev.preventDefault();
    var t = today(), v = C.validateGoal({ name: $('g-name').value, target: $('g-target').value, deadline: $('g-deadline').value }, t), first = null;
    [['name', 'g-name'], ['target', 'g-target'], ['deadline', 'g-deadline']].forEach(function (f) { setErr('g-err-' + f[0], v.errors[f[0]], f[1]); if (v.errors[f[0]] && !first) first = f[1]; });
    if (!v.ok) { $(first).focus(); return; }
    var id = editingGoalId, g;
    mutate(function (s) {
      if (id) s.goals = s.goals.map(function (x) { return x.id === id ? (g = { id: x.id, name: v.value.name, targetPaise: v.value.targetPaise, deadline: v.value.deadline, createdAt: x.createdAt }) : x; });
      else s.goals.push(g = { id: C.newId(), name: v.value.name, targetPaise: v.value.targetPaise, deadline: v.value.deadline, createdAt: Date.now() });
    });
    $('sheet-goal').close();
    var st = C.goalStatus(g, state.entries, t);
    answerIntent({ intent: 'goalmade', text: (id ? 'Goal updated: ' : 'New goal: ') + g.name + ', ' + inr(g.targetPaise) + ' by ' + C.formatDate(g.deadline, t) + '. ' + (st.state === 'active' ? 'Save ' + inr(st.perDayRupees * 100) + ' a day to make it.' : goalLine(st) + '.') });
    say((id ? 'Goal updated: ' : 'New goal: ') + g.name);
    render('bottom');
  }
  function delGoal(id) {
    var g = state.goals.filter(function (x) { return x.id === id; })[0]; if (!g) return;
    var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
    if (n && !window.confirm('Delete "' + g.name + '"? Its ' + n + ' savings ' + plural(n, 'entry', 'entries') + ' will be removed too, and that money goes back to your balance.')) return;
    var tok = 'delg-' + id;
    mutate(function (s) { s.goals = s.goals.filter(function (x) { return x.id !== id; }); s.entries = s.entries.filter(function (e) { return e.goalId !== id; }); }, tok);
    toast('Goal deleted.', 'Undo', function () { if (undoOwner === tok && undo()) toast('Goal restored.'); });
  }

  // ---------- toast ----------
  var toastTimer = null;
  function toast(msg, action, fn) {
    var tEl = $('toast'), dialogs = document.querySelectorAll('dialog[open]'), host = dialogs.length ? dialogs[dialogs.length - 1] : document.body;
    if (tEl.parentNode !== host) host.appendChild(tEl);
    $('toast-msg').textContent = msg; var a = $('toast-action');
    a.hidden = !action; a.textContent = action || ''; a.onclick = action ? function () { tEl.hidden = true; fn(); } : null;
    tEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { tEl.hidden = true; }, action ? 7000 : 3000);
  }

  // ---------- render ----------
  function renderHeader() {
    var t = today(), tot = C.totals(state.entries), g = C.goalStatuses(state, t).filter(function (s) { return s.state === 'active'; })[0];
    currentMood = moodOf();
    $('ava').innerHTML = gullakSVG(currentMood); $('ava-big').innerHTML = gullakSVG(currentMood);
    $('status').textContent = !state.entries.length ? 'Empty and hungry for coins' : (tot.balancePaise < 0 ? inr(-tot.balancePaise) + ' over' : inr(tot.balancePaise) + ' left') + (g ? ' · ' + inr(g.perDayRupees * 100) + '/day for ' + g.goal.name : '');
    $('note-sample').hidden = !(state.entries.some(function (e) { return e.sample; }) || state.goals.some(function (x) { return x.sample; }));
  }
  var CHIPS = [['Where did my money go?'], ['How’s this week?'], ['My goals'], ['Monthly budget'], ['Tips to save'], ['Badges'], ['History', function () { openLedger({}); }], ['New goal', function () { openGoal(null); }]];
  function renderChips() {
    var c = $('chips'); clear(c);
    CHIPS.forEach(function (x) { c.appendChild(btn(x[0], 'chip', x[1] || function () { send(x[0]); })); });
  }
  // the wallet is drawn once: in the sidebar on wide screens, as the brief in the chat otherwise
  var DESK = window.matchMedia('(min-width: 1000px)');
  function render(scroll) {
    renderHeader();
    if (DESK.matches) walletInto($('wallet-body')); else clear($('wallet-body'));
    renderThread(scroll);
    if ($('ledger').open) renderLedger();
  }

  // ---------- boot ----------
  function boot() {
    var r = ST.load();
    if (!r.storageOk) $('note-storage').hidden = false;
    if (r.state) state = r.state; else { state = MW.sample.build(today()); ST.save(state); }
    fillCatSelect($('l-cat'), true);
    renderChips();

    $('composer').addEventListener('submit', function (ev) { ev.preventDefault(); send($('msg').value); });
    $('msg').addEventListener('input', function () { $('msg').removeAttribute('aria-invalid'); updatePreview(); });
    $('btn-form').addEventListener('click', function () { openEntry(null); });
    $('btn-ledger').addEventListener('click', function () { openLedger({}); });
    $('btn-wallet').addEventListener('click', function () { if (window.matchMedia('(min-width: 1000px)').matches) $('wallet').focus(); else { var b = document.querySelector('.m.brief'); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); } });
    $('wallet').tabIndex = -1;

    document.querySelectorAll('dialog [data-close]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
    document.querySelectorAll('dialog').forEach(function (d) {
      d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });
      d.addEventListener('close', function () { var tEl = $('toast'); if (tEl.parentNode === d) { document.body.appendChild(tEl); } if (d.id === 'sheet-entry') editingId = null; if (d.id === 'sheet-goal') editingGoalId = null; });
    });
    document.querySelectorAll('#e-type button').forEach(function (b) { b.addEventListener('click', function () { setType(b.getAttribute('data-t'), ''); setErr('e-err-category', ''); }); });
    $('e-today').addEventListener('click', function () { $('e-date').value = today(); });
    $('e-yday').addEventListener('click', function () { $('e-date').value = C.addDays(today(), -1); });
    $('entry-form').addEventListener('submit', submitEntry);
    $('goal-form').addEventListener('submit', submitGoal);

    $('l-q').addEventListener('input', function () { lf.q = $('l-q').value; ledgerLimit = 40; renderLedger(); });
    $('l-cat').addEventListener('change', function () { lf.category = $('l-cat').value; renderLedger(); });
    ['from', 'to'].forEach(function (k) { $('l-' + k).addEventListener('change', function () { lf[k] = $('l-' + k).value; renderLedger(); }); });
    document.querySelectorAll('#l-type button').forEach(function (b) { b.addEventListener('click', function () { lf.type = b.getAttribute('data-t'); syncLedgerInputs(); renderLedger(); }); });
    document.querySelectorAll('.presets .chip[data-p]').forEach(function (b) {
      b.addEventListener('click', function () { var t = today(), p = b.getAttribute('data-p'); if (p === 'all') { lf.from = ''; lf.to = ''; } else if (p === 'week') { var w = C.lastNDays(7, t); lf.from = w.from; lf.to = w.to; } else { lf.from = C.monthRange(t, 0).from; lf.to = t; } syncLedgerInputs(); renderLedger(); });
    });
    $('l-clear').addEventListener('click', function () { lf = { q: '', type: 'all', category: 'all', from: '', to: '' }; syncLedgerInputs(); renderLedger(); });

    // menu
    function closeMenu() { $('menu').open = false; }
    document.addEventListener('click', function (ev) { if (!$('menu').contains(ev.target)) closeMenu(); });
    $('m-goal').addEventListener('click', function () { closeMenu(); openGoal(null); });
    $('m-form').addEventListener('click', function () { closeMenu(); openEntry(null); });
    $('m-sample').addEventListener('click', function () {
      closeMenu(); var smp = MW.sample.build(today());
      mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }).concat(smp.entries); s.goals = s.goals.filter(function (g) { return !g.sample; }).concat(smp.goals); if (!s.budget) s.budget = smp.budget; });
      post('them', 'text', { text: 'Loaded a fictional student’s 90 days of pocket money so you can explore.' }); render('bottom');
    });
    $('m-export').addEventListener('click', function () {
      closeMenu(); var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'moneywise-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast('Backup downloaded.');
    });
    $('m-import').addEventListener('click', function () { closeMenu(); $('file-import').click(); });
    $('file-import').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return; var rd = new FileReader();
      rd.onload = function () { var r2 = ST.importJSON(String(rd.result)); if (!r2.ok) { toast(r2.error); return; } mutate(function (s) { s.entries = r2.state.entries; s.goals = r2.state.goals; s.budget = r2.state.budget; }); toast('Imported ' + r2.state.entries.length + ' entries.' + (r2.dropped ? ' Skipped ' + r2.dropped + ' invalid.' : '')); };
      rd.readAsText(f); this.value = '';
    });
    $('m-reset').addEventListener('click', function () {
      closeMenu(); if (!window.confirm('Delete ALL entries, goals and the budget from this browser? This cannot be undone.')) return;
      state = { entries: [], goals: [], budget: null }; ST.save(state); undoSnap = null; session = []; render('bottom');
    });
    $('btn-clear-sample').addEventListener('click', function () {
      mutate(function (s) { s.entries = s.entries.filter(function (e) { return !e.sample; }); s.goals = s.goals.filter(function (g) { return !g.sample; }); });
      post('them', 'text', { text: 'Sample cleared. It’s just you now. Tell me your first entry, like “got 500 pocket money”.' }); render('bottom');
    });
    ST.onExternalChange(function (st) { state = st; render(); });
    if (DESK.addEventListener) DESK.addEventListener('change', function () { render(); });
    render('today');
  }
  boot();
})();
