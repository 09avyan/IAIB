/* MoneyWise v4 "Wishlist": the thing you are saving for, as a poster that fills up like a glass.
   The goal's name is set as big as the screen allows; ink rises through the letters as savings grow.
   One sentence says how much to put aside each day; one button puts it aside. Stats, History and the sheets come from js/appkit.js and js/panels.js. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, sel = '', catPeriod = 'month', seen = {};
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
    var box = document.querySelector('#wish .pt'); if (!box || !box.clientWidth) return;
    var W = box.clientWidth, cap = W > 560 ? 230 : 190;
    box.querySelectorAll('.pl').forEach(function (l) { l.style.fontSize = '100px'; l.style.display = 'inline-block'; var w = l.getBoundingClientRect().width || 1; l.style.display = ''; l.style.fontSize = Math.max(28, Math.min(cap, 100 * W / w)).toFixed(1) + 'px'; });
  }

  function renderBalance(st) {
    var tot = C.totals(st.entries), neg = tot.balancePaise < 0, bal = $('bal');
    bal.textContent = (neg ? '−' : '') + inr(Math.abs(tot.balancePaise)); bal.className = 'bal' + (neg ? ' neg' : ''); P.fit(bal, 24);
    $('bal-k').textContent = neg ? 'Overspent' : 'In hand';
    $('hero').setAttribute('aria-label', (neg ? 'Overspent by ' : 'In hand ') + inr(Math.abs(tot.balancePaise)) + '. Open the breakdown');
  }

  function renderWish(st, t) {
    var sts = C.goalStatuses(st, t), box = $('wish'); K.clear(box);
    $('first').hidden = st.entries.length > 0;
    if (!sts.some(function (s) { return s.goal.id === sel; })) sel = sts[0] ? sts[0].goal.id : '';
    var cur = sts.filter(function (s) { return s.goal.id === sel; })[0], idx = sts.indexOf(cur);
    var art = E('article', 'wish' + (cur ? ' ' + cur.state : ' none'));
    if (!cur) {
      var pe = E('div', 'poster none'); pe.appendChild(E('p', 'kick', 'Nothing to save for yet')); var pt0 = E('div', 'pt'); pt0.appendChild(E('span', 'pl', 'Your wish')); pe.appendChild(pt0); art.appendChild(pe);
      var ac0 = E('div', 'acts'); ac0.appendChild(K.btn('Name a wish', 'btn solid grow', function () { K.openGoal(null); })); art.appendChild(ac0);
      box.appendChild(art); requestAnimationFrame(fit); return null;
    }
    var g = cur.goal, pct = cur.pctExact, poster = E('div', 'poster ' + cur.state);
    art.setAttribute('data-goal', g.id);
    poster.appendChild(E('p', 'kick', (cur.state === 'reached' ? 'Got it' : 'Saving for') + (sts.length > 1 ? ' · ' + (idx + 1) + ' of ' + sts.length : '')));
    var pt = E('div', 'pt' + (seen[g.id] || REDUCED.matches ? '' : ' fill')); pt.style.setProperty('--p', pct.toFixed(2) + '%');
    pt.setAttribute('role', 'progressbar'); pt.setAttribute('aria-valuemin', '0'); pt.setAttribute('aria-valuemax', '100'); pt.setAttribute('aria-valuenow', String(Math.round(pct))); pt.setAttribute('aria-label', g.name + ' progress');
    lines(g.name).forEach(function (l) { pt.appendChild(E('span', 'pl', l)); });
    poster.appendChild(pt); seen[g.id] = true;
    var meta = E('p', 'meta'); var amt = E('span', 'm-a'); amt.appendChild(E('b', '', inr(cur.savedPaise))); amt.appendChild(document.createTextNode(' of ' + inr(g.targetPaise)));
    meta.appendChild(amt); meta.appendChild(E('span', 'm-d', 'by ' + K.shortDay(g.deadline))); poster.appendChild(meta);
    art.appendChild(poster);

    var acts = E('div', 'acts');
    if (cur.state === 'reached') acts.appendChild(K.btn('Pick the next wish', 'btn solid grow', function () { K.openGoal(null); }));
    else acts.appendChild(K.btn('Save today', 'btn solid grow', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); if (cur.perDayRupees) $('f-amount').value = String(cur.perDayRupees); }, 'Add savings to ' + g.name));
    acts.appendChild(K.btn('Edit', 'btn', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
    art.appendChild(acts);
    // enough in hand already? say so, once, without repeating the balance
    var hand = C.totals(st.entries).balancePaise;
    if (cur.state !== 'reached' && cur.neededPaise > 0 && hand >= cur.neededPaise) {
      var fin = E('p', 'fin'); fin.appendChild(document.createTextNode('You already have enough in hand to finish this. '));
      fin.appendChild(K.btn('Save the last ' + inr(cur.neededPaise), 'tl', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); $('f-amount').value = String(cur.neededPaise / 100); }));
      art.appendChild(fin);
    }
    box.appendChild(art);
    requestAnimationFrame(fit);
    return cur;
  }

  // ---------- pace: what is saved, where the recent pace leads, what the goal needs ----------
  function deposits(st, id) { return st.entries.filter(function (e) { return C.isSaving(e) && e.goalId === id; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt; }); }
  function renderPace(st, t, cur) {
    var box = $('pace-box'); box.hidden = !cur || cur.state !== 'active';
    if (box.hidden) return;
    var g = cur.goal, deps = deposits(st, g.id), end = g.deadline > t ? g.deadline : t;
    var start = deps.length && deps[0].date < C.addDays(t, -14) ? deps[0].date : C.addDays(t, -14), span = Math.max(1, C.daysBetween(start, end));
    var w30 = C.lastNDays(30, t), last30 = deps.filter(function (e) { return C.inRange(e.date, w30.from, w30.to); }).reduce(function (a, e) { return a + e.amountPaise; }, 0);
    var rate = last30 / 30, proj = cur.daysLeft > 0 ? cur.savedPaise + Math.round(rate * cur.daysLeft) : cur.savedPaise;
    var c = $('pace'), W = Math.round(c.clientWidth) || 340, H = 150, top = 14, base = H - 26, top2 = Math.max(g.targetPaise, proj);
    var x = function (d) { return (C.daysBetween(start, d) / span * (W - 2) + 1).toFixed(1); }, y = function (p) { return (base - (base - top) * p / top2).toFixed(1); };
    var s = K.S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img' });
    // the target, the line that reaches it, and the saved steps up to today
    s.appendChild(K.S('line', { x1: 0, x2: W, y1: y(g.targetPaise), y2: y(g.targetPaise), class: 'tgt' }));
    s.appendChild(K.S('line', { x1: 0, x2: W, y1: base, y2: base, class: 'axis' }));
    var cum = 0, d = 'M' + x(start) + ' ' + y(0);
    deps.filter(function (e) { return e.date <= t; }).forEach(function (e) { d += 'H' + x(e.date) + 'V' + y(cum += e.amountPaise); });
    d += 'H' + x(t);
    s.appendChild(K.S('path', { d: d + 'V' + y(0) + 'Z', class: 'area' }));
    s.appendChild(K.S('path', { d: d, class: 'saved' }));
    if (cur.daysLeft > 0) {
      s.appendChild(K.S('line', { x1: x(t), y1: y(cur.savedPaise), x2: x(g.deadline), y2: y(g.targetPaise), class: 'need' }));
      s.appendChild(K.S('line', { x1: x(t), y1: y(cur.savedPaise), x2: x(g.deadline), y2: y(proj), class: 'proj' }));
    }
    s.appendChild(K.S('circle', { cx: x(t), cy: y(cur.savedPaise), r: 4.5, class: 'now' }));
    var lb = function (tx, at, cls, anchor, yy) { var e = K.S('text', { x: at, y: yy, 'text-anchor': anchor, class: cls || '' }); e.textContent = tx; s.appendChild(e); };
    lb(K.dayMonth(start), 0, '', 'start', H - 6); lb(K.dayMonth(end), W, '', 'end', H - 6);
    lb('Goal', 0, 'g', 'start', +y(g.targetPaise) - 6);
    var tx = +x(t); lb('Today', tx < 56 ? tx + 8 : tx - 8, 'now', tx < 56 ? 'start' : 'end', +y(cur.savedPaise) - 10);
    var say, done;
    var per = Math.round(rate / 100);
    if (!last30) say = 'Nothing saved for it in the last 30 days.';
    else {
      done = C.addDays(t, Math.ceil(cur.neededPaise / rate)); var gap = C.daysBetween(done, g.deadline);
      say = 'Lately you save about ' + (per >= 1 ? inr(per * 100) : 'less than ₹1') + ' a day for it. At that rate it is done by ' + K.shortDay(done) +
        (gap > 0 ? ', ' + gap + ' ' + K.plural(gap, 'day', 'days') + ' early.' : gap < 0 ? ', ' + -gap + ' ' + K.plural(-gap, 'day', 'days') + ' late.' : ', right on time.');
    }
    $('pace-s').textContent = say;
    s.setAttribute('aria-label', 'Savings for ' + g.name + ' over time. ' + say);
    K.clear(c); c.appendChild(s);
  }

  function renderLog(st, cur) {
    var box = $('log-box'), ul = $('deps'); box.hidden = !cur; K.clear(ul); if (!cur) return;
    var deps = deposits(st, cur.goal.id).reverse();
    $('log-n').textContent = deps.length ? deps.length + ' ' + K.plural(deps.length, 'time', 'times') : '';
    if (!deps.length) ul.appendChild(E('li', 'empty', 'Nothing saved for it yet.'));
    deps.slice(0, 5).forEach(function (e) {
      var li = E('li'), b = E('button', 'dep'); b.type = 'button';
      b.setAttribute('aria-label', 'Saved ' + inr(e.amountPaise) + ' on ' + K.shortDay(e.date) + (e.note ? ', ' + e.note : '') + '. Edit');
      b.appendChild(E('span', 'dp-d', K.dayMonth(e.date))); b.appendChild(E('span', 'dp-n', e.note || ''));
      b.appendChild(E('span', 'dp-a', inr(e.amountPaise)));
      b.addEventListener('click', function () { K.openEntry(e.id); }); li.appendChild(b); ul.appendChild(li);
    });
    if (deps.length > 5) { var li = E('li'); li.appendChild(K.btn('All ' + deps.length + ' in History', 'tl', function () { K.showHistory({ category: 'savings', type: 'out' }); })); ul.appendChild(li); }
  }

  function renderOthers(st, t, cur) {
    var sts = C.goalStatuses(st, t).filter(function (s) { return !cur || s.goal.id !== cur.goal.id; }), ul = $('others'); K.clear(ul);
    $('also-box').hidden = !sts.length;
    sts.forEach(function (s) {
      var li = E('li'), b = E('button', 'oth'); b.type = 'button';
      b.setAttribute('aria-label', s.goal.name + ', ' + inr(s.savedPaise) + ' of ' + inr(s.goal.targetPaise) + '. Show it');
      var top = E('span', 'o-h'); top.appendChild(E('b', 'o-n', s.goal.name)); top.appendChild(E('span', 'o-p', s.state === 'reached' ? 'Got it' : s.perDayRupees ? inr(s.perDayRupees * 100) + ' a day' : s.state === 'due' ? 'Due today' : 'Date passed'));
      b.appendChild(top); b.appendChild(P.meter(s.pctExact, s.goal.name + ' progress'));
      b.addEventListener('click', function () { sel = s.goal.id; render(K); window.scrollTo({ top: 0, behavior: REDUCED.matches ? 'auto' : 'smooth' }); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // the selected wish's alert leads under the poster; everything else that is not about another wish goes to Worth knowing
  function renderAlerts(st, t, cur) {
    var all = C.buildAlerts(st, t).filter(function (x) { return x.id !== 'week' && x.id !== 'goal-none'; });
    var mine = all.filter(function (x) { return cur && x.id === 'goal-' + cur.goal.id; });
    // the balance already says "Overspent" with the amount, so its alert would only repeat it
    var rest = all.filter(function (x) { return x.id.indexOf('goal-') !== 0 && x.id !== 'negative'; });
    rest = rest.filter(function (x) { return x.level === 'warn'; }).concat(rest.filter(function (x) { return x.level !== 'warn'; }));
    P.alertList($('lead'), mine, st, t, { plain: true, first: mine[0] ? mine[0].id : '' });
    P.alertList($('notes'), rest, st, t, { detail: true });
    $('notes-box').hidden = !rest.length;
  }

  function render(k) {
    var st = k.state(), t = k.today();
    renderBalance(st); var cur = renderWish(st, t);
    renderAlerts(st, t, cur); renderPace(st, t, cur); renderLog(st, cur); renderOthers(st, t, cur);
    P.goals(st, t); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: '', home: 'wish', feedTab: 'history', goalsTab: 'wish', statsTab: 'stats',
    tabs: { wish: 'Wishlist', history: 'History', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { fit(); P.fit($('bal'), 24); var st = K.state(), t = K.today(); renderPace(st, t, C.goalStatuses(st, t).filter(function (x) { return x.goal.id === sel; })[0]); }, 100); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    },
    onShow: function (tab) { if (tab === 'wish') setTimeout(function () { fit(); P.fit($('bal'), 24); var st = K.state(), t = K.today(); renderPace(st, t, C.goalStatuses(st, t).filter(function (x) { return x.goal.id === sel; })[0]); }, 0); },
    render: render
  });
})();
