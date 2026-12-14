/* MoneyWise (main view): a board for the month, a poster for each wish.
   The month keeps score on a board: every number in its own fixed cell (in hand, budget, spent, left, days left,
   what can be spent a day from now, what is being spent a day, where the month is heading); tap one to see how it is
   worked out. Every thing you are saving for is a poster: its name set huge, ink rising through the letters as the
   savings grow, its numbers in a row underneath, a badge saying whether what you put aside keeps up, one tap to save
   today's amount, and the pace chart. Three posters show; the rest fold away. Each day of the month is a column of
   lit dots, and everything else worth knowing is a numbered message.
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
    st.entries.forEach(function (e) { if (!C.inRange(e.date, r.from, t)) return; if (e.type === 'in') gotM += e.amountPaise; else if (C.isSaving(e)) savedM += e.amountPaise; });
    var rate = rupees(spent / dom), proj = Math.round(rate / 100 * dim / 10) * 1000;
    var left = B - spent, cash = tot.balancePaise, pool = Math.max(0, Math.min(left, cash)), can = Math.floor(pool / daysLeft / 100) * 100;
    var b = { M: M, dim: dim, dom: dom, daysLeft: daysLeft, tot: tot, spent: spent, B: B, left: left, cash: cash, can: can, rate: rate, proj: proj, gotM: gotM, savedM: savedM, cells: {} };
    var range = (dom === 1 ? '1 ' + M : '1 to ' + dom + ' ' + M);
    var c = b.cells;
    c.bal = { how: (cash < 0 ? 'Overspent: ' : 'In hand = ') + 'got ' + inr(tot.inPaise) + ' − spent ' + inr(tot.spentPaise) + ' − saved for goals ' + inr(tot.savedPaise) + ', counting every entry.' };
    c.spent = { k: 'Spent', v: inr(spent), how: 'Everything that went out from ' + range + '. Money put aside for goals is not spending, so it is not counted.' };
    c.rate = { k: 'Spending a day', v: inr(rate), how: inr(spent) + ' spent ÷ ' + plural(dom, 'day', 'days') + ' so far = ' + inr(rate) + ' a day, rounded to the rupee.' };
    var gap = proj - B;
    c.proj = { k: 'Heading for', flag: B && gap > 0 ? 'Over' : '', v: inr(proj), tone: B ? (gap > 0 ? 'bad' : 'good') : '',
      how: 'At ' + inr(rate) + ' a day, ' + M + '’s ' + dim + ' days come to about ' + inr(proj) + ' (rounded to ₹10)' +
        (B ? (gap > 0 ? ': ' + inr(gap) + ' over the budget unless the daily spending comes down.' : ': ' + inr(-gap) + ' under the budget.') : '.') };
    if (B) {
      c.budget = { k: 'Budget', v: inr(B), how: 'The monthly limit you set in Settings. Change it there any time.' };
      c.left = { k: left < 0 ? 'Over budget' : 'Left', v: inr(Math.abs(left)), tone: left < 0 ? 'bad' : '', how: left < 0 ? 'Spent ' + inr(spent) + ' − budget ' + inr(B) + ' = ' + inr(-left) + ' over.' : 'Budget ' + inr(B) + ' − spent ' + inr(spent) + ' = ' + inr(left) + '.' };
      c.can = { k: 'Can spend a day', v: inr(can), tone: can === 0 ? 'bad' : '',
        how: left <= 0 ? 'The budget is used up, so nothing more can be spent this month without going over.'
          : cash <= 0 ? 'Nothing is in hand, so nothing can be spent until money comes in.'
          : cash < left ? 'Only ' + inr(cash) + ' is in hand, less than the ' + inr(left) + ' left of the budget: ' + inr(cash) + ' ÷ ' + plural(daysLeft, 'day', 'days') + ' = ' + inr(can) + ' a day.'
          : inr(left) + ' left ÷ ' + plural(daysLeft, 'day', 'days') + ' = ' + inr(can) + ' a day, rounded down so the month ends within budget.' };
      b.order = ['budget', 'spent', 'left', 'can', 'rate', 'proj'];
    } else {
      c.got = { k: 'Got', v: inr(gotM), how: 'Money that came in from ' + range + ': pocket money, gifts, anything earned.' };
      c.saved = { k: 'Put aside', v: inr(savedM), how: 'Money moved into goals from ' + range + '.' };
      c.setb = { k: 'Budget', v: 'Not set', tone: 'mute', how: 'Set a monthly budget in Settings to see what is left and what you can spend a day.' };
      b.order = ['got', 'spent', 'saved', 'setb', 'rate', 'proj'];
    }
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
  }

  // ---------- messages: everything else worth knowing ----------
  function renderMsgs(st, t) {
    var has = st.entries.length > 0, list = C.buildAlerts(st, t).filter(function (x) { return x.id.indexOf('goal-') !== 0 && x.id !== 'negative' && x.id !== 'budget' && (has || x.id !== 'inactive'); });
    list = list.filter(function (x) { return x.level === 'warn'; }).concat(list.filter(function (x) { return x.level !== 'warn'; }));
    $('msg-box').hidden = !list.length;
    var folded = P.alertList($('msgs'), list, st, t, { plain: true, max: 3, open: msgOpen });
    var m = $('msg-more'); m.hidden = list.length <= 3;
    m.textContent = msgOpen ? 'Fewer messages' : folded + ' more ' + K.plural(folded, 'message', 'messages');
  }

  // ---------- wishes: one poster each ----------
  // split a name into 1-4 lines of roughly equal length, never breaking a word
  function lines(name) {
    var w = name.toUpperCase().split(/\s+/).filter(Boolean), total = w.join(' ').length, n = Math.max(1, Math.min(4, Math.ceil(total / 11)));
    if (w.length <= 1 || n === 1) return [w.join(' ')];
    var out = [], cur = '', target = total / n;
    w.forEach(function (x) { if (cur && (cur + ' ' + x).length > target * 1.15 && out.length < n - 1) { out.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x; });
    out.push(cur); return out;
  }
  // the name as poster lines; in the swipe row every name is one line, so the cards match
  function setName(pt, one) {
    var name = pt.getAttribute('data-name') || ''; pt.querySelectorAll('.pl').forEach(function (l) { l.remove(); });
    (one ? [name.toUpperCase().split(/\s+/).filter(Boolean).join(' ')] : lines(name)).forEach(function (l) { pt.appendChild(E('span', 'pl', l)); });
  }
  function size(l, W, cap) { l.style.fontSize = '100px'; l.style.display = 'inline-block'; var w = l.getBoundingClientRect().width || 1; l.style.display = ''; return Math.min(cap, 100 * W / w); }
  // set each line so it spans the poster's width (poster type: every line justified)
  function fit() {
    document.querySelectorAll('#wishes .pt').forEach(function (box) {
      if (!box.clientWidth) return;
      var W = box.clientWidth, cap = W > 560 ? 200 : 170, row = ROW.matches && box.closest('.row');
      if (box.hasAttribute('data-name')) {
        setName(box, !!row);
        // a name too long for one line at a readable size goes back to poster lines
        if (row && size(box.querySelector('.pl'), W, cap) < 30) setName(box, false);
      }
      box.querySelectorAll('.pl').forEach(function (l) { l.style.fontSize = Math.max(28, size(l, W, cap)).toFixed(1) + 'px'; });
    });
  }
  // a date short enough for a spec cell; the year only when it is more than ten months off (the full date is in the cell's label)
  function short(iso, t) { var d = C.parseISO(iso), far = Math.abs(C.daysBetween(t, iso)) > 300; return far ? K.MON[d.getMonth()] + ' ' + d.getFullYear() : d.getDate() + ' ' + K.MON[d.getMonth()]; }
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
    // from the scoreboard: is what you actually put aside (last 30 days) keeping up with what the wish needs a day?
    if (s.state === 'active') { var on = rate30(st, t, g.id) >= s.perDayRupees * 100; kick.appendChild(E('span', 'st ' + (on ? 'good' : 'warn'), on ? 'On pace' : 'Behind')); }
    pe.appendChild(kick);
    var pt = E('div', 'pt' + (seen[g.id] || REDUCED.matches ? '' : ' fill')); pt.style.setProperty('--p', pct.toFixed(2) + '%');
    pt.setAttribute('role', 'progressbar'); pt.setAttribute('aria-valuemin', '0'); pt.setAttribute('aria-valuemax', '100'); pt.setAttribute('aria-valuenow', String(Math.round(pct))); pt.setAttribute('aria-label', g.name + ' progress');
    pt.setAttribute('data-name', g.name); setName(pt, ROW.matches);
    pe.appendChild(pt); seen[g.id] = true;
    // its numbers, side by side
    var spec = E('dl', 'spec');
    [['Target', inr(g.targetPaise)], ['Saved', inr(s.savedPaise)], ['By', short(g.deadline, t)]].forEach(function (x) {
      var d = E('div'); d.appendChild(E('dt', '', x[0])); var dd = E('dd', '', x[1]); if (x[0] === 'By') dd.title = K.shortDay(g.deadline); d.appendChild(dd); spec.appendChild(d);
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
    box.classList.toggle('row', sts.length > 1); box.scrollLeft = 0;
    var m = $('wish-more'), extra = sts.length - SHOW; m.hidden = extra <= 0 || ROW.matches;
    m.textContent = moreOpen ? 'Show fewer wishes' : 'Show ' + extra + ' more ' + K.plural(extra, 'wish', 'wishes');
    requestAnimationFrame(function () { fit(); drawAll(); });
  }

  // a figure never wraps or spills: long amounts shrink to fit their cell
  function fitCells() { document.querySelectorAll('#s-home .c-v').forEach(function (el) { P.fit(el, el.classList.contains('big') ? 24 : 14); }); }
  function relayout() { fitCells(); fit(); drawAll(); renderDays(K.state(), K.today()); }

  function render(k) {
    var st = k.state(), t = k.today(); board = count(st, t);
    renderMain(st, t); renderDays(st, t); renderMsgs(st, t); renderWishes(st, t); fitCells();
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
      ROW.addEventListener('change', function () { render(K); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(relayout, 110); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(); fitCells(); });
    },
    onShow: function (tab) { if (tab === 'home' && K) setTimeout(relayout, 0); },
    render: render
  });
})();
