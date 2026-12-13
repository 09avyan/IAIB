/* MoneyWise v4 "Wishlist": every thing you are saving for is a poster that fills up like a glass.
   Each wish's name is set as big as the screen allows; ink rises through the letters as savings grow. Under the name,
   its numbers in a row (target, saved, to go, by when), one sentence on what to put aside each day, and, while it is
   running, a small chart of the pace. Up to three posters show; the rest fold away.
   Stats, History and the sheets come from js/appkit.js and js/panels.js. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, catPeriod = 'month', seen = {}, moreOpen = false, SHOW = 3;
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

  // split a name into 1-4 lines of roughly equal length, never breaking a word
  function lines(name) {
    var w = name.toUpperCase().split(/\s+/).filter(Boolean), total = w.join(' ').length, n = Math.max(1, Math.min(4, Math.ceil(total / 11)));
    if (w.length <= 1 || n === 1) return [w.join(' ')];
    var out = [], cur = '', target = total / n;
    w.forEach(function (x) { if (cur && (cur + ' ' + x).length > target * 1.15 && out.length < n - 1) { out.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x; });
    out.push(cur); return out;
  }
  // set each line so it spans the poster's width (poster type: every line justified)
  function fit() {
    document.querySelectorAll('#wishes .pt').forEach(function (box) {
      if (!box.clientWidth) return;
      var W = box.clientWidth, cap = W > 560 ? 200 : 170;
      box.querySelectorAll('.pl').forEach(function (l) { l.style.fontSize = '100px'; l.style.display = 'inline-block'; var w = l.getBoundingClientRect().width || 1; l.style.display = ''; l.style.fontSize = Math.max(28, Math.min(cap, 100 * W / w)).toFixed(1) + 'px'; });
    });
  }
  // a date short enough for a spec cell; the year only when it is more than ten months off (the full date is in the cell's label)
  function short(iso, t) { var d = C.parseISO(iso), far = Math.abs(C.daysBetween(t, iso)) > 300; return far ? K.MON[d.getMonth()] + ' ' + d.getFullYear() : d.getDate() + ' ' + K.MON[d.getMonth()]; }
  function saveFor(g, amount) { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); if (amount) $('f-amount').value = String(amount); }

  function renderBalance(st) {
    var tot = C.totals(st.entries), neg = tot.balancePaise < 0, bal = $('bal');
    bal.textContent = (neg ? '−' : '') + inr(Math.abs(tot.balancePaise)); bal.className = 'bal' + (neg ? ' neg' : ''); P.fit(bal, 24);
    $('bal-k').textContent = neg ? 'Overspent' : 'In hand';
    $('hero').setAttribute('aria-label', (neg ? 'Overspent by ' : 'In hand ') + inr(Math.abs(tot.balancePaise)) + '. Open the breakdown');
  }

  // with two or more wishes: what they add up to, and what they need a day together
  function renderSum(sts) {
    var box = $('sum'), open = sts.filter(function (s) { return s.state !== 'reached'; }); K.clear(box);
    box.hidden = sts.length < 2; if (box.hidden) return;
    var saved = 0, target = 0, day = 0;
    sts.forEach(function (s) { saved += s.savedPaise; target += s.goal.targetPaise; day += s.perDayRupees ? s.perDayRupees * 100 : 0; });
    var item = function (k, v, sub) { var d = E('div'); d.appendChild(E('dt', '', k)); var dd = E('dd'); dd.appendChild(E('b', '', v)); if (sub) dd.appendChild(document.createTextNode(' ' + sub)); d.appendChild(dd); box.appendChild(d); };
    item('Wishes', String(sts.length), open.length < sts.length ? '(' + (sts.length - open.length) + ' done)' : '');
    item('Saved', inr(saved), 'of ' + inr(target));
    if (day) item('Needed a day', inr(day), 'for all');
  }

  // ---------- one poster per wish ----------
  function poster(st, t, s, i, n, alerts) {
    var g = s.goal, pct = s.pctExact, art = E('article', 'wish ' + s.state);
    art.setAttribute('data-goal', g.id);
    if (i >= SHOW && !moreOpen) art.hidden = true;
    var pe = E('div', 'poster ' + s.state);
    var kick = E('p', 'kick'); kick.appendChild(E('span', '', s.state === 'reached' ? 'Got it' : s.state === 'due' ? 'Due today' : s.state === 'overdue' ? 'Date passed' : 'Saving for'));
    if (n > 1) kick.appendChild(E('span', 'k-n', (i + 1) + ' of ' + n)); pe.appendChild(kick);
    var pt = E('div', 'pt' + (seen[g.id] || REDUCED.matches ? '' : ' fill')); pt.style.setProperty('--p', pct.toFixed(2) + '%');
    pt.setAttribute('role', 'progressbar'); pt.setAttribute('aria-valuemin', '0'); pt.setAttribute('aria-valuemax', '100'); pt.setAttribute('aria-valuenow', String(Math.round(pct))); pt.setAttribute('aria-label', g.name + ' progress');
    lines(g.name).forEach(function (l) { pt.appendChild(E('span', 'pl', l)); });
    pe.appendChild(pt); seen[g.id] = true;
    // its numbers, side by side
    var spec = E('dl', 'spec');
    [['Target', inr(g.targetPaise)], ['Saved', inr(s.savedPaise)], ['To go', s.neededPaise ? inr(s.neededPaise) : 'Nothing'], ['By', short(g.deadline, t)]].forEach(function (x) {
      var d = E('div'); d.appendChild(E('dt', '', x[0])); var dd = E('dd', '', x[1]); if (x[0] === 'By') dd.title = K.shortDay(g.deadline); d.appendChild(dd); spec.appendChild(d);
    });
    pe.appendChild(spec);
    art.appendChild(pe);

    var acts = E('div', 'acts');
    if (s.state === 'reached') acts.appendChild(K.btn('Pick the next wish', 'btn solid grow', function () { K.openGoal(null); }));
    else acts.appendChild(K.btn('Save today', 'btn solid grow', function () { saveFor(g, s.perDayRupees); }, 'Add savings to ' + g.name));
    acts.appendChild(K.btn('Edit', 'btn', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
    art.appendChild(acts);
    // enough in hand already? say so, without repeating the balance
    var hand = C.totals(st.entries).balancePaise;
    if (s.state !== 'reached' && s.neededPaise > 0 && hand >= s.neededPaise) {
      var fin = E('p', 'fin'); fin.appendChild(document.createTextNode('You already have enough in hand to finish this. '));
      fin.appendChild(K.btn('Save the last ' + inr(s.neededPaise), 'tl', function () { saveFor(g, s.neededPaise / 100); }));
      art.appendChild(fin);
    }
    var a = alerts.filter(function (x) { return x.id === 'goal-' + g.id; });
    if (a.length) { var ul = E('ul', 'alerts lead'); art.appendChild(ul); P.alertList(ul, a, st, t, { plain: true }); }
    if (s.state === 'active') art.appendChild(pace(st, t, s, i === 0));
    return art;
  }

  // ---------- pace: what is saved, where the recent pace leads, what the wish needs ----------
  function deposits(st, id) { return st.entries.filter(function (e) { return C.isSaving(e) && (!id || e.goalId === id); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt; }); }
  function pace(st, t, cur, key) {
    var wrap = E('section', 'pace'), c = E('div', 'pace-c'), sentence = E('p', 'pace-s');
    wrap.setAttribute('aria-label', 'Pace for ' + cur.goal.name);
    wrap.appendChild(c); wrap.appendChild(sentence);
    if (key) { var k = E('p', 'pace-k'); k.setAttribute('aria-hidden', 'true'); [['k-s', 'Saved'], ['k-p', 'Your recent pace'], ['k-n', 'What it needs']].forEach(function (x) { k.appendChild(E('span', x[0], x[1])); }); wrap.appendChild(k); }
    var g = cur.goal, deps = deposits(st, g.id), w30 = C.lastNDays(30, t), last30 = deps.filter(function (e) { return C.inRange(e.date, w30.from, w30.to); }).reduce(function (a, e) { return a + e.amountPaise; }, 0);
    var rate = last30 / 30, per = Math.round(rate / 100), say;
    if (!last30) say = 'Nothing saved for it in the last 30 days.';
    else {
      var done = C.addDays(t, Math.ceil(cur.neededPaise / rate)), gap = C.daysBetween(done, g.deadline);
      say = 'Lately you save about ' + (per >= 1 ? inr(per * 100) : 'less than ₹1') + ' a day for it. At that rate it is done by ' + K.shortDay(done) +
        (gap > 0 ? ', ' + gap + ' ' + K.plural(gap, 'day', 'days') + ' early.' : gap < 0 ? ', ' + -gap + ' ' + K.plural(-gap, 'day', 'days') + ' late.' : ', right on time.');
    }
    sentence.textContent = say;
    c.chart = { st: st, t: t, cur: cur, deps: deps, rate: rate, say: say };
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
    $('first').hidden = st.entries.length > 0;
    renderSum(sts);
    if (!sts.length) {
      var art = E('article', 'wish none'), pe = E('div', 'poster none'); pe.appendChild(E('p', 'kick', 'Nothing to save for yet'));
      var pt0 = E('div', 'pt'); pt0.appendChild(E('span', 'pl', 'Your wish')); pe.appendChild(pt0); art.appendChild(pe);
      var ac0 = E('div', 'acts'); ac0.appendChild(K.btn('Name a wish', 'btn solid grow', function () { K.openGoal(null); })); art.appendChild(ac0);
      var none = alerts.filter(function (x) { return x.id === 'goal-none'; }); if (none.length) { var ul = E('ul', 'alerts lead'); art.appendChild(ul); P.alertList(ul, none, st, t, { plain: true }); }
      box.appendChild(art);
    } else sts.forEach(function (s, i) { box.appendChild(poster(st, t, s, i, sts.length, alerts)); });
    var m = $('wish-more'), extra = sts.length - SHOW; m.hidden = extra <= 0;
    m.textContent = moreOpen ? 'Show fewer wishes' : 'Show ' + extra + ' more ' + K.plural(extra, 'wish', 'wishes');
    requestAnimationFrame(function () { fit(); drawAll(); });
  }

  // every amount put aside, for any wish, newest first
  function renderLog(st) {
    var deps = deposits(st).reverse(), box = $('log-box'), ul = $('deps'); K.clear(ul);
    box.hidden = !st.goals.length; if (box.hidden) return;
    var many = st.goals.length > 1;
    $('log-n').textContent = deps.length ? deps.length + ' ' + K.plural(deps.length, 'time', 'times') : '';
    if (!deps.length) ul.appendChild(E('li', 'empty', 'Nothing saved yet.'));
    deps.slice(0, 5).forEach(function (e) {
      var g = K.goalOf(e.goalId), name = g ? g.name : 'A deleted wish', li = E('li'), b = E('button', 'dep'); b.type = 'button';
      b.setAttribute('aria-label', 'Saved ' + inr(e.amountPaise) + ' for ' + name + ' on ' + K.shortDay(e.date) + (e.note ? ', ' + e.note : '') + '. Edit');
      b.appendChild(E('span', 'dp-d', K.dayMonth(e.date)));
      var note = e.note && e.note.toLowerCase().indexOf(name.toLowerCase()) < 0 ? e.note : '';
      b.appendChild(E('span', 'dp-n', many ? name + (note ? ' · ' + note : '') : e.note || ''));
      b.appendChild(E('span', 'dp-a', inr(e.amountPaise)));
      b.addEventListener('click', function () { K.openEntry(e.id); }); li.appendChild(b); ul.appendChild(li);
    });
    if (deps.length > 5) { var li = E('li'); li.appendChild(K.btn('All ' + deps.length + ' in History', 'tl', function () { K.showHistory({ category: 'savings', type: 'out' }); })); ul.appendChild(li); }
  }

  // everything that is not about a wish (each wish carries its own line)
  function renderNotes(st, t) {
    // the balance already says "Overspent" with the amount, so its alert would only repeat it
    var rest = C.buildAlerts(st, t).filter(function (x) { return x.id.indexOf('goal-') !== 0 && x.id !== 'week' && x.id !== 'negative'; });
    rest = rest.filter(function (x) { return x.level === 'warn'; }).concat(rest.filter(function (x) { return x.level !== 'warn'; }));
    P.alertList($('notes'), rest, st, t, { detail: true });
    $('notes-box').hidden = !rest.length;
  }

  function render(k) {
    var st = k.state(), t = k.today();
    renderBalance(st); renderWishes(st, t); renderLog(st); renderNotes(st, t);
    P.goals(st, t); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: '', home: 'wish', feedTab: 'history', goalsTab: 'wish', statsTab: 'stats',
    tabs: { wish: 'Wishlist', history: 'History', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      $('wish-more').addEventListener('click', function () { moreOpen = !moreOpen; render(K); });
      $('btn-first').addEventListener('click', function () { K.openEntry(null); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { fit(); drawAll(); P.fit($('bal'), 24); }, 100); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    },
    onShow: function (tab) { if (tab === 'wish') setTimeout(function () { fit(); drawAll(); P.fit($('bal'), 24); }, 0); },
    render: render
  });
})();
