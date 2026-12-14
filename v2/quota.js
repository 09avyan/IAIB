/* Quota (v2): pocket money is a pack that has to last until the next one.
   The pack starts on the day the last pocket money came in and runs until the next is due (the usual gap between
   pocket-money entries; 30 days until there are two). Whatever is left of the pack is shared over the days still to
   go, so each day gets a share; spend less today and the days after it get more. Money in hand that is not part of
   this pack (left over from earlier ones) is "rolled over" and is never counted in the daily share.
   With no pocket money logged at all, the calendar month is the pack. */
(function () {
  'use strict';
  var K, C, $, E, S, inr, P, catPeriod = 'month';

  function rupees(p) { return Math.floor(Math.max(0, p) / 100) * 100; }   // a share is whole rupees, rounded down
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }

  // ---------- the pack ----------
  function pack(st, t) {
    var pk = st.entries.filter(function (e) { return e.type === 'in' && e.category === 'pocket' && e.date <= t; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var o = { kind: pk.length ? 'pocket' : 'month' };
    if (pk.length) {
      var gaps = [];
      for (var i = 1; i < pk.length; i++) { var g = C.daysBetween(pk[i - 1].date, pk[i].date); if (g >= 5) gaps.push(g); }
      o.gap = gaps.length ? median(gaps) : 30; o.guessed = !gaps.length;
      o.start = pk[pk.length - 1].date; o.due = C.addDays(o.start, o.gap);
    } else {
      var r = C.monthRange(t, 0); o.start = r.from; o.due = C.addDays(r.to, 1); o.gap = C.daysBetween(o.start, o.due);
    }
    o.late = C.daysBetween(o.due, t);                       // > 0: the next pocket money is overdue; 0: due today
    o.daysLeft = Math.max(1, C.daysBetween(t, o.due));       // today up to the day before it is due
    o.day = C.daysBetween(o.start, t) + 1;
    o.len = Math.max(o.gap, o.day);
    // money in, spent and saved since the pack began, day by day
    var days = {}, inP = 0, spent = 0, saved = 0, spentToday = 0;
    st.entries.forEach(function (e) {
      if (e.date < o.start || e.date > t) return;
      var d = days[e.date] || (days[e.date] = { inn: 0, spent: 0, saved: 0 });
      if (e.type === 'in') { inP += e.amountPaise; d.inn += e.amountPaise; }
      else if (C.isSaving(e)) { saved += e.amountPaise; d.saved += e.amountPaise; }
      else { spent += e.amountPaise; d.spent += e.amountPaise; if (e.date === t) spentToday += e.amountPaise; }
    });
    o.inPaise = inP; o.spentPaise = spent; o.savedPaise = saved; o.spentToday = spentToday;
    o.rest = inP - spent - saved;                             // what is left of this pack now
    o.hand = C.totals(st.entries).balancePaise;
    o.rolled = o.hand - o.rest;                               // in hand but from earlier packs
    o.share = rupees(o.rest + spentToday) / o.daysLeft;       // today's share, fixed for the whole day
    o.share = Math.floor(o.share / 100) * 100;
    o.left = o.share - spentToday;
    // each day so far: its share (worked out the same way on that morning) and what was spent
    var run = { inn: 0, spent: 0, saved: 0 }; o.hist = [];
    for (var d = o.start; d <= t; d = C.addDays(d, 1)) {
      var x = days[d] || { inn: 0, spent: 0, saved: 0 };
      run.inn += x.inn; run.saved += x.saved;
      var base = run.inn - run.spent - run.saved, dl = Math.max(1, C.daysBetween(d, o.due));
      o.hist.push({ date: d, share: Math.floor(rupees(base) / dl / 100) * 100, used: x.spent });
      run.spent += x.spent;
    }
    return o;
  }

  // ---------- Today ----------
  function printed(el, text, over) { el.textContent = text; el.className = 'q-v' + (over ? ' over' : ''); }
  function renderToday(st, t) {
    var has = st.entries.length > 0, o = pack(st, t);
    $('first').hidden = has; $('t-main').hidden = !has;
    $('bal').textContent = inr(o.hand);
    if (!has) return o;
    var due = K.shortDay(o.due);
    $('q-pack').textContent = o.kind === 'month'
      ? 'No pocket money logged, so the pack is ' + K.MONTH[C.parseISO(t).getMonth()] + '. Day ' + o.day + ' of ' + o.gap + '.'
      : o.late > 0 ? 'Pocket money was due ' + due + '. Today’s share stretches what is left over one more day.'
      : o.late === 0 ? 'Pocket money is due today.'
      : 'Day ' + o.day + ' of ' + o.gap + '. Next pocket money ' + (o.guessed ? 'in about a month' : 'due about ' + due) + '.';
    var over = o.left < 0;
    printed($('q-left'), (over ? '−' : '') + inr(Math.abs(o.left)), over);
    $('q-k').textContent = over ? 'Over today’s share by' : 'Left to spend today';
    $('q-of').textContent = over
      ? 'Today’s share was ' + inr(o.share) + '. The days still to come share what is left, so each gets a little less.'
      : o.spentToday ? inr(o.spentToday) + ' spent of today’s ' + inr(o.share) + '. A new share at midnight.'
      : 'Nothing spent yet today. A new share at midnight.';
    P.fit($('q-left'), 40);
    $('pack-r').textContent = o.daysLeft + ' ' + K.plural(o.daysLeft, 'day', 'days') + ' to go';
    strip(o, t);
    // what is in hand, split into this pack and what rolled over from earlier ones
    var eq = $('eq'); K.clear(eq);
    if (o.rolled) {
      eq.appendChild(document.createTextNode(' = this pack ')); eq.appendChild(E('b', '', inr(o.rest)));
      eq.appendChild(document.createTextNode(' + rolled over ')); eq.appendChild(E('b', '', inr(o.rolled)));
      eq.appendChild(document.createTextNode('. Only this pack is shared out over the days; rolled-over money stays put.'));
    } else eq.appendChild(document.createTextNode(', all of it from this pack.'));
    return o;
  }

  // the pack as a strip: one column per day, its share in blue, what was spent in pink over it
  function strip(o, t) {
    var box = $('strip'), W = Math.round(box.clientWidth) || 340, H = 92, n = o.len, cw = W / n, top = 6, base = H - 22;
    var peak = Math.max.apply(null, o.hist.map(function (x) { return Math.max(x.share, x.used); }).concat([o.share, 100]));
    var y = function (p) { return base - (base - top) * Math.min(1, p / peak); };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img',
      'aria-label': 'This pack, day by day: ' + o.hist.filter(function (x) { return x.used > x.share; }).length + ' of ' + o.hist.length + ' days went over their share. ' + o.daysLeft + ' days to go.' });
    var g = S('g', { class: 'ink' }); s.appendChild(g);
    for (var i = 0; i < n; i++) {
      var d = C.addDays(o.start, i), h = o.hist[i], x = i * cw + 1, w = Math.max(1.5, cw - 2);
      if (h) {
        if (h.share) g.appendChild(S('rect', { x: x, y: y(h.share), width: w, height: base - y(h.share), class: 'q' }));
        // spent, in the accent up to the day's share; only what went over it is red
        var ok = Math.min(h.used, h.share || h.used);
        if (h.used) g.appendChild(S('rect', { x: x, y: y(ok), width: w, height: base - y(ok), class: 'u' }));
        if (h.used > h.share && h.share) g.appendChild(S('rect', { x: x, y: y(h.used), width: w, height: y(h.share) - y(h.used), class: 'u over' }));
        var hit = S('rect', { x: i * cw, y: 0, width: cw, height: base, class: 'hit' + (d === t ? ' now' : '') });
        hit.addEventListener('click', (function (dd) { return function () { K.showHistory({ from: dd, to: dd }); }; })(d));
        s.appendChild(hit);
      } else s.appendChild(S('rect', { x: x + .5, y: y(o.share) + .5, width: Math.max(.5, w - 1), height: Math.max(0, base - y(o.share) - 1), class: 'f' }));
    }
    s.appendChild(S('line', { x1: 0, x2: W, y1: base + .5, y2: base + .5, class: 'base' }));
    var ti = C.daysBetween(o.start, t);
    s.appendChild(S('rect', { x: ti * cw, y: base + 3, width: cw, height: 3, class: 'now-m' }));
    var lb = function (tx, at, anchor, cls) { var e = S('text', { x: at, y: H - 4, 'text-anchor': anchor, class: cls || '' }); e.textContent = tx; s.appendChild(e); };
    lb(K.dayMonth(o.start), 0, 'start');
    var tx = ti * cw + cw / 2; if (tx > 56 && tx < W - 64) lb('Today', tx, 'middle', 'now');
    lb(o.kind === 'month' ? K.dayMonth(C.addDays(o.due, -1)) : 'Due ' + K.dayMonth(o.due), W, 'end');
    K.clear(box); box.appendChild(s);
  }

  function renderSoFar(st, t) {
    var ul = $('sofar'), list = st.entries.filter(function (e) { return e.date === t; }).sort(function (a, b) { return b.createdAt - a.createdAt; });
    K.clear(ul);
    if (!list.length) { ul.appendChild(E('li', 'empty', 'Nothing yet today.')); return; }
    list.slice(0, 5).forEach(function (e) {
      var g = e.goalId ? K.goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : C.isSaving(e) ? 'sv' : 'out';
      var li = E('li'), b = E('button', 'sf-r ' + kind); b.type = 'button';
      b.appendChild(E('span', 'sf-n', e.note || (kind === 'sv' ? 'Saved' + (g ? ' for ' + g.name : '') : K.cat(e.category).label)));
      b.appendChild(E('span', 'sf-a', (kind === 'in' ? '+' : '−') + inr(e.amountPaise)));
      b.setAttribute('aria-label', (kind === 'in' ? 'Received ' : kind === 'sv' ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + (e.note ? ', ' + e.note : '') + '. Edit');
      b.addEventListener('click', function () { K.openEntry(e.id); });
      li.appendChild(b); ul.appendChild(li);
    });
    if (list.length > 5) ul.appendChild(E('li', 'more', '+ ' + (list.length - 5) + ' more in History'));
  }

  function render(k) {
    var st = k.state(), t = k.today();
    renderToday(st, t);
    P.alerts(st, t);
    renderSoFar(st, t);
    P.goals(st, t);
    P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: 'Quota', home: 'today', feedTab: 'history', goalsTab: 'saving', statsTab: 'spend',
    tabs: { today: 'Today', history: 'History', saving: 'Saving', spend: 'Spending', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      $('btn-first').addEventListener('click', function () { K.openEntry(null, { type: 'in', category: 'pocket' }); });
      $('sofar-all').addEventListener('click', function () { var t = K.today(); K.showHistory({ from: t, to: t }); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { renderToday(K.state(), K.today()); }, 110); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { P.fit($('q-left'), 40); });
    },
    onShow: function (tab) { if (tab === 'today' && K) setTimeout(function () { renderToday(K.state(), K.today()); }, 0); },
    render: render
  });
})();
