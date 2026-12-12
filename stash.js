/* MoneyWise (the main app, Stash design). Pocket money as a game you can win.
   Each number lives in one place:
   Home  = the stash (balance) and the only totals, the streak, and alerts.
   Feed  = every entry.  Goals = progress per goal, badges.  Stats = patterns (by category, by day) and tips. */
(function () {
  'use strict';
  var K, C, $, E, S, clear, inr;
  var catP = 'all', lastBal = null;
  var GOAL_TONES = ['lilac', 'yellow', 'mint', 'pink', 'sky', 'orange'];

  function money(p) { return p < 0 ? '−' + inr(-p) : inr(p); }
  function tone(id) { var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return GOAL_TONES[h % GOAL_TONES.length]; }

  // ---------- home ----------
  function renderHome() {
    var st = K.state(), t = K.today(), tot = C.totals(st.entries), has = st.entries.length > 0;
    var card = $('stash'), v = money(tot.balancePaise); card.classList.toggle('neg', tot.balancePaise < 0);
    if (lastBal !== null && lastBal !== v) { card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop'); }
    lastBal = v; $('stash-v').textContent = v; $('stash-v').style.setProperty('--chars', String(v.length));
    $('split').hidden = !has || !tot.inPaise && !tot.spentPaise; $('split-l').hidden = !has; $('btn-first').hidden = has;
    var whole = Math.max(tot.inPaise, tot.spentPaise + tot.savedPaise) || 1, segs = $('split').children;
    var parts = [tot.spentPaise, tot.savedPaise, Math.max(0, tot.balancePaise)];
    parts.forEach(function (p, i) { segs[i].style.flexGrow = String(p / whole); segs[i].hidden = !p; });
    $('split').setAttribute('aria-label', 'Of ' + inr(tot.inPaise) + ' in: ' + inr(tot.spentPaise) + ' spent, ' + inr(tot.savedPaise) + ' saved, ' + money(tot.balancePaise) + ' left');
    var ul = $('split-l'); clear(ul);
    [['s-spent', 'Spent', tot.spentPaise], ['s-saved', 'Saved', tot.savedPaise], ['s-in', 'In', tot.inPaise]].forEach(function (x) {
      var li = E('li'); li.appendChild(E('i', 'sw ' + x[0])); li.appendChild(E('span', '', x[1])); li.appendChild(E('b', '', inr(x[2]))); ul.appendChild(li);
    });

    var n = C.noSpendStreak(st.entries, t);
    $('streak-n').textContent = String(n);
    $('streak-l').textContent = 'no-spend ' + K.plural(n, 'day', 'days') + ' in a row';
    $('streak-tile').classList.toggle('lit', n > 0);

    var al = $('alerts'), list = C.buildAlerts(st, t); clear(al);
    if (!list.length) { al.appendChild(E('li', 'none', 'All clear.')); return; }
    list.forEach(function (x) {
      var g = K.alertGoal(x), li = E('li'), b = E('button', 'al ' + x.level); b.type = 'button'; b.setAttribute('data-alert', x.id);
      var dot = E('span', 'dot'); dot.appendChild(K.svgPath(K.LV[x.level] || K.LV.info)); b.appendChild(dot);
      var tx = E('span', 'al-t'); tx.appendChild(document.createTextNode(K.dash(x.text))); if (g) tx.appendChild(E('small', '', g.name)); b.appendChild(tx);
      b.appendChild(K.chev()); b.addEventListener('click', K.alertGo(x));
      li.appendChild(b); al.appendChild(li);
    });
  }

  // ---------- goals ----------
  function renderGoals() {
    var st = K.state(), t = K.today(), sts = C.goalStatuses(st, t), box = $('goal-list'); clear(box);
    if (!sts.length) {
      var em = E('div', 'goal empty-goal'); em.appendChild(E('p', 'eg-h', 'Name it. Price it. Date it.'));
      em.appendChild(K.btn('New goal', 'btn ink', function () { K.openGoal(null); })); box.appendChild(em);
    }
    sts.forEach(function (s) {
      var g = s.goal, late = s.state === 'overdue' || s.state === 'due', el = E('article', 'goal t-' + tone(g.id) + ' ' + s.state); el.setAttribute('data-goal', g.id);
      var top = E('div', 'g-top'); top.appendChild(E('h2', '', g.name));
      top.appendChild(E('span', 'g-by' + (late ? ' late' : ''), s.state === 'reached' ? 'Done' : s.state === 'due' ? 'Due today' : s.state === 'overdue' ? 'Overdue' : 'by ' + K.dayMonth(g.deadline)));
      el.appendChild(top);
      var amt = E('p', 'g-amt'); amt.appendChild(E('b', '', inr(s.savedPaise))); amt.appendChild(E('span', '', ' / ' + inr(g.targetPaise))); el.appendChild(amt);
      var m = E('div', 'meter'), f = E('span'); f.style.width = Math.min(100, s.pctExact) + '%'; m.appendChild(f);
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(s.pct)); m.setAttribute('aria-label', g.name + ' progress');
      el.appendChild(m);
      var foot = E('div', 'g-foot'); foot.appendChild(E('span', 'g-pace', K.paceLine(s)));
      var acts = E('span', 'g-acts');
      if (s.state !== 'reached') acts.appendChild(K.btn('Save', 'btn ink sm', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
      acts.appendChild(K.btn('Edit', 'btn sm', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
      foot.appendChild(acts); el.appendChild(foot); box.appendChild(el);
    });
    var ul = $('badges'); clear(ul);
    C.badges(st, t).forEach(function (x) {
      var li = E('li', x.earned ? 'on' : '');
      li.appendChild(K.svgPath(x.earned ? 'M12 3.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z' : 'M7.5 11V8.5a4.5 4.5 0 0 1 9 0V11M6 11h12v8.5H6z'));
      li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (earned)' : ' (locked)')); ul.appendChild(li);
    });
  }

  // ---------- stats ----------
  function renderCats() {
    var st = K.state(), r = K.range(catP), list = r ? st.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : st.entries;
    var sp = C.spendByCategory(list), box = $('cbars'); clear(box);
    document.querySelectorAll('#cat-p button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catP)); });
    if (!sp.list.length) { box.appendChild(E('p', 'empty', 'No spending here yet.')); return; }
    var max = sp.list[0].paise;
    sp.list.forEach(function (x) {
      var b = E('button', 'cb'); b.type = 'button'; b.setAttribute('aria-label', x.label + ': ' + inr(x.paise) + ', ' + x.pct + '%. Show entries');
      b.appendChild(K.catIcon(x.category)); b.appendChild(E('span', 'cb-l', x.label));
      var v = E('span', 'cb-v'); v.appendChild(E('b', '', x.pct + '%')); v.appendChild(E('span', '', inr(x.paise))); b.appendChild(v);
      var tr = E('span', 'cb-t'), i = E('i', 'k-' + x.category); i.style.width = Math.max(2, x.paise * 100 / max) + '%'; tr.appendChild(i); b.appendChild(tr);
      b.addEventListener('click', function () { K.showHistory({ category: x.category, type: 'out', from: r ? r.from : '', to: r ? r.to : '' }); });
      box.appendChild(b);
    });
  }
  function renderWeek() {
    var st = K.state(), t = K.today(), wk = C.lastNDays(7, t), days = C.dailySpend(st.entries, wk.from, wk.to), box = $('week'); clear(box);
    var max = days.reduce(function (m, d) { return Math.max(m, d.paise); }, 0);
    days.forEach(function (d) {
      var dt = C.parseISO(d.date), isT = d.date === t, b = E('button', 'wcol' + (isT ? ' today' : '') + (d.paise ? '' : ' zero')); b.type = 'button';
      var lab = K.shortDay(d.date) + ': ' + (d.paise ? inr(d.paise) + ' spent' : 'nothing spent');
      b.setAttribute('aria-label', lab + '. Show entries'); b.title = lab;
      b.appendChild(E('span', 'wv', d.paise ? K.inrShort(d.paise) : ''));
      var bar = E('span', 'wb'); bar.style.height = (max ? Math.max(d.paise ? 6 : 0, d.paise * 100 / max) : 0) + '%'; b.appendChild(bar);
      b.appendChild(E('span', 'wd', isT ? 'Today' : K.WD[dt.getDay()]));
      b.addEventListener('click', function () { K.showHistory({ from: d.date, to: d.date }); });
      box.appendChild(b);
    });
  }
  function renderTips() {
    var ul = $('tips'); clear(ul);
    var list = C.coachTips(K.state(), K.today()).filter(function (x) { return x.indexOf('At your current saving pace') !== 0 && x.indexOf('You have not saved towards') !== 0; }).slice(0, 2).map(K.dash);
    if (!list.length) list = ['Tips show up after a few weeks of entries.'];
    list.forEach(function (x) { ul.appendChild(E('li', '', x)); });
  }

  function render() { renderHome(); renderGoals(); renderCats(); renderWeek(); renderTips(); }

  document.addEventListener('DOMContentLoaded', function () {
    K = window.MW.kit.start({
      name: '',
      tabs: { home: 'Home', feed: 'Feed', goals: 'Goals', stats: 'Stats', settings: 'Settings' },
      home: 'home', feedTab: 'feed', goalsTab: 'goals', statsTab: 'stats',
      boot: function (k) {
        K = k; C = k.C; $ = k.$; E = k.E; S = k.S; clear = k.clear; inr = k.inr;
        $('btn-first').addEventListener('click', function () { K.openEntry(null, { type: 'in', category: 'pocket' }); });
        document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catP = b.getAttribute('data-p'); renderCats(); }); });
      },
      render: render
    });
  });
})();
