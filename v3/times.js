/* MoneyWise v3 "The Pocket Times": your money as today's paper.
   The headline is what matters most right now, in words; the figures sit under it, each printed once.
   Below the front-page story the paper follows the money, one section each, each with its own headline worked out from your entries:
   Money in (when pocket money is next due, how long what you have lasts), Money out (where the month is heading, where it went)
   and Saving (whether the goals are on pace). History, Goals, Trends, Settings as in every MoneyWise view.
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

    renderMonth(st, t); renderIn(st, t); renderOut(st, t, L); renderSave(st, t, L); renderLatest(st);
    catChart(st);
  }

  // ---------- the three sections: a headline in words, a line of explanation, then the figures, each printed once ----------
  var WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  function words(n) { return n >= 0 && n <= 10 ? WORDS[n] : String(n); }
  function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function figs(dl, items) {
    K.clear(dl); items = items.filter(Boolean); dl.hidden = !items.length;
    items.forEach(function (x) { var d = E('div', 'n'); d.appendChild(E('dt', '', x[0])); var dd = E('dd'); dd.appendChild(E('b', '', x[1])); if (x[2]) dd.appendChild(E('span', '', x[2])); d.appendChild(dd); dl.appendChild(d); });
  }
  function avgDaily(st, t) { var w = C.lastNDays(30, t); return C.spendBetween(st.entries, w.from, w.to) / 30; }
  function perDay(p) { return p >= 50 ? inr(Math.round(p / 100) * 100) : p > 0 ? 'less than ₹1' : inr(0); }
  function monthName(t) { return K.MONTH[C.parseISO(t).getMonth()]; }

  // money in: when the next pocket money should come (from the gaps between the last ones) and how long what is in hand lasts
  function renderIn(st, t) {
    var r = C.monthRange(t, 0), M = monthName(t), ins = st.entries.filter(function (e) { return e.type === 'in'; });
    var pocket = ins.filter(function (e) { return e.category === 'pocket'; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var inM = ins.filter(function (e) { return C.inRange(e.date, r.from, t); }).reduce(function (a, e) { return a + e.amountPaise; }, 0);
    var h, d = '', due = null, last = pocket[pocket.length - 1];
    if (!ins.length) { h = 'Nothing has come in yet'; d = 'Add your pocket money, and this section works out when the next is due and how long it lasts.'; }
    else if (pocket.length >= 2) {
      var gaps = []; for (var i = 1; i < pocket.length; i++) { var g = C.daysBetween(pocket[i - 1].date, pocket[i].date); if (g >= 5) gaps.push(g); }
      gaps.sort(function (a, b) { return a - b; });
      var gap = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 30;
      due = C.daysBetween(t, C.addDays(last.date, gap));
      h = due > 1 ? 'Pocket money is due in about ' + words(due) + ' days' : due === 1 ? 'Pocket money is due tomorrow' : due === 0 ? 'Pocket money is due today' : 'Pocket money is later than usual';
      d = 'It has come about every ' + gap + ' days.';
    } else if (last) { h = 'Pocket money last came on ' + K.dayMonth(last.date); d = 'Log the next one too, and the page learns when to expect it.'; }
    else { h = 'No pocket money logged yet'; d = 'Only gifts and earnings so far.'; }
    var bal = C.totals(st.entries).balancePaise, avg = avgDaily(st, t);
    if (ins.length && bal <= 0) d += ' Nothing is left in hand until more comes in.';
    else if (ins.length && avg >= 100) {
      var lasts = Math.floor(bal / avg);
      d += ' At your usual spending, what is in hand lasts ' + (lasts > 60 ? 'more than two months' : lasts < 1 ? 'less than a day' : 'about ' + words(lasts) + ' ' + K.plural(lasts, 'day', 'days')) +
        (due !== null && due >= 0 ? (lasts >= due ? ', past the next pocket money.' : ', not quite to the next pocket money.') : '.');
    }
    $('h-in').textContent = h; $('d-in').textContent = d;
    var first = st.entries.reduce(function (m, e) { return e.date < m ? e.date : m; }, t), w90 = C.lastNDays(90, t);
    var in90 = ins.filter(function (e) { return C.inRange(e.date, w90.from, w90.to); }).reduce(function (a, e) { return a + e.amountPaise; }, 0);
    figs($('n-in'), ins.length ? [['In ' + M, inr(inM), 'so far'], last ? ['Last pocket money', inr(last.amountPaise), K.dayMonth(last.date)] : null,
      first <= C.addDays(t, -60) ? ['A usual month', inr(Math.round(in90 / 3 / 1000) * 1000), 'last 3 months'] : null] : []);
  }

  // money out: where the month is heading against the budget (the chart and the forecast line below show how)
  function renderOut(st, t, L) {
    var r = C.monthRange(t, 0), M = monthName(t), spent = C.monthSpend(st.entries, t), B = st.budget ? st.budget.monthlyPaise : 0;
    var dim = +r.to.slice(8), left = dim - +t.slice(8), avg = avgDaily(st, t), proj = spent + Math.round(avg * left), h;
    var mine = st.entries.filter(function (e) { return C.isSpend(e) && C.inRange(e.date, r.from, t); });
    if (!st.entries.some(C.isSpend)) h = 'Nothing spent yet';
    else if (!spent) h = 'Nothing spent in ' + M + ' yet';
    else if (L.id === 'budget') { var top = C.spendByCategory(mine).list[0]; h = 'Most of it went on ' + top.label.toLowerCase(); }
    else if (B && spent > B) h = M + ' is already over budget';
    else if (B && left && avg) h = proj > B ? M + ' is heading over budget' : M + ' should end within budget';
    else if (B) h = M + ' is within budget';
    else { var pr = C.monthRange(t, -1), prevTot = C.spendBetween(st.entries, pr.from, pr.to), PM = K.MONTH[C.parseISO(pr.from).getMonth()];
      h = !prevTot || !left ? 'Your spending in ' + M + ' so far' : proj > prevTot ? M + ' is on course to top ' + PM : M + ' should come in under ' + PM; }
    $('h-out').textContent = h;
    if ($('month-box').hidden) $('forecast').textContent = st.entries.some(C.isSpend) ? '' : 'Log what you buy, and this section forecasts the month and shows where the money went.';
    var big = mine.slice().sort(function (a, b) { return b.amountPaise - a.amountPaise || (a.date < b.date ? 1 : -1); })[0];
    var free = C.dailySpend(st.entries, r.from, t).filter(function (x) { return !x.paise; }).length;
    figs($('n-out'), st.entries.length ? [['Biggest buy', big ? inr(big.amountPaise) : inr(0), big ? (big.note || K.cat(big.category).label) + ', ' + K.dayMonth(big.date) : 'Nothing bought in ' + M],
      ['No-spend days', String(free), 'of ' + (dim - left) + ' so far']] : []);
    // anything else that needs doing about spending (the week's change lives in Trends, the share is the chart)
    var ul = $('out-notes'), sts = C.goalStatuses(st, t), items = C.buildAlerts(st, t).filter(function (x) { return x.id === 'inactive' && st.entries.length; }); K.clear(ul);
    ul.hidden = !items.length; items.forEach(function (x) { ul.appendChild(briefItem(x, sts)); });
  }

  // saving: are the goals on pace? Pace = what was put aside for a goal over the last 30 days, a day, against what it needs a day
  function renderSave(st, t, L) {
    var r = C.monthRange(t, 0), M = monthName(t), sts = C.goalStatuses(st, t), open = sts.filter(function (s) { return s.state !== 'reached'; }), w30 = C.lastNDays(30, t);
    var put = function (id) { return st.entries.filter(function (e) { return C.isSaving(e) && (!id || e.goalId === id) && C.inRange(e.date, w30.from, w30.to); }).reduce(function (a, e) { return a + e.amountPaise; }, 0) / 30; };
    var behind = open.filter(function (s) { return s.state !== 'active' || put(s.goal.id) < s.perDayRupees * 100; }), n = open.length, h, d;
    if (!sts.length) { h = 'Nothing to save for yet'; d = 'Name something you want, its price and a date, and the page works out how much to put aside each day.'; }
    else if (!n) { h = sts.length === 1 ? sts[0].goal.name + ' is reached' : 'Every goal is reached'; d = 'Time to pick the next thing to save for.'; }
    else {
      if (n === 1) h = open[0].goal.name + (behind.length ? ' is behind pace' : ' is on pace');
      else if (!behind.length) h = 'All ' + words(n) + ' goals are on pace';
      else if (behind.length === n) h = n === 2 ? 'Both goals are behind pace' : 'All ' + words(n) + ' goals are behind pace';
      else h = cap(words(behind.length)) + ' of ' + words(n) + ' goals ' + (behind.length === 1 ? 'is' : 'are') + ' behind pace';
      var need = open.reduce(function (a, s) { return a + (s.perDayRupees || 0) * 100; }, 0), all = put(n === 1 ? open[0].goal.id : '');
      d = (n > 1 && need ? 'Together they need ' + inr(need) + ' a day. ' : '') + (all ? 'Lately you put aside about ' + perDay(all) + ' a day' + (n === 1 ? ' for it.' : '.') : 'Nothing put aside in the last 30 days.');
    }
    $('h-save').textContent = h; $('d-save').textContent = d;
    var savedM = st.entries.filter(function (e) { return C.isSaving(e) && C.inRange(e.date, r.from, t); }).reduce(function (a, e) { return a + e.amountPaise; }, 0);
    figs($('n-save'), sts.length ? [['Put aside in ' + M, inr(savedM)], n ? ['Still to go', inr(open.reduce(function (a, s) { return a + s.neededPaise; }, 0)), n > 1 ? 'for ' + words(n) + ' goals' : ''] : null] : []);
    // every goal gets its line and its meter, except the one the front-page headline is already about
    var ul = $('brief'), items = C.buildAlerts(st, t).filter(function (x) { return x.id.indexOf('goal-') === 0 && x.id !== 'goal-none' && x.id !== L.id; }); K.clear(ul);
    items.forEach(function (x) { ul.appendChild(briefItem(x, sts)); });
  }
  function briefItem(x, sts) {
    var g = K.alertGoal(x), go = null, gs = g ? sts.filter(function (y) { return y.goal.id === g.id; })[0] : null;
    if (g) go = function () { K.nav('goals'); };
    else if (x.id === 'goal-none') go = function () { K.openGoal(null); };
    else if (x.id === 'inactive') go = function () { K.openEntry(null); };
    var li = E('li'), el = E(go ? 'button' : 'div', 'bi ' + x.level);
    if (go) { el.type = 'button'; el.addEventListener('click', go); }
    var tx = E('span', 'bi-t'); tx.appendChild(E('span', 'bi-h', K.dash(x.text)));
    if (g) tx.appendChild(E('span', 'bi-d', g.name + (gs ? ' · ' + inr(gs.savedPaise) + ' of ' + inr(g.targetPaise) : '')));
    if (gs) tx.appendChild(meter(gs.pctExact, g.name + ' progress', gs.state === 'overdue' || gs.state === 'due' ? 'warn' : ''));
    el.appendChild(tx);
    if (go) el.appendChild(K.chev());
    li.appendChild(el); return li;
  }

  // ---------- the month so far: this month against last month and the budget, with where the usual pace leads ----------
  function cumulative(st, from, to) { var c = 0; return C.dailySpend(st.entries, from, to).map(function (x) { return (c += x.paise); }); }
  function niceMax(v) { var mag = Math.pow(10, Math.floor(Math.log10(Math.max(v, 100) / 100))); return [1, 2, 2.5, 5, 10].map(function (m) { return m * mag * 100; }).filter(function (n) { return n >= v; })[0]; }
  var monthData = null;
  function renderMonth(st, t) {
    var r = C.monthRange(t, 0), pr = C.monthRange(t, -1), dim = +r.to.slice(8), dom = +t.slice(8), d = C.parseISO(t), M = K.MONTH[d.getMonth()], PM = K.MONTH[C.parseISO(pr.from).getMonth()];
    var now = cumulative(st, r.from, t), prev = cumulative(st, pr.from, pr.to), spent = now[now.length - 1], prevTot = prev[prev.length - 1];
    var w30 = C.lastNDays(30, t), avg = C.spendBetween(st.entries, w30.from, w30.to) / 30, left = dim - dom, proj = spent + Math.round(avg * left);
    var B = st.budget ? st.budget.monthlyPaise : 0, box = $('month-box');
    box.hidden = !spent && !prevTot && !avg;
    monthData = box.hidden ? null : { now: now, prev: prev, proj: proj, B: B, dim: dim, dom: dom, M: M, PM: PM, t: t };
    if (box.hidden) return;
    var say;
    if (!left) say = 'The last day of ' + M + '.';
    else if (!avg) say = 'Nothing spent in the last 30 days, so no forecast yet.';
    else {
      var pr10 = Math.round(proj / 1000) * 1000, per = Math.max(1, Math.round(avg / 100));
      var gap = Math.round((pr10 - B) / 1000) * 1000;
      say = 'At your usual ' + inr(per * 100) + ' a day, ' + M + ' ends at about ' + inr(pr10) + (B ? (gap > 0 ? ', ' + inr(gap) + ' over budget.' : gap < 0 ? ', ' + inr(-gap) + ' under budget.' : ', right on budget.') : ' spent.');
    }
    if (prevTot) say += ' ' + PM + ' came to ' + inr(prevTot) + '.';
    $('forecast').textContent = say;
    var key = $('month-key'); K.clear(key);
    [['k-now', M + ' so far'], left && avg ? ['k-pro', 'Usual pace'] : null, prevTot ? ['k-prev', PM] : null, B ? ['k-bud', 'Budget'] : null].forEach(function (k) { if (k) key.appendChild(E('span', k[0], k[1])); });
    monthChart();
  }
  function monthChart() {
    var m = monthData, box = $('month-chart'); if (!m) return; K.clear(box);
    var W = chartW(box), H = 190, pl = 50, pr = 8, pt = 12, pb = 26, last = m.now[m.now.length - 1];
    var top = niceMax(Math.max(m.proj, m.B, m.prev.length ? m.prev[Math.min(m.prev.length, m.dim) - 1] : 0, last, 100));
    var x = function (day) { return pl + (day - 1) * (W - pl - pr) / Math.max(1, m.dim - 1); }, y = function (v) { return H - pb - (H - pb - pt) * v / top; };
    var line = function (arr) { return arr.slice(0, m.dim).map(function (v, i) { return (i ? 'L' : 'M') + x(i + 1).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' '); };
    var s = S('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': 'Spending added up day by day in ' + m.M + ', next to ' + m.PM + (m.B ? ' and the budget' : '') + '. ' + $('forecast').textContent });
    [0, 0.5, 1].forEach(function (k) { var yy = y(top * k); s.appendChild(S('line', { x1: pl, x2: W - pr, y1: yy, y2: yy, class: k ? 'grid' : 'axis' })); var tl = S('text', { x: pl - 8, y: yy + 4, 'text-anchor': 'end' }); tl.textContent = !k ? inr(0) : inr(top).length > 7 ? K.inrShort(top * k) : inr(top * k); s.appendChild(tl); });
    if (m.prev.length) s.appendChild(S('path', { d: line(m.prev), class: 'prev' }));
    if (m.B) s.appendChild(S('line', { x1: pl, x2: W - pr, y1: y(m.B), y2: y(m.B), class: 'bud' }));
    if (m.dom < m.dim && m.proj > last) s.appendChild(S('line', { x1: x(m.dom), y1: y(last), x2: x(m.dim), y2: y(m.proj), class: 'proj' }));
    s.appendChild(S('path', { d: line(m.now), class: 'line' }));
    s.appendChild(S('circle', { cx: x(m.dom), cy: y(last), r: 4, class: 'pt now' }));
    var lab = function (tx, at, anchor, cls) { var e = S('text', { x: at, y: H - 7, 'text-anchor': anchor, class: cls || '' }); e.textContent = tx; s.appendChild(e); };
    var mon = K.MON[C.parseISO(m.t).getMonth()], tx = x(m.dom);
    lab('1 ' + mon, pl, 'start'); lab(m.dim + ' ' + mon, W - pr, 'end');
    if (tx - pl > 60 && W - pr - tx > 60) lab('Today', tx, 'middle', 'lab now');
    box.appendChild(s);
  }

  // ---------- latest entries and the month in numbers ----------
  function renderLatest(st) {
    var ul = $('latest'), rows = C.sortEntries(st.entries).slice(0, 5); K.clear(ul);
    ul.parentNode.hidden = !rows.length;
    rows.forEach(function (e) {
      var c = K.cat(e.category), g = e.goalId ? K.goalOf(e.goalId) : null, kind = e.type === 'in' ? 'in' : e.category === 'savings' ? 'sv' : 'out';
      var li = E('li'), b = E('button', 'ent'); b.type = 'button';
      b.setAttribute('aria-label', (kind === 'in' ? 'Got ' : kind === 'sv' ? 'Saved ' : 'Spent ') + inr(e.amountPaise) + ', ' + (kind === 'sv' && g ? 'for ' + g.name : c.label) + (e.note ? ', ' + e.note : '') + ', ' + K.dayLabel(e.date) + '. Edit');
      b.appendChild(K.catIcon(e.category));
      var tx = E('span', 'e-t'); tx.appendChild(E('span', 'e-n', e.note || (kind === 'sv' ? (g ? g.name : 'Savings') : c.label)));
      tx.appendChild(E('span', 'e-c', K.dayLabel(e.date) + ' · ' + (kind === 'sv' ? 'Saved' + (g ? ' for ' + g.name : '') : c.label))); b.appendChild(tx);
      b.appendChild(E('span', 'e-a ' + kind, (kind === 'in' ? '+' : kind === 'sv' ? '' : '−') + inr(e.amountPaise)));
      b.addEventListener('click', function () { K.openEntry(e.id); });
      li.appendChild(b); ul.appendChild(li);
    });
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
    [0, 0.5, 1].forEach(function (k) { var yy = y(nice * k); s.appendChild(S('line', { x1: pl, x2: W - pr, y1: yy, y2: yy, class: k ? 'grid' : 'axis' })); var tl = S('text', { x: pl - 8, y: yy + 4, 'text-anchor': 'end' }); tl.textContent = !k ? inr(0) : inr(nice).length > 7 ? K.inrShort(nice * k) : inr(nice * k); s.appendChild(tl); });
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
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { drawCharts(); monthChart(); }, 120); });
      $('btn-all').addEventListener('click', function () { K.nav('history'); });
    },
    onShow: function (tab) { if (tab === 'trends' && K) setTimeout(drawCharts, 0); if (tab === 'today' && K) setTimeout(monthChart, 0); },
    render: render
  });
})();
