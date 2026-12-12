/* MoneyWise v3 "The Pocket Times": your money as today's paper.
   The headline is what matters most right now, in words; the figures sit under it, each printed once.
   Today = headline, figures, brief items, where it went. History, Goals, Trends, Settings as in every MoneyWise view.
   Shared behaviour (state, sheets, history, settings, undo) comes from js/appkit.js. */
(function () {
  'use strict';
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
  var K, C, $, E, S, inr, catPeriod = 'all', lastHead = null, weekDays = null;

  function weekPair(st, t) { var wk = C.lastNDays(7, t); return { wk: wk, now: C.spendBetween(st.entries, wk.from, wk.to), prev: C.spendBetween(st.entries, C.addDays(wk.from, -7), C.addDays(wk.from, -1)) }; }
  function inPeriod(st, p) { var r = K.range(p); return r ? st.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : st.entries; }
  function meter(pct, label, cls) {
    var m = E('div', 'meter' + (cls ? ' ' + cls : '')), v = Math.max(0, Math.min(pct, 100)), f = E('span');
    m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(Math.round(v))); m.setAttribute('aria-label', label);
    f.style.width = v + '%'; m.appendChild(f); return m;
  }

  // ---------- the headline: words only; the numbers it rests on are printed once, below it ----------
  function share(p) { return p >= 85 ? 'almost all of' : p >= 75 ? 'three quarters of' : p >= 60 ? 'most of' : p >= 48 ? 'half' : 'nearly half'; }
  function lead(st, t) {
    var tot = C.totals(st.entries), sts = C.goalStatuses(st, t), cats = C.spendByCategory(st.entries).list, top = cats[0], wp = weekPair(st, t);
    var B = st.budget ? st.budget.monthlyPaise : 0, first = function (k) { return sts.filter(function (s) { return s.state === k; })[0]; };
    if (!st.entries.length) return { h: 'A blank page', d: 'Add your pocket money or something you bought, and today’s page writes itself.' };
    if (tot.balancePaise < 0) return { h: 'You’ve spent more than you’ve got', d: 'Add any money you got but haven’t recorded yet, or hold off until your next pocket money.', id: 'negative' };
    if (B && C.monthSpend(st.entries, t) > B) { var dl = C.daysBetween(t, C.monthRange(t, 0).to) + 1; return { h: 'You’ve gone over your ' + C.monthLabel(t) + ' budget', d: dl + ' ' + K.plural(dl, 'day', 'days') + ' of ' + C.monthLabel(t) + ' left. A few no-spend days will stop it growing.', id: 'budget' }; }
    var o = first('overdue'); if (o) return { h: o.goal.name + ' is past its date, ' + inr(o.neededPaise) + ' short', d: 'Edit the goal and pick a new date for a fresh daily amount.', id: 'goal-' + o.goal.id };
    var du = first('due'); if (du) return { h: 'Last day for ' + du.goal.name + ', ' + inr(du.neededPaise) + ' to go', d: 'Add what you can today, or move the date if it can wait.', id: 'goal-' + du.goal.id };
    if (cats.length > 1 && top.pct >= 40) { // with one category, a share is not news
      var tip = C.coachTips(st, t).filter(function (x) { return x.indexOf('Trimming ') === 0; })[0];
      return { h: top.label + (top.plural ? ' are ' : ' is ') + share(top.pct) + ' your spending', d: tip ? K.dash(tip) : 'Small cuts here go furthest.', id: 'share' };
    }
    if (wp.prev && wp.now > wp.prev) {
      var wt = C.spendByCategory(inPeriod(st, 'week')).list[0];
      return { h: 'Spending is up ' + inr(wp.now - wp.prev) + ' on last week', d: wt ? 'Most of it went on ' + wt.label.toLowerCase() + '.' : 'Trends has each day.', id: 'week' };
    }
    var a = first('active'); if (a) return { h: a.goal.name + ' needs ' + inr(a.perDayRupees * 100) + ' a day', d: a.daysLeft + ' ' + K.plural(a.daysLeft, 'day', 'days') + ' left, until ' + K.shortDay(a.goal.deadline) + '.', id: 'goal-' + a.goal.id };
    return { h: 'A quiet day for your money', d: 'Nothing needs you today.' };
  }

  // ---------- Today ----------
  function renderToday(st, t, animate) {
    var d = C.parseISO(t), tot = C.totals(st.entries), neg = tot.balancePaise < 0;
    $('dateline').textContent = K.DAY[d.getDay()] + ' ' + d.getDate() + ' ' + K.MONTH[d.getMonth()] + ' ' + d.getFullYear();

    var L = lead(st, t), h = $('h-today');
    if (h.textContent !== L.h) {
      h.textContent = L.h;
      if (animate && lastHead !== null && !REDUCED.matches) { h.classList.remove('reink'); void h.offsetWidth; h.classList.add('reink'); }
    }
    lastHead = L.h; $('deck').textContent = L.d;

    // figures: money in hand (and what it is made of), then the month's budget
    var fh = $('fig-hand'); K.clear(fh);
    fh.appendChild(E('span', 'fk', neg ? 'Overspent' : 'In hand'));
    fh.appendChild(E('span', 'fv' + (neg ? ' neg' : ''), inr(Math.abs(tot.balancePaise))));
    if (st.entries.length) fh.appendChild(E('span', 'fs', inr(tot.inPaise) + ' in · ' + inr(tot.spentPaise) + ' spent · ' + inr(tot.savedPaise) + ' saved'));
    var fb = $('fig-budget'); K.clear(fb); fb.className = 'fig';
    if (st.budget) {
      var B = st.budget.monthlyPaise, used = C.monthSpend(st.entries, t), pct = used * 100 / B, over = used > B;
      fb.setAttribute('aria-label', C.monthLabel(t) + ' budget: ' + (over ? inr(used - B) + ' over' : inr(B - used) + ' left') + ' of ' + inr(B) + '. Change it in Settings');
      fb.appendChild(E('span', 'fk', C.monthLabel(t) + ' budget'));
      fb.appendChild(E('span', 'fv' + (over ? ' neg' : ''), over ? inr(used - B) + ' over' : inr(B - used) + ' left'));
      fb.appendChild(meter(pct, 'Budget used in ' + C.monthLabel(t), over || pct >= 80 ? 'warn' : ''));
      fb.appendChild(E('span', 'fs', inr(used) + ' of ' + inr(B) + ' spent'));
    } else {
      fb.setAttribute('aria-label', 'No monthly budget. Set one in Settings');
      fb.classList.add('off');
      fb.appendChild(E('span', 'fk', 'Budget'));
      fb.appendChild(E('span', 'fv', 'Not set'));
      fb.appendChild(E('span', 'fs', 'Set a monthly limit'));
    }

    // brief items: what needs doing, minus what the headline and the figures already say.
    // The category share is the chart below, and the week's change lives in Trends.
    var skip = { week: 1, budget: 1, negative: 1, share: 1 }; if (L.id) skip[L.id] = 1;
    var ul = $('brief'), seenGoal = false, items = C.buildAlerts(st, t).filter(function (x) {
      if (skip[x.id]) return false;
      if (x.id.indexOf('goal-') === 0 && x.id !== 'goal-none') { if (seenGoal) return false; seenGoal = true; }   // the nearest goal only; Goals lists the rest
      return true;
    }); K.clear(ul);
    if (!items.length) ul.appendChild(E('li', 'empty', 'Nothing else today.'));
    items.forEach(function (x) { ul.appendChild(briefItem(x)); });

    catChart(st);
  }
  function briefItem(x) {
    var g = K.alertGoal(x), go = null;
    if (g) go = function () { K.nav('goals'); };
    else if (x.id === 'goal-none') go = function () { K.openGoal(null); };
    else if (x.id === 'inactive') go = function () { K.openEntry(null); };
    var li = E('li'), el = E(go ? 'button' : 'div', 'bi ' + x.level);
    if (go) { el.type = 'button'; el.addEventListener('click', go); }
    var tx = E('span', 'bi-t'); tx.appendChild(E('span', 'bi-h', K.dash(x.text)));
    if (g) tx.appendChild(E('span', 'bi-d', g.name));
    el.appendChild(tx);
    if (go) el.appendChild(K.chev());
    li.appendChild(el); return li;
  }
  function catChart(st) {
    var box = $('cat-chart'), sp = C.spendByCategory(inPeriod(st, catPeriod)); K.clear(box);
    document.querySelectorAll('#cat-p button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catPeriod)); });
    if (!sp.list.length) { box.appendChild(E('p', 'empty', catPeriod === 'all' ? 'Nothing spent yet.' : catPeriod === 'week' ? 'Nothing spent in the last 7 days.' : 'Nothing spent this month.')); return; }
    var max = sp.list[0].paise, ul = E('ul', 'cbars'), list = sp.list;
    if (list.length > 5) {   // top four, then everything else on one row that does not open anything
      var rest = list.slice(4), rp = rest.reduce(function (a, x) { return a + x.paise; }, 0), rpc = rest.reduce(function (a, x) { return a + x.pct; }, 0);
      list = list.slice(0, 4).concat([{ category: '', label: 'Everything else', paise: rp, pct: rpc, rest: true }]);
      max = Math.max(max, rp);
    }
    list.forEach(function (x, i) {
      var li = E('li'), b = E(x.rest ? 'div' : 'button', 'cb' + (i ? '' : ' top') + (x.rest ? ' rest' : '')); if (!x.rest) b.type = 'button';
      b.setAttribute('aria-label', x.label + ', ' + inr(x.paise) + ', ' + x.pct + '% of spending' + (x.rest ? '' : '. Show these entries'));
      b.appendChild(E('span', 'cb-l', x.label)); b.appendChild(E('span', 'cb-v', inr(x.paise))); b.appendChild(E('span', 'cb-p', x.pct + '%'));
      var tr = E('span', 'cb-t'), bar = E('span'); bar.style.width = Math.max(1, x.paise * 100 / max) + '%'; tr.appendChild(bar); b.appendChild(tr);
      if (!x.rest) b.addEventListener('click', function () { var r = K.range(catPeriod); K.showHistory({ category: x.category, type: 'out', from: r ? r.from : '', to: r ? r.to : '' }); });
      li.appendChild(b); ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  // ---------- Goals ----------
  function renderGoals(st, t) {
    var sts = C.goalStatuses(st, t), box = $('goal-list'); K.clear(box);
    if (!sts.length) {
      var em = E('div', 'empty-goal'); em.appendChild(E('p', '', 'Name something you want, its price and a date. The page works out how much to put aside each day.'));
      em.appendChild(K.btn('Create a goal', 'btn solid', function () { K.openGoal(null); })); box.appendChild(em);
    }
    sts.forEach(function (s) {
      var g = s.goal, el = E('article', 'goal ' + s.state); el.setAttribute('data-goal', g.id);
      var top = E('div', 'g-top'); top.appendChild(E('h2', '', g.name)); top.appendChild(E('span', 'g-by', 'by ' + K.shortDay(g.deadline))); el.appendChild(top);
      el.appendChild(meter(s.pctExact, g.name + ' progress', s.state === 'overdue' || s.state === 'due' ? 'warn' : ''));
      var ln = E('p', 'g-amt'); ln.appendChild(E('b', '', inr(s.savedPaise))); ln.appendChild(document.createTextNode(' of ' + inr(g.targetPaise) + ' saved')); el.appendChild(ln);
      el.appendChild(E('p', 'g-pace', K.paceLine(s)));
      var acts = E('div', 'acts');
      if (s.state !== 'reached') acts.appendChild(K.btn('Add savings', 'tl', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
      acts.appendChild(K.btn('Edit', 'tl', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
      el.appendChild(acts); box.appendChild(el);
    });
    var n = C.noSpendStreak(st.entries, t), ul = $('miles'); K.clear(ul);
    $('streak').textContent = n ? n + ' no-spend ' + K.plural(n, 'day', 'days') + ' in a row' : '';
    C.badges(st, t).forEach(function (x) {
      var li = E('li', x.earned ? 'on' : '');
      li.appendChild(K.svgPath(x.earned ? 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM8.2 12.3l2.6 2.6 5-5.4' : 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z', 'mk'));
      li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (done)' : ' (not yet)'));
      ul.appendChild(li);
    });
  }

  // ---------- Trends ----------
  function chartW(box) { return Math.max(280, Math.round(box.clientWidth || 600)); }
  function renderTrends(st, t) {
    var wp = weekPair(st, t), days = C.dailySpend(st.entries, wp.wk.from, wp.wk.to), free = days.filter(function (x) { return !x.paise; }).length;
    $('wk-tot').textContent = inr(wp.now);
    weekDays = days;
    $('wk-cap').textContent = (wp.prev ? (wp.now === wp.prev ? 'Same as the 7 days before' : inr(Math.abs(wp.now - wp.prev)) + (wp.now > wp.prev ? ' more' : ' less') + ' than the 7 days before') + ' · ' : '') + free + ' no-spend ' + K.plural(free, 'day', 'days');
    drawCharts();
  }
  function drawCharts() { if (weekDays && K.current() === 'trends') { weekChart(weekDays); indexChart(); } }
  function weekChart(days) {
    var box = $('week-chart'), t = K.today(); K.clear(box);
    var W = chartW(box), H = 170, pt = 22, pb = 26, max = Math.max.apply(null, days.map(function (x) { return x.paise; }).concat([100])), slot = W / 7, bw = Math.min(36, slot * 0.5);
    var lbl = days.every(function (x) { return inr(x.paise).length * 7 < slot - 4; }) ? inr : K.inrShort;
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending per day, last 7 days: ' + days.map(function (x) { return K.WD[C.parseISO(x.date).getDay()] + ' ' + inr(x.paise); }).join(', ') });
    s.appendChild(S('line', { x1: 0, x2: W, y1: H - pb, y2: H - pb, class: 'axis' }));
    days.forEach(function (x, i) {
      var cx = (i + 0.5) * slot, h = x.paise ? Math.max(2, (H - pb - pt) * x.paise / max) : 0, y = H - pb - h, now = x.date === t;
      if (h) { var r = S('rect', { x: cx - bw / 2, y: y, width: bw, height: h, class: 'col' + (now ? ' now' : '') }); var tt = S('title', {}); tt.textContent = K.shortDay(x.date) + ': ' + inr(x.paise); r.appendChild(tt); s.appendChild(r); }
      var v = S('text', { x: cx, y: (h ? y : H - pb) - 7, class: 'val', 'text-anchor': 'middle' }); v.textContent = x.paise ? lbl(x.paise) : '0'; s.appendChild(v);
      var l = S('text', { x: cx, y: H - 7, class: 'lab' + (now ? ' now' : ''), 'text-anchor': 'middle' }); l.textContent = now ? 'Today' : K.WD[C.parseISO(x.date).getDay()]; s.appendChild(l);
    });
    box.appendChild(s);
  }
  function indexChart() {
    var st = K.state(), t = K.today(), box = $('index-chart'); K.clear(box);
    var mon = C.addDays(t, -((C.parseISO(t).getDay() + 6) % 7)), weeks = [];
    for (var i = 11; i >= 0; i--) { var f = C.addDays(mon, -7 * i), to = C.addDays(f, 6); weeks.push({ from: f, paise: C.spendBetween(st.entries, f, to > t ? t : to) }); }
    var avg = Math.round(weeks.slice(0, 11).reduce(function (a, w) { return a + w.paise; }, 0) / 11 / 100) * 100;
    var W = chartW(box), H = 180, pl = 50, pr = 6, pt = 12, pb = 26, max = Math.max.apply(null, weeks.map(function (w) { return w.paise; }).concat([avg, 100]));
    var mag = Math.pow(10, Math.floor(Math.log10(max / 100))), nice = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag * 100; }).filter(function (v) { return v >= max; })[0];
    var x = function (k) { return pl + k * (W - pl - pr) / 11; }, y = function (v) { return H - pb - (H - pb - pt) * v / nice; };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending per week for 12 weeks, from ' + inr(weeks[0].paise) + ' to ' + inr(weeks[11].paise) + ' this week; average ' + inr(avg) });
    [0, 0.5, 1].forEach(function (k) { var yy = y(nice * k); s.appendChild(S('line', { x1: pl, x2: W - pr, y1: yy, y2: yy, class: k ? 'grid' : 'axis' })); var tl = S('text', { x: pl - 8, y: yy + 4, 'text-anchor': 'end' }); tl.textContent = inr(nice).length > 7 ? K.inrShort(nice * k) : inr(nice * k); s.appendChild(tl); });
    var d = weeks.map(function (w, k) { return (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(w.paise).toFixed(1); }).join(' ');
    if (avg) s.appendChild(S('line', { x1: pl, x2: W - pr, y1: y(avg), y2: y(avg), class: 'avg' }));
    s.appendChild(S('path', { d: d, class: 'line' }));
    weeks.forEach(function (w, k) { var c = S('circle', { cx: x(k), cy: y(w.paise), r: k === 11 ? 4 : 2.5, class: 'pt' + (k === 11 ? ' now' : '') }); var tt = S('title', {}); tt.textContent = 'Week of ' + K.dayMonth(w.from) + ': ' + inr(w.paise); c.appendChild(tt); s.appendChild(c); });
    [0, 6, 11].forEach(function (k) { var tl = S('text', { x: x(k), y: H - 7, 'text-anchor': k === 0 ? 'start' : k === 11 ? 'end' : 'middle' }); tl.textContent = k === 11 ? 'This week' : K.dayMonth(weeks[k].from); s.appendChild(tl); });
    box.appendChild(s);
    $('ix-cap').textContent = avg ? 'Dashed line: ' + inr(avg) + ' a week on average before this one.' : '';
  }

  var booted = false;
  function render(k) {
    var st = k.state(), t = k.today();
    renderToday(st, t, booted); renderGoals(st, t); renderTrends(st, t);
    booted = true;
  }

  MW.kit.start({
    name: 'Pocket Times', home: 'today', feedTab: 'history', goalsTab: 'goals', statsTab: 'trends',
    tabs: { today: 'Today', history: 'History', goals: 'Goals', trends: 'Trends', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr;
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); catChart(K.state()); }); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(drawCharts, 120); });
    },
    onShow: function (tab) { if (tab === 'trends' && K) setTimeout(drawCharts, 0); },
    render: render
  });
})();
