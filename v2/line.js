/* MoneyWise Line (v2): your money as one line through time. No tabs; you move by time.
   Ahead  = goals as stops, farthest at the top, each with its date-based alert.
   Now    = the balance and the only totals (in − spent − saved), plus the alerts about right now.
   Behind = the last 7 days, then every day, newest first, with a marker at the top of each month
            (its spending by category, and the budget for the current month).
   Find   = search and filters; while they are on, only the matching days stay on the line.
   Each number appears once. Built on js/appkit.js (same ids as the main app). */
(function () {
  'use strict';
  var K, C, $, E, clear, inr;
  var findOpen = false, allGoals = false, wasFiltered = false, lastBal = null, alerts = [];

  function money(p) { return p < 0 ? '−' + inr(-p) : inr(p); }
  function alertById(id) { return alerts.filter(function (a) { return a.id === id; })[0]; }
  function note(x) {
    var li = E('li'); li.setAttribute('data-alert', x.id);
    li.appendChild(K.svgPath(K.LV[x.level] || K.LV.info)); li.appendChild(E('span', '', K.dash(x.text)));
    return li;
  }

  // ---------- ahead: goals as stops ----------
  var RANK = { active: 0, due: 1, overdue: 2, reached: 3 };
  function renderAhead() {
    var st = K.state(), t = K.today(), ol = $('stops'); clear(ol);
    var sts = C.goalStatuses(st, t).sort(function (a, b) {
      if (RANK[a.state] !== RANK[b.state]) return RANK[a.state] - RANK[b.state];
      return a.goal.deadline < b.goal.deadline ? 1 : a.goal.deadline > b.goal.deadline ? -1 : 0;
    });
    var hide = allGoals ? 0 : Math.max(0, sts.length - 3), more = $('more-goals');
    more.hidden = !hide; more.textContent = hide + ' more ' + K.plural(hide, 'goal', 'goals') + ' further ahead';
    if (!sts.length) {
      var x = alertById('goal-none'), li = E('li', 'stop none');
      if (x) { var b = K.btn(x.text, 'stop-empty', function () { K.openGoal(null); }); b.setAttribute('data-alert', x.id); li.appendChild(b); }
      ol.appendChild(li); return;
    }
    sts.slice(hide).forEach(function (s) {
      var g = s.goal, li = E('li', 'stop ' + s.state); li.setAttribute('data-goal', g.id);
      var h = E('div', 'st-h'); h.appendChild(E('h3', '', g.name));
      h.appendChild(E('span', 'st-when', s.state === 'reached' ? 'Reached' : s.state === 'due' ? 'Due today' : s.state === 'overdue' ? 'Was due ' + K.dayMonth(g.deadline) : 'by ' + K.dayMonth(g.deadline)));
      li.appendChild(h);
      var row = E('div', 'st-row'), amt = E('p', 'st-amt'); amt.appendChild(E('b', '', inr(s.savedPaise))); amt.appendChild(document.createTextNode(' of ' + inr(g.targetPaise))); row.appendChild(amt);
      var acts = E('div', 'st-acts');
      if (s.state !== 'reached') acts.appendChild(K.btn('Save', 'btn ink sm', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
      acts.appendChild(K.btn('Edit', 'btn sm', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
      row.appendChild(acts); li.appendChild(row);
      var m = E('div', 'meter'), f = E('span'); f.style.width = Math.min(100, s.pctExact) + '%'; m.appendChild(f);
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(s.pct)); m.setAttribute('aria-label', g.name + ' progress');
      li.appendChild(m);
      var a = alertById('goal-' + g.id);
      if (a && s.state !== 'reached') { var p = E('p', 'st-pace', K.dash(a.text)); p.setAttribute('data-alert', a.id); li.appendChild(p); }
      ol.appendChild(li);
    });
  }

  // ---------- now ----------
  function renderNow() {
    var st = K.state(), t = K.today(), tot = C.totals(st.entries), has = st.entries.length > 0, d = C.parseISO(t);
    $('now-date').textContent = K.DAY[d.getDay()] + ' ' + d.getDate() + ' ' + K.MON[d.getMonth()];
    var v = money(tot.balancePaise), box = $('now'), bal = $('bal');
    box.classList.toggle('neg', tot.balancePaise < 0);
    if (lastBal !== null && lastBal !== v) { box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash'); }
    lastBal = v; bal.textContent = v; bal.style.setProperty('--chars', String(v.length));
    var eq = $('eq'); clear(eq); eq.hidden = !has; $('btn-first').hidden = has;
    [[tot.inPaise, 'in'], [tot.spentPaise, 'spent'], [tot.savedPaise, 'saved']].forEach(function (x, i) {
      if (i) eq.appendChild(E('i', '', '−'));
      var s = E('span'); s.appendChild(E('b', '', inr(x[0]))); s.appendChild(document.createTextNode(' ' + x[1])); eq.appendChild(s);
    });
    var ul = $('now-notes'); clear(ul);
    ['negative', 'share', 'inactive'].forEach(function (id) { var x = alertById(id); if (x) ul.appendChild(note(x)); });
  }

  // ---------- last 7 days ----------
  function renderWeek() {
    var st = K.state(), t = K.today(), wk = C.lastNDays(7, t), days = C.dailySpend(st.entries, wk.from, wk.to), box = $('week');
    $('week-box').hidden = !st.entries.length;
    var a = alertById('week');
    $('week-t').textContent = a ? K.dash(a.text) : 'Nothing spent in the last 14 days.';
    clear(box);
    var max = days.reduce(function (m, x) { return Math.max(m, x.paise); }, 0);
    days.forEach(function (x) {
      var dt = C.parseISO(x.date), isT = x.date === t, b = E('button', 'wcol' + (isT ? ' today' : '') + (x.paise ? '' : ' zero')); b.type = 'button';
      var lab = K.shortDay(x.date) + ': ' + (x.paise ? inr(x.paise) + ' spent' : 'nothing spent');
      b.setAttribute('aria-label', lab + '. Show entries'); b.title = lab;
      b.appendChild(E('span', 'wv', x.paise ? K.inrShort(x.paise) : ''));
      var bar = E('span', 'wb'); bar.style.height = (max ? Math.max(x.paise ? 6 : 0, x.paise * 100 / max) : 0) + '%'; b.appendChild(bar);
      b.appendChild(E('span', 'wd', isT ? 'Today' : K.WD[dt.getDay()]));
      b.addEventListener('click', function () { K.showHistory({ from: x.date, to: x.date }); });
      box.appendChild(b);
    });
  }

  // ---------- behind: a marker at the top of each month ----------
  function monthBreak(prev, next, filtered) {
    if (filtered || (prev && prev.slice(0, 7) === next.slice(0, 7))) return null;
    var st = K.state(), t = K.today(), d = C.parseISO(next), r = C.monthRange(next, 0), cur = next.slice(0, 7) === t.slice(0, 7);
    var sp = C.spendByCategory(st.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }));
    var sec = E('section', 'month'), name = K.MONTH[d.getMonth()] + (next.slice(0, 4) !== t.slice(0, 4) ? ' ' + d.getFullYear() : '');
    sec.appendChild(E('h2', '', name));
    var sum = E('p', 'm-sum');
    if (cur && st.budget) {
      var used = sp.totalPaise, lim = st.budget.monthlyPaise, over = used > lim;
      sum.className = 'm-sum' + (over ? ' over' : '');
      sum.appendChild(E('b', '', inr(used))); sum.appendChild(document.createTextNode(' of your ' + inr(lim) + ' budget'));
      sec.appendChild(sum);
      var m = E('div', 'meter' + (over ? ' over' : '')), f = E('span'); f.style.width = Math.min(100, used * 100 / lim) + '%'; m.appendChild(f);
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(Math.min(100, Math.floor(used * 100 / lim)))); m.setAttribute('aria-label', 'Budget used in ' + name);
      sec.appendChild(m);
      var ba = C.buildAlerts(st, t).filter(function (x) { return x.id === 'budget'; })[0]; if (ba) { var p = E('p', 'm-alert', K.dash(ba.text)); p.setAttribute('data-alert', 'budget'); sec.appendChild(p); }
    } else {
      sum.appendChild(E('b', '', inr(sp.totalPaise))); sum.appendChild(document.createTextNode(' spent')); sec.appendChild(sum);
    }
    if (sp.list.length) {
      var box = E('div', 'mcats'), top = sp.list[0].paise;
      sp.list.slice(0, 3).forEach(function (x) {
        var b = E('button', 'mc'); b.type = 'button'; b.setAttribute('aria-label', x.label + ' in ' + name + ': ' + inr(x.paise) + ', ' + x.pct + '%. Show entries');
        b.appendChild(E('span', 'mc-l', x.label));
        var v = E('span', 'mc-v', inr(x.paise)); v.appendChild(E('span', '', x.pct + '%')); b.appendChild(v);
        var tr = E('span', 'mc-t'), i = E('i'); i.style.width = Math.max(2, x.paise * 100 / top) + '%'; tr.appendChild(i); b.appendChild(tr);
        b.addEventListener('click', function () { K.showHistory({ category: x.category, type: 'out', from: r.from, to: cur ? t : r.to }); });
        box.appendChild(b);
      });
      sec.appendChild(box);
    }
    return sec;
  }

  // ---------- find ----------
  function setFind(open, keep) {
    findOpen = open; $('find').hidden = !open; $('btn-find').setAttribute('aria-expanded', String(open));
    if (open && !keep) $('q').focus();
    if (!open) { K.clearFilters(); $('btn-find').focus(); }
  }
  function onHistory(filtered) {
    document.body.classList.toggle('filtered', filtered);
    $('found').hidden = !filtered;
    if (filtered && !findOpen) setFind(true, true);
    if (filtered && !wasFiltered) window.scrollTo(0, 0);
    wasFiltered = filtered; syncJump();
  }

  // ---------- the "back to now" button ----------
  var nowVisible = true;
  function syncJump() { $('btn-now').hidden = nowVisible || document.body.classList.contains('filtered') || K.current() !== 'line'; }

  function render() {
    alerts = C.buildAlerts(K.state(), K.today());
    renderAhead(); renderNow(); renderWeek();
  }

  document.addEventListener('DOMContentLoaded', function () {
    K = window.MW.kit.start({
      name: 'Line',
      tabs: { line: 'Timeline', settings: 'Settings' },
      home: 'line', feedTab: 'line', goalsTab: 'line', statsTab: 'line',
      histBreak: monthBreak, onHistory: onHistory,
      onShow: function () { if (K) syncJump(); },
      boot: function (k) {
        K = k; C = k.C; $ = k.$; E = k.E; clear = k.clear; inr = k.inr;
        $('btn-first').addEventListener('click', function () { K.openEntry(null, { type: 'in', category: 'pocket' }); });
        $('btn-find').addEventListener('click', function () { setFind(!findOpen); });
        $('btn-clear-find').addEventListener('click', function () { K.clearFilters(); $('q').focus(); });
        $('find').addEventListener('keydown', function (ev) { if (ev.key === 'Escape') setFind(false); });
        $('more-goals').addEventListener('click', function () { allGoals = true; renderAhead(); });
        $('btn-now').addEventListener('click', function () {
          var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          $('now').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        });
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (es) { nowVisible = es[0].isIntersecting; syncJump(); }, { rootMargin: '-56px 0px 0px 0px' }).observe($('now'));
        }
      },
      render: render
    });
  });
})();
