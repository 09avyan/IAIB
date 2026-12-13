/* MoneyWise "Scoreboard" (v2): the month read like a live scoreboard.
   Every number lives in its own fixed cell, so the eye always finds it in the same place: in hand, budget, spent, left,
   days left, what can be spent a day from now and what is actually being spent a day, and where the month is heading.
   Tapping a cell shows how its number is worked out. Each goal is a small board of its own: target, saved, to go,
   what you actually put aside a day, and when that pace finishes it. Each day of the month is a column of lit dots.
   History, Goals, Stats, Settings and the sheets come from js/appkit.js and js/panels.js. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, catPeriod = 'month', howKey = null, chaseOpen = false, msgOpen = false, board = null;

  function mon(t) { return K.MONTH[C.parseISO(t).getMonth()]; }
  function rupees(p) { return Math.round(p / 100) * 100; }
  // a figure on the board: the ₹ sign smaller than the digits; the text stays "₹2,200" for screen readers and tests
  function fig(el, text) {
    K.clear(el);
    if (text.charAt(0) === '₹') { el.appendChild(E('span', 'cur', '₹')); el.appendChild(document.createTextNode(text.slice(1))); }
    else el.textContent = text;
  }
  function plural(n, a, b) { return n + ' ' + K.plural(n, a, b); }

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
    c.days = { k: 'Days left', v: String(daysLeft), how: plural(daysLeft, 'day', 'days') + ' from today to ' + dim + ' ' + M + ', today included.' };
    c.rate = { k: 'Spending a day', v: inr(rate), how: inr(spent) + ' spent ÷ ' + plural(dom, 'day', 'days') + ' so far = ' + inr(rate) + ' a day, rounded to the rupee.' };
    c.proj = { k: 'Heading for', v: inr(proj), how: 'At ' + inr(rate) + ' a day, ' + M + '’s ' + dim + ' days come to about ' + inr(proj) + ' (rounded to ₹10).' };
    if (B) {
      c.budget = { k: 'Budget', v: inr(B), how: 'The monthly limit you set in Settings. Change it there any time.' };
      c.left = { k: left < 0 ? 'Over budget' : 'Left', v: inr(Math.abs(left)), tone: left < 0 ? 'bad' : '', how: left < 0 ? 'Spent ' + inr(spent) + ' − budget ' + inr(B) + ' = ' + inr(-left) + ' over.' : 'Budget ' + inr(B) + ' − spent ' + inr(spent) + ' = ' + inr(left) + '.' };
      c.can = { k: 'Can spend a day', v: inr(can), tone: can === 0 ? 'bad' : '',
        how: left <= 0 ? 'The budget is used up, so nothing more can be spent this month without going over.'
          : cash <= 0 ? 'Nothing is in hand, so nothing can be spent until money comes in.'
          : cash < left ? 'Only ' + inr(cash) + ' is in hand, less than the ' + inr(left) + ' left of the budget: ' + inr(cash) + ' ÷ ' + plural(daysLeft, 'day', 'days') + ' = ' + inr(can) + ' a day.'
          : inr(left) + ' left ÷ ' + plural(daysLeft, 'day', 'days') + ' = ' + inr(can) + ' a day, rounded down so the month ends within budget.' };
      var gap = proj - B;
      c.vs = { k: gap > 0 ? 'Heading over by' : 'Heading under by', v: inr(Math.abs(gap)), tone: gap > 0 ? 'bad' : 'good', wide: true,
        how: 'Heading for ' + inr(proj) + ' against a budget of ' + inr(B) + (gap > 0 ? ': about ' + inr(gap) + ' over unless the daily spending comes down.' : ': about ' + inr(-gap) + ' to spare at this pace.') };
      b.order = ['budget', 'spent', 'left', 'days', 'can', 'rate', 'proj', 'vs'];
    } else {
      c.got = { k: 'Got', v: inr(gotM), how: 'Money that came in from ' + range + ': pocket money, gifts, anything earned.' };
      c.saved = { k: 'Put aside', v: inr(savedM), how: 'Money moved into goals from ' + range + '.' };
      c.setb = { k: 'Budget', v: 'Not set', tone: 'mute', wide: true, how: 'Set a monthly budget in Settings to see what is left and what you can spend a day.' };
      b.order = ['got', 'spent', 'saved', 'days', 'rate', 'proj', 'setb'];
    }
    return b;
  }

  // ---------- the main board ----------
  function renderMain(st, t) {
    var has = st.entries.length > 0, neg = board.cash < 0;
    $('first').hidden = has; $('alerts').hidden = !has;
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
      b.appendChild(E('span', 'c-k', c.k)); var v = E('span', 'c-v'); fig(v, c.v); b.appendChild(v);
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
    var even = board.B ? board.B / dim : 0, can = board.B ? board.can : 0;
    var top = Math.max.apply(null, days.map(function (x) { return x.paise; }).concat([even, can, 100]));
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
    if (even) {
      var ye = lineY(even), yc = lineY(can), x0 = (dom - 1) * slot;
      s.appendChild(S('path', { d: 'M0 ' + ye.toFixed(1) + 'H' + W, class: 'even' }));
      s.appendChild(S('path', { d: 'M' + x0.toFixed(1) + ' ' + yc.toFixed(1) + 'H' + W, class: 'can' }));
    }
    label('1', slot / 2, H - 6, 'middle');
    if (dom > 3 && dim - dom > 3) label('today', (dom - .5) * slot, H - 6, 'middle', 'l-now');
    label(String(dim), W - slot / 2, H - 6, 'middle');
    box.appendChild(s);
    $('days-unit').textContent = '1 dot = ' + inr(unit);
    var free = days.filter(function (x) { return !x.paise; }).length;
    $('days-key').hidden = !even;
    $('days-cap').textContent = (even ? 'Even pace is the budget ÷ ' + dim + ' days, ' + inr(rupees(even)) + ' a day. Tap a day to see its entries. ' : 'Set a budget to see the even pace. Tap a day to see its entries. ')
      + (free ? plural(free, 'day', 'days') + ' with nothing spent.' : 'Something spent every day so far.');
  }

  // ---------- each goal as a board of its own ----------
  function etaText(days) {
    if (days > 3650) return 'Years away';
    var iso = C.addDays(K.today(), days), dd = C.parseISO(iso);
    return iso.slice(0, 4) === K.today().slice(0, 4) ? K.dayMonth(iso) : K.MON[dd.getMonth()] + ' ' + dd.getFullYear();
  }
  function renderChases(st, t) {
    var box = $('chases'), sts = C.goalStatuses(st, t), alerts = C.buildAlerts(st, t), from = C.addDays(t, -29); K.clear(box);
    var byId = {}; alerts.forEach(function (a) { byId[a.id] = a; });
    $('chase-n').textContent = sts.length ? sts.filter(function (s) { return s.state !== 'reached'; }).length + ' active' : '';
    if (!sts.length) {
      var ul0 = E('ul', 'alerts'); box.appendChild(ul0); if (byId['goal-none']) P.alertList(ul0, [byId['goal-none']], st, t, { plain: true });
      $('chase-more').hidden = true; return;
    }
    sts.forEach(function (s, i) {
      var g = s.goal, put = 0;
      st.entries.forEach(function (e) { if (C.isSaving(e) && e.goalId === g.id && C.inRange(e.date, from, t)) put += e.amountPaise; });
      var rate = put / 30, need = s.perDayRupees ? s.perDayRupees * 100 : 0;
      var status = s.state === 'reached' ? ['Done', 'good'] : s.state === 'due' ? ['Due today', 'warn'] : s.state === 'overdue' ? ['Overdue', 'bad'] : rate >= need ? ['On pace', 'good'] : ['Behind', 'warn'];
      var el = E('article', 'chase'); el.setAttribute('data-chase', g.id); if (i >= 3 && !chaseOpen) el.hidden = true;
      var h = E('div', 'ch-h'); h.appendChild(E('h3', '', g.name)); h.appendChild(E('span', 'st ' + status[1], status[0])); el.appendChild(h);
      var grid = E('div', 'ch-c'), cell = function (k, v, cls) { var c = E('div', 'cell' + (cls ? ' ' + cls : '')); c.appendChild(E('span', 'c-k', k)); var f = E('span', 'c-v'); fig(f, v); c.appendChild(f); grid.appendChild(c); };
      cell('Target', inr(g.targetPaise)); cell('Saved', inr(s.savedPaise)); cell('To go', inr(s.neededPaise), s.neededPaise ? '' : 'good');
      if (s.state !== 'reached') {
        cell('You put aside a day', inr(rupees(rate)), rate < need ? 'warn' : '');
        cell('At that pace, done', rate > 0 ? etaText(Math.ceil(s.neededPaise / rate)) : 'Not moving', 'wide' + (rate > 0 ? '' : ' warn'));
      }
      el.appendChild(grid);
      var pd = E('div', 'pdots'), lit = Math.floor(s.pctExact / 5);
      pd.setAttribute('role', 'progressbar'); pd.setAttribute('aria-valuemin', '0'); pd.setAttribute('aria-valuemax', '100'); pd.setAttribute('aria-valuenow', String(s.pct)); pd.setAttribute('aria-label', g.name + ': ' + s.pct + '% saved');
      for (var k = 0; k < 20; k++) pd.appendChild(E('span', k < lit ? 'on' : ''));
      el.appendChild(pd);
      var a = byId['goal-' + g.id]; if (a) { var ul = E('ul', 'alerts'); el.appendChild(ul); P.alertList(ul, [a], st, t, { plain: true }); }
      box.appendChild(el);
    });
    var m = $('chase-more'), extra = sts.length - 3; m.hidden = extra <= 0;
    m.textContent = chaseOpen ? 'Show fewer goals' : 'Show ' + extra + ' more ' + K.plural(extra, 'goal', 'goals');
  }

  // ---------- messages: everything else worth knowing ----------
  function renderMsgs(st, t) {
    var has = st.entries.length > 0, list = C.buildAlerts(st, t).filter(function (x) { return x.id.indexOf('goal-') !== 0 && x.id !== 'negative' && x.id !== 'budget' && (has || x.id !== 'inactive'); });
    list = list.filter(function (x) { return x.level === 'warn'; }).concat(list.filter(function (x) { return x.level !== 'warn'; }));
    $('msg-box').hidden = !list.length;
    var folded = P.alertList($('msgs'), list, st, t, { plain: true, detail: true, max: 3, open: msgOpen });
    var m = $('msg-more'); m.hidden = list.length <= 3;
    m.textContent = msgOpen ? 'Fewer messages' : folded + ' more ' + K.plural(folded, 'message', 'messages');
  }

  // a figure never wraps or spills: long amounts shrink to fit their cell
  function fitCells() { document.querySelectorAll('#s-board .c-v').forEach(function (el) { P.fit(el, el.classList.contains('big') ? 24 : 14); }); }

  function render(k) {
    var st = k.state(), t = k.today(); board = count(st, t);
    renderMain(st, t); renderDays(st, t); renderChases(st, t); renderMsgs(st, t); fitCells();
    P.goals(st, t); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: 'Scoreboard', home: 'board', feedTab: 'history', goalsTab: 'goals', statsTab: 'stats',
    tabs: { board: 'Board', history: 'History', goals: 'Goals', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      $('month').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) pick(b.getAttribute('data-k')); });
      $('chase-more').addEventListener('click', function () { chaseOpen = !chaseOpen; render(K); });
      $('msg-more').addEventListener('click', function () { msgOpen = !msgOpen; render(K); });
      $('btn-first').addEventListener('click', function () { K.openEntry(null); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { fitCells(); renderDays(K.state(), K.today()); }, 120); });
    },
    onShow: function (tab) { if (tab === 'board' && K) setTimeout(function () { fitCells(); renderDays(K.state(), K.today()); }, 0); },
    render: render
  });
})();
