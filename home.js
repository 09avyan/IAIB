/* MoneyWise (main view): everything on boards.
   The month keeps score on a board: every number in its own cell (in hand, budget, spent, left, what can be spent a
   day, what is being spent a day, where the month is heading, how it compares with last month, when pocket money is
   next due); tap one to see how it is worked out. Each wish is a small board of its own: its name, a row of lit dots
   for how much is saved, its numbers in cells, a flag saying whether what you put aside keeps up, one tap to save
   today's amount, and the pace chart. Each day of the month is a column of lit dots; where the money goes, money lent
   and borrowed between friends, and everything else worth knowing is a numbered message.
   History, Stats, Settings and the sheets come from js/appkit.js and js/panels.js. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, catPeriod = 'month', howKey = null, msgOpen = false, board = null, seen = {}, moreOpen = false, paceOpen = {}, SHOW = 3;
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
  // below 960px the wishes sit side by side in one swipeable row, so none is folded away
  var ROW = window.matchMedia('(max-width: 959px)');

  function mon(t) { return K.MONTH[C.parseISO(t).getMonth()]; }
  function rupees(p) { return Math.round(p / 100) * 100; }
  // a figure on the board: the ₹ sign smaller than the digits; the text stays "₹2,200" for screen readers and tests
  function fig(el, text) {
    K.clear(el);
    if (text.charAt(0) === '₹') { el.appendChild(E('span', 'cur', '₹')); el.appendChild(document.createTextNode(text.slice(1))); }
    else el.textContent = text;
  }
  function plural(n, a, b) { return n + ' ' + K.plural(n, a, b); }

  // what was put aside for one goal over the last 30 days, a day
  function rate30(st, t, id) { var w = C.lastNDays(30, t); return st.entries.filter(function (e) { return C.isSaving(e) && e.goalId === id && C.inRange(e.date, w.from, w.to); }).reduce(function (a, e) { return a + e.amountPaise; }, 0) / 30; }

  // ---------- the numbers, worked out once per render ----------
  function count(st, t) {
    var r = C.monthRange(t, 0), dim = +r.to.slice(8), dom = +t.slice(8), daysLeft = dim - dom + 1, M = mon(t);
    var tot = C.totals(st.entries), spent = C.monthSpend(st.entries, t), B = st.budget ? st.budget.monthlyPaise : 0;
    var gotM = 0, savedM = 0;
    st.entries.forEach(function (e) { if (!C.inRange(e.date, r.from, t)) return; if (C.isIncome(e)) gotM += e.amountPaise; else if (C.isSaving(e)) savedM += e.amountPaise; });
    // the month's pace from the exact figures; rounding happens once, on what is shown
    var rate = rupees(spent / dom), proj = Math.round(spent * dim / dom / 1000) * 1000;
    // a day's allowance is fixed at the start of the day: today's own spending is added back, so it does not
    // shrink the allowance it is being spent from (money put into goals today stays put aside)
    var spentToday = C.spendBetween(st.entries, t, t), left = B - spent, cash = tot.balancePaise;
    var leftAM = left + spentToday, cashAM = cash + spentToday, pool = Math.max(0, Math.min(leftAM, cashAM)), can = Math.floor(pool / daysLeft / 100) * 100;
    var b = { M: M, dim: dim, dom: dom, daysLeft: daysLeft, tot: tot, spent: spent, B: B, left: left, cash: cash, can: can, rate: rate, proj: proj, gotM: gotM, savedM: savedM, cells: {} };
    var range = (dom === 1 ? '1 ' + M : '1 to ' + dom + ' ' + M);
    var c = b.cells;
    c.bal = { how: (cash < 0 ? 'Overspent: ' : 'In hand = ') + 'got ' + inr(tot.inPaise) + ' − spent ' + inr(tot.spentPaise) + ' − saved for goals ' + inr(tot.savedPaise) +
      (tot.lentPaise ? (tot.lentPaise > 0 ? ' − lent to friends ' : ' + paid back beyond what you lent ') + inr(Math.abs(tot.lentPaise)) : '') +
      (tot.owePaise ? (tot.owePaise > 0 ? ' + borrowed ' : ' − paid back beyond what you borrowed ') + inr(Math.abs(tot.owePaise)) : '') + ', counting every entry.' };
    c.spent = { k: 'Spent', v: inr(spent), how: 'Everything that went out from ' + range + '. Money put aside for goals is not spending, so it is not counted.' };
    c.rate = { k: 'Spending a day', v: inr(rate), how: inr(spent) + ' spent ÷ ' + plural(dom, 'day', 'days') + ' so far = ' + inr(rate) + ' a day, rounded to the rupee.' };
    var gap = proj - B;
    c.proj = { k: 'Heading for', flag: B && gap > 0 ? 'Over' : '', v: inr(proj), tone: B ? (gap > 0 ? 'bad' : 'good') : '',
      how: inr(spent) + ' over ' + plural(dom, 'day', 'days') + ' (about ' + inr(rate) + ' a day), kept up for all ' + dim + ' days of ' + M + ', comes to about ' + inr(proj) + ' (rounded to ₹10)' +
        (B ? (gap > 0 ? ': ' + inr(gap) + ' over the budget unless the daily spending comes down.' : ': ' + inr(-gap) + ' under the budget.') : '.') };
    if (B) {
      c.budget = { k: 'Budget', v: inr(B), how: 'The monthly limit you set in Settings. Change it there any time.' };
      c.left = { k: left < 0 ? 'Over budget' : 'Left', v: inr(Math.abs(left)), tone: left < 0 ? 'bad' : '', how: left < 0 ? 'Spent ' + inr(spent) + ' − budget ' + inr(B) + ' = ' + inr(-left) + ' over.' : 'Budget ' + inr(B) + ' − spent ' + inr(spent) + ' = ' + inr(left) + '.' };
      c.can = { k: 'Can spend a day', v: inr(can), tone: can === 0 ? 'bad' : '',
        how: (leftAM <= 0 ? 'The budget was used up before today, so nothing more can be spent this month without going over.'
          : cashAM <= 0 ? 'Nothing was in hand at the start of today, so nothing can be spent until money comes in.'
          : cashAM < leftAM ? 'Only ' + inr(cashAM) + ' was in hand at the start of today, less than the ' + inr(leftAM) + ' left of the budget: ' + inr(cashAM) + ' ÷ ' + plural(daysLeft, 'day', 'days') + ' (today included) = ' + inr(can) + ' a day, rounded down.'
          : inr(leftAM) + ' of the budget was left at the start of today ÷ ' + plural(daysLeft, 'day', 'days') + ' (today included) = ' + inr(can) + ' a day, rounded down so the month ends within budget.') +
          (spentToday && leftAM > 0 && cashAM > 0 ? ' Spent today: ' + inr(spentToday) + (spentToday > can ? ', ' + inr(spentToday - can) + ' over.' : ', ' + inr(can - spentToday) + ' still free today.') : '') };
      b.order = ['budget', 'spent', 'left', 'can', 'rate', 'proj', 'vs', 'next'];
    } else {
      c.got = { k: 'Got', v: inr(gotM), how: 'Money that came in from ' + range + ': pocket money, gifts, anything earned.' };
      c.saved = { k: 'Put aside', v: inr(savedM), how: 'Money moved into goals from ' + range + '.' };
      c.setb = { k: 'Budget', v: 'Not set', tone: 'mute', how: 'Set a monthly budget in Settings to see what is left and what you can spend a day.' };
      b.order = ['got', 'spent', 'saved', 'setb', 'rate', 'proj', 'vs', 'next'];
    }
    // against the same days of last month (1 to today's date, or to its last day if it was shorter)
    var lr = C.monthRange(t, -1), lastM = mon(lr.from), upTo = Math.min(dom, +lr.to.slice(8)), lastTo = lr.from.slice(0, 8) + ('0' + upTo).slice(-2);
    var before = C.spendBetween(st.entries, lr.from, lastTo), diff = spent - before, pct = before ? Math.round(Math.abs(diff) * 100 / before) : 0;
    c.vs = !before ? { k: 'Vs ' + lastM.slice(0, 3), v: 'No data', tone: 'mute', how: 'Nothing was spent from 1 to ' + upTo + ' ' + lastM + ', so there is nothing to compare with yet.' }
      : { k: 'Vs ' + lastM.slice(0, 3), v: (diff > 0 ? '+' : diff < 0 ? '−' : '') + pct + '%', tone: diff > 0 ? 'bad' : diff < 0 ? 'good' : '',
        how: inr(spent) + ' spent from ' + range + ', against ' + inr(before) + ' from 1 to ' + upTo + ' ' + lastM + ': ' + (diff ? inr(Math.abs(diff)) + (diff > 0 ? ' more.' : ' less.') : 'the same.') };
    var np = C.nextPocket(st.entries, t);
    c.next = !np ? { k: 'Pocket money', v: 'Not yet', tone: 'mute', how: 'Add pocket money (Got, then Pocket money) and its next date is worked out from how often it comes.' }
      : { k: np.inDays < 0 ? 'Pocket money late' : 'Pocket money', v: np.inDays === 0 ? 'Today' : np.inDays < 0 ? plural(-np.inDays, 'day', 'days') : K.dayMonth(np.due), tone: np.inDays < 0 ? 'warn' : '',
        how: 'It last came on ' + K.dayMonth(np.last) + (np.guessed ? '; with only one to go on, a month is assumed' : ' and usually comes every ' + np.gap + ' days') + ', so the next is due about ' + K.shortDay(np.due) +
          (np.inDays > 0 ? ', in ' + plural(np.inDays, 'day', 'days') + '.' : np.inDays === 0 ? ', today.' : ', ' + plural(-np.inDays, 'day', 'days') + ' ago.') };
    return b;
  }

  // ---------- the main board ----------
  function renderMain(st, t) {
    var has = st.entries.length > 0, neg = board.cash < 0;
    $('first').hidden = has; $('month').hidden = !has;
    var bal = $('bal'); fig(bal, inr(Math.abs(board.cash))); bal.className = 'c-v big' + (neg ? ' bad' : '');
    if (!has) return;
    $('m-day').textContent = 'Day ' + board.dom + ' of ' + board.dim;
    $('h-month').textContent = board.M;
    $('bal-k').textContent = neg ? 'Overspent' : 'In hand';
    $('hero').setAttribute('aria-pressed', howKey === 'bal' ? 'true' : 'false');
    var box = $('cells'); K.clear(box);
    board.order.forEach(function (key) {
      var c = board.cells[key], b = E('button', 'cell' + (c.wide ? ' wide' : '') + (c.tone ? ' ' + c.tone : '')); b.type = 'button';
      b.setAttribute('data-k', key); b.setAttribute('aria-pressed', howKey === key ? 'true' : 'false');
      b.appendChild(E('span', 'c-k', c.k)); var v = E('span', 'c-v'); fig(v, c.v);
      if (c.flag) { var row = E('span', 'c-row'); row.appendChild(v); row.appendChild(E('span', 'flag', c.flag)); b.appendChild(row); } else b.appendChild(v);
      box.appendChild(b);
    });
    showHow();
  }
  function showHow() {
    var h = $('how'), c = howKey && board.cells[howKey];
    if (!c) { howKey = null; h.className = 'how'; h.textContent = 'Tap any number to see how it is worked out.'; return; }
    h.className = 'how on'; h.textContent = c.how;
  }
  function pick(key) {
    if (key === 'setb') { K.nav('settings'); return; }
    howKey = howKey === key ? null : key;
    document.querySelectorAll('#month [data-k]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-k') === howKey ? 'true' : 'false'); });
    showHow();
  }

  // ---------- each day of the month as a column of lit dots ----------
  function renderDays(st, t) {
    var box = $('days'), has = st.entries.length > 0; $('days-box').hidden = !has; if (!has) return;
    K.clear(box);
    var r = C.monthRange(t, 0), dim = board.dim, dom = board.dom, days = C.dailySpend(st.entries, r.from, t);
    var even = board.B ? board.B / dim : 0;
    var top = Math.max.apply(null, days.map(function (x) { return x.paise; }).concat([even, 100]));
    var ROWS = 10, unit = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].map(function (u) { return u * 100; }).filter(function (u) { return Math.ceil(top / u) <= ROWS; })[0] || Math.ceil(top / ROWS / 100) * 100;
    var W = Math.max(260, Math.round(box.clientWidth || 320)), slot = W / dim, pitch = Math.max(8, Math.min(13, slot)), d = Math.min(slot, pitch) * .66;
    var y0 = 4, base = y0 + ROWS * pitch, H = base + 22;
    var rowY = function (k) { return base - (k + .5) * pitch; }, lineY = function (p) { return base - p / unit * pitch; };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', class: 'dots',
      'aria-label': 'Spending each day of ' + board.M + ' so far, one dot for each ' + inr(unit) + '.' });
    var evenRows = even ? even / unit : Infinity;
    for (var i = 0; i < dim; i++) {
      var x = (i + .5) * slot, day = days[i], n = day && day.paise ? Math.max(1, Math.round(day.paise / unit)) : 0, now = i === dom - 1;
      if (now) s.appendChild(S('rect', { x: i * slot, y: y0 - 2, width: slot, height: base - y0 + 2, class: 'today' }));
      for (var k = 0; k < ROWS; k++) {
        var lit = k < n, cls = !lit ? 'off' : (k + .5 > evenRows ? 'hot' : 'on');
        s.appendChild(S('rect', { x: (x - d / 2).toFixed(1), y: (rowY(k) - d / 2).toFixed(1), width: d.toFixed(1), height: d.toFixed(1), rx: (d * .3).toFixed(1), class: 'dt ' + cls }));
      }
      if (day) {
        var hit = S('rect', { x: i * slot, y: y0, width: slot, height: H - y0, class: 'col' + (now ? ' now' : '') });
        var tt = S('title', {}); tt.textContent = K.shortDay(day.date) + ': ' + inr(day.paise); hit.appendChild(tt);
        hit.addEventListener('click', (function (iso) { return function () { K.showHistory({ from: iso, to: iso }); }; })(day.date));
        s.appendChild(hit);
      }
    }
    var label = function (txt, at, y, anchor, cls) { var e = S('text', { x: at, y: y, 'text-anchor': anchor, class: cls || '' }); e.textContent = txt; s.appendChild(e); };
    if (even) s.appendChild(S('path', { d: 'M0 ' + lineY(even).toFixed(1) + 'H' + W, class: 'even' }));
    label('1', slot / 2, H - 6, 'middle');
    if (dom > 3 && dim - dom > 3) label('today', (dom - .5) * slot, H - 6, 'middle', 'l-now');
    label(String(dim), W - slot / 2, H - 6, 'middle');
    box.appendChild(s);
    $('days-unit').textContent = '1 dot = ' + inr(unit);
    $('days-key').hidden = !even;
    $('days-cap').textContent = 'Tap a day to see what was spent.';
    var n = C.noSpendStreak(st.entries, t); fig($('d-streak'), plural(n, 'day', 'days')); $('d-streak').className = 'c-v' + (n ? ' good' : '');
  }

  // ---------- messages: everything else worth knowing ----------
  function renderMsgs(st, t) {
    var has = st.entries.length > 0, list = C.buildAlerts(st, t).filter(function (x) { return x.id.indexOf('goal-') !== 0 && x.id.indexOf('loan-') !== 0 && x.id !== 'share' && x.id !== 'negative' && x.id !== 'budget' && (has || x.id !== 'inactive'); });
    list = list.filter(function (x) { return x.level === 'warn'; }).concat(list.filter(function (x) { return x.level !== 'warn'; }));
    $('msg-box').hidden = !list.length;
    var folded = P.alertList($('msgs'), list, st, t, { plain: true, max: 3, open: msgOpen });
    var m = $('msg-more'); m.hidden = list.length <= 3;
    m.textContent = msgOpen ? 'Fewer messages' : folded + ' more ' + K.plural(folded, 'message', 'messages');
  }

  // ---------- where the money goes: the category message, then the top three as bars ----------
  function renderCats(st) {
    var sp = C.spendByCategory(st.entries), box = $('cat-box'); box.hidden = !sp.list.length; if (box.hidden) return;
    var sh = C.buildAlerts(st, K.today()).filter(function (x) { return x.id === 'share'; }).map(function (x) { return { id: x.id, level: x.level, text: x.text }; });
    P.alertList($('cat-al'), sh, st, K.today(), { plain: true });
    var first = st.entries.filter(C.isSpend).reduce(function (m, e) { return e.date < m ? e.date : m; }, '9999');
    $('cat-r').textContent = 'Since ' + K.dayMonth(first);
    var ul = $('cat-top'); K.clear(ul);
    sp.list.slice(0, 3).forEach(function (x, i) {
      var li = E('li'), b = E('button', 'ct' + (i === 0 && sh[0] && sh[0].level === 'warn' ? ' hot' : '')); b.type = 'button';
      b.setAttribute('aria-label', x.label + ', ' + inr(x.paise) + '. Show these entries');
      b.appendChild(K.catIcon(x.category)); b.appendChild(E('span', 'ct-l', x.label)); var v = E('span', 'ct-v'); fig(v, inr(x.paise)); b.appendChild(v);
      var tr = E('span', 'ct-t'), bar = E('span'); bar.style.width = Math.max(2, x.exact) + '%'; tr.appendChild(bar); b.appendChild(tr);
      b.addEventListener('click', function () { K.showHistory({ category: x.category, type: 'out' }); });
      li.appendChild(b); ul.appendChild(li);
    });
    $('cat-all').hidden = sp.list.length <= 3;
  }

  // ---------- friends: money lent and borrowed that is still open ----------
  function renderFriends(st, t) {
    var open = C.loans(st.entries, t), ul = $('frs'), any = st.entries.some(C.isLoan), warn = {};
    C.buildAlerts(st, t).forEach(function (x) { if (x.id.indexOf('loan-') === 0) warn[x.id.slice(5)] = x.level; });
    K.clear(ul);
    open.forEach(function (p) {
      var li = E('li', 'fr'), mine = p.net > 0, lv = warn[p.person.toLowerCase()], b = E('button', 'fr-m'); b.type = 'button';
      var when = p.days === 0 ? 'since today' : plural(p.days, 'day', 'days');
      b.setAttribute('aria-label', (mine ? p.person + ' owes you ' : 'You owe ' + p.person + ' ') + inr(Math.abs(p.net)) + (p.days ? ', for ' : ', ') + when + '. Show history');
      b.appendChild(E('span', 'fr-n', p.person));
      var v = E('span', 'c-v fr-v' + (mine ? '' : ' warn')); fig(v, inr(Math.abs(p.net))); b.appendChild(v);
      b.addEventListener('click', function () { K.showHistory({ q: p.person }); });
      li.appendChild(b);
      li.appendChild(E('span', 'fr-s' + (lv ? ' ' + lv : ''), (mine ? 'Owes you · ' : 'You owe · ') + when));
      li.appendChild(K.btn('Settled', 'tl fr-x', function () { K.openEntry(null, { type: 'friend', category: mine ? 'got_back' : 'paid_back', person: p.person, amount: Math.abs(p.net) / 100 }); }, (mine ? p.person + ' paid you back' : 'You paid ' + p.person + ' back')));
      ul.appendChild(li);
    });
    $('fr-cap').textContent = open.length ? '' : any ? 'All settled. Nobody owes you and you owe nobody.' : 'Lend or borrow money? Note it here and see who still owes what.';
    $('fr-cap').hidden = !!open.length;
  }

  // ---------- wishes: one small board each ----------
  // a date short enough for a spec cell; the year only when it is more than ten months off (the full date is in the cell's label)
  function short(iso, t) { var d = C.parseISO(iso), far = Math.abs(C.daysBetween(t, iso)) > 300; return far ? K.MON[d.getMonth()] + ' ’' + String(d.getFullYear()).slice(2) : d.getDate() + ' ' + K.MON[d.getMonth()]; }
  function saveFor(g, amount) { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); if (amount) $('f-amount').value = String(amount); }

  // with two or more wishes, one line for all of them (each poster has its own figures)
  function renderSum(sts) {
    var box = $('sum'), saved = 0, target = 0, day = 0;
    box.hidden = sts.length < 2; if (box.hidden) return;
    sts.forEach(function (s) { saved += s.savedPaise; target += s.goal.targetPaise; day += s.perDayRupees ? s.perDayRupees * 100 : 0; });
    box.textContent = inr(saved) + ' of ' + inr(target) + ' saved' + (day ? ' · ' + inr(day) + ' a day keeps every wish on time' : '');
  }

  // ---------- one poster per wish ----------
  function poster(st, t, s, i, n, alerts) {
    var g = s.goal, pct = s.pctExact, art = E('article', 'wish ' + s.state);
    art.setAttribute('data-goal', g.id);
    if (!ROW.matches && i >= SHOW && !moreOpen) art.hidden = true;
    var pe = E('div', 'poster ' + s.state);
    var kick = E('p', 'kick'), kl = E('span', '', s.state === 'reached' ? 'Got it' : s.state === 'due' ? 'Due today' : s.state === 'overdue' ? 'Date passed' : 'Saving for');
    if (n > 1) kl.appendChild(E('span', 'k-n', ' · ' + (i + 1) + ' of ' + n)); kick.appendChild(kl);
    // is what you actually put aside (last 30 days) keeping up with what the wish needs a day?
    if (s.state === 'active') { var on = rate30(st, t, g.id) >= s.perDayRupees * 100; kick.appendChild(E('span', 'flag ' + (on ? 'good' : 'warn'), on ? 'On pace' : 'Behind')); }
    pe.appendChild(kick);
    var nm = E('h3', 'w-n', g.name); nm.title = g.name; pe.appendChild(nm);
    // how much is saved: a row of lit dots, like the days board
    var led = E('div', 'led' + (seen[g.id] || REDUCED.matches ? '' : ' go')), N = 24, lit = s.state === 'reached' ? N : pct > 0 ? Math.min(N - 1, Math.max(1, Math.round(pct / 100 * N))) : 0;
    led.setAttribute('role', 'progressbar'); led.setAttribute('aria-valuemin', '0'); led.setAttribute('aria-valuemax', '100'); led.setAttribute('aria-valuenow', String(Math.floor(pct))); led.setAttribute('aria-label', g.name + ' progress');
    for (var d = 0; d < N; d++) { var dot = E('i', d < lit ? 'on' : ''); if (d < lit) dot.style.setProperty('--i', String(d)); led.appendChild(dot); }
    var lr = E('div', 'led-r'); lr.appendChild(led); lr.appendChild(E('span', 'led-p', Math.floor(pct) + '%')); pe.appendChild(lr); seen[g.id] = true;
    // its numbers, side by side, in board cells
    var spec = E('dl', 'spec');
    [['Target', inr(g.targetPaise)], ['Saved', inr(s.savedPaise)], ['By', short(g.deadline, t)]].forEach(function (x) {
      var c = E('div', 'cell'); c.appendChild(E('dt', 'c-k', x[0])); var dd = E('dd', 'c-v'); fig(dd, x[1]); if (x[0] === 'By') dd.title = K.shortDay(g.deadline); c.appendChild(dd); spec.appendChild(c);
    });
    pe.appendChild(spec);
    art.appendChild(pe);

    var a = alerts.filter(function (x) { return x.id === 'goal-' + g.id; });
    if (a.length) { var ul = E('ul', 'alerts lead'); art.appendChild(ul); P.alertList(ul, a, st, t, { plain: true }); }
    var acts = E('div', 'acts');
    if (s.state === 'reached') acts.appendChild(K.btn('Pick the next wish', 'bb solid grow', function () { K.openGoal(null); }));
    else acts.appendChild(K.btn('Save today', 'bb solid grow', function () { saveFor(g, s.perDayRupees); }, 'Add savings to ' + g.name));
    acts.appendChild(K.btn('Edit', 'bb', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
    art.appendChild(acts);
    // enough in hand already? say so, without repeating the balance
    var hand = C.totals(st.entries).balancePaise, tail = E('div', 'tail');
    if (s.state !== 'reached' && s.neededPaise > 0 && hand >= s.neededPaise) {
      var fin = E('p', 'fin'); fin.appendChild(document.createTextNode('There is enough in hand to finish this. '));
      fin.appendChild(K.btn('Save the rest', 'tl', function () { saveFor(g, s.neededPaise / 100); }));
      tail.appendChild(fin);
    }
    if (s.state === 'active') tail.appendChild(pace(st, t, s));
    if (tail.firstChild) art.appendChild(tail);
    return art;
  }

  // ---------- pace: what is saved, where the recent pace leads, what the wish needs ----------
  function deposits(st, id) { return st.entries.filter(function (e) { return C.isSaving(e) && (!id || e.goalId === id); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt; }); }
  function pace(st, t, cur) {
    var g = cur.goal, wrap = E('section', 'pace'), rate = rate30(st, t, g.id), per = Math.round(rate / 100), say;
    wrap.setAttribute('aria-label', 'Pace for ' + g.name);
    if (!rate) say = 'Nothing put aside for it in the last 30 days.';
    else {
      var done = C.addDays(t, Math.ceil(cur.neededPaise / rate)), gap = C.daysBetween(done, g.deadline);
      say = 'At your recent ' + (per >= 1 ? inr(per * 100) : 'under ₹1') + ' a day, it’s done by ' + K.shortDay(done) +
        (gap > 0 ? ', ' + gap + ' ' + K.plural(gap, 'day', 'days') + ' early.' : gap < 0 ? ', ' + -gap + ' ' + K.plural(-gap, 'day', 'days') + ' late.' : ', on time.');
    }
    var row = E('div', 'pace-r'), open = !!paceOpen[g.id];
    row.appendChild(E('p', 'pace-s', say));
    var tg = K.btn(open ? 'Hide chart' : 'Chart', 'tl pace-t', function () { paceOpen[g.id] = !paceOpen[g.id]; render(K); }, (open ? 'Hide' : 'Show') + ' the pace chart for ' + g.name);
    tg.setAttribute('aria-expanded', open ? 'true' : 'false'); row.appendChild(tg); wrap.appendChild(row);
    if (open) {
      var c = E('div', 'pace-c'); wrap.appendChild(c);
      var k = E('p', 'pace-k'); k.setAttribute('aria-hidden', 'true'); [['k-s', 'Saved'], ['k-p', 'Recent pace'], ['k-n', 'What it needs']].forEach(function (x) { k.appendChild(E('span', x[0], x[1])); }); wrap.appendChild(k);
      c.chart = { st: st, t: t, cur: cur, deps: deposits(st, g.id), rate: rate, say: say };
    }
    return wrap;
  }
  function drawPace(c) {
    var o = c.chart; if (!o) return;
    var cur = o.cur, g = cur.goal, t = o.t, deps = o.deps, end = g.deadline > t ? g.deadline : t;
    var start = deps.length && deps[0].date < C.addDays(t, -14) ? deps[0].date : C.addDays(t, -14), span = Math.max(1, C.daysBetween(start, end));
    var proj = cur.daysLeft > 0 ? cur.savedPaise + Math.round(o.rate * cur.daysLeft) : cur.savedPaise;
    var W = Math.round(c.clientWidth) || 340, H = 120, top = 14, base = H - 24, top2 = Math.max(g.targetPaise, proj);
    var x = function (d) { return (C.daysBetween(start, d) / span * (W - 2) + 1).toFixed(1); }, y = function (p) { return (base - (base - top) * p / top2).toFixed(1); };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': 'Savings for ' + g.name + ' over time. ' + o.say });
    s.appendChild(S('line', { x1: 0, x2: W, y1: y(g.targetPaise), y2: y(g.targetPaise), class: 'tgt' }));
    s.appendChild(S('line', { x1: 0, x2: W, y1: base, y2: base, class: 'axis' }));
    var cum = 0, d = 'M' + x(start) + ' ' + y(0);
    deps.filter(function (e) { return e.date <= t; }).forEach(function (e) { d += 'H' + x(e.date) + 'V' + y(cum += e.amountPaise); });
    d += 'H' + x(t);
    s.appendChild(S('path', { d: d + 'V' + y(0) + 'Z', class: 'area' }));
    s.appendChild(S('path', { d: d, class: 'saved' }));
    if (cur.daysLeft > 0) {
      s.appendChild(S('line', { x1: x(t), y1: y(cur.savedPaise), x2: x(g.deadline), y2: y(g.targetPaise), class: 'need' }));
      s.appendChild(S('line', { x1: x(t), y1: y(cur.savedPaise), x2: x(g.deadline), y2: y(proj), class: 'proj' }));
    }
    s.appendChild(S('circle', { cx: x(t), cy: y(cur.savedPaise), r: 4.5, class: 'now' }));
    var lb = function (tx, at, cls, anchor, yy) { var e = S('text', { x: at, y: yy, 'text-anchor': anchor, class: cls || '' }); e.textContent = tx; s.appendChild(e); };
    lb(K.dayMonth(start), 0, '', 'start', H - 5); lb(K.dayMonth(end), W, '', 'end', H - 5);
    lb('Goal', 0, 'g', 'start', +y(g.targetPaise) - 6);
    var tx = +x(t); lb('Today', tx < 56 ? tx + 8 : tx - 8, 'now', tx < 56 ? 'start' : 'end', +y(cur.savedPaise) - 10);
    K.clear(c); c.appendChild(s);
  }
  function drawAll() { document.querySelectorAll('#wishes .pace-c').forEach(drawPace); }

  function renderWishes(st, t) {
    var sts = C.goalStatuses(st, t), box = $('wishes'), alerts = C.buildAlerts(st, t); K.clear(box);
    renderSum(sts);
    if (!sts.length) {
      var art = E('article', 'wish none'), pe = E('div', 'poster none'); pe.appendChild(E('p', 'kick', 'Nothing to save for yet'));
      var pt0 = E('div', 'pt'); pt0.appendChild(E('span', 'pl', 'Your wish')); pe.appendChild(pt0); art.appendChild(pe);
      var none = alerts.filter(function (x) { return x.id === 'goal-none'; }); if (none.length) { var ul = E('ul', 'alerts lead'); art.appendChild(ul); P.alertList(ul, none, st, t, { plain: true }); }
      var ac0 = E('div', 'acts'); ac0.appendChild(K.btn('Name a wish', 'bb solid grow', function () { K.openGoal(null); })); art.appendChild(ac0);
      box.appendChild(art);
    } else sts.forEach(function (s, i) { box.appendChild(poster(st, t, s, i, sts.length, alerts)); });
    $('wish-hist').hidden = !deposits(st).length;
    box.classList.toggle('swipe', sts.length > 1); box.scrollLeft = 0;
    var m = $('wish-more'), extra = sts.length - SHOW; m.hidden = extra <= 0 || ROW.matches;
    m.textContent = moreOpen ? 'Show fewer wishes' : 'Show ' + extra + ' more ' + K.plural(extra, 'wish', 'wishes');
    requestAnimationFrame(drawAll);
  }

  // a figure never wraps or spills: long amounts shrink to fit their cell
  function fitCells() { document.querySelectorAll('#s-home .c-v').forEach(function (el) { P.fit(el, el.classList.contains('big') ? 24 : 14); }); }
  function relayout() { fitCells(); drawAll(); renderDays(K.state(), K.today()); }

  function render(k) {
    var st = k.state(), t = k.today(); board = count(st, t);
    renderMain(st, t); renderDays(st, t); renderMsgs(st, t); renderWishes(st, t); renderCats(st); renderFriends(st, t); fitCells();
    P.stats(st, t, catPeriod); P.miles(st, t);
  }

  MW.kit.start({
    name: '', home: 'home', feedTab: 'history', goalsTab: 'home', statsTab: 'stats',
    tabs: { home: 'Home', history: 'History', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      $('month').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) pick(b.getAttribute('data-k')); });
      $('msg-more').addEventListener('click', function () { msgOpen = !msgOpen; render(K); });
      $('wish-more').addEventListener('click', function () { moreOpen = !moreOpen; render(K); });
      $('wish-hist').addEventListener('click', function () { K.showHistory({ category: 'savings', type: 'out' }); });
      $('btn-first').addEventListener('click', function () { K.openEntry(null); });
      $('btn-friend').addEventListener('click', function () { K.openEntry(null, { type: 'friend', category: 'lent' }); });
      $('cat-all').addEventListener('click', function () { K.nav('stats'); });
      ROW.addEventListener('change', function () { render(K); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(relayout, 110); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitCells);
    },
    onShow: function (tab) { if (tab === 'home' && K) setTimeout(relayout, 0); },
    render: render
  });
})();
