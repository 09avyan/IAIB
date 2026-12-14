/* MoneyWise shared panels: the Goals list and the Stats numbers (totals, category rows, 7-day columns, ideas).
   Every app-style view draws these into the same ids and skins them with its own CSS; only the home screen differs. */
(function () {
  'use strict';
  window.MW.panels = function (K) {
    var C = K.C, $ = K.$, E = K.E, inr = K.inr;
    function inPeriod(st, p) { var r = K.range(p); return r ? st.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : st.entries; }
    function meter(pct, label, cls) {
      var m = E('div', 'meter' + (cls ? ' ' + cls : '')), v = Math.max(0, Math.min(pct, 100)), f = E('span');
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(Math.round(v))); m.setAttribute('aria-label', label);
      f.style.width = v + '%'; m.appendChild(f); return m;
    }

    // goals: one article per goal; opts.tear adds a tear-off date block
    function goals(st, t, opts) {
      opts = opts || {};
      var sts = C.goalStatuses(st, t), box = $('goal-list'); if (box) K.clear(box); else box = E('div');
      if (!sts.length) {
        var em = E('div', 'empty-goal'); em.appendChild(E('p', '', 'Name something you want, its price and a date. MoneyWise works out how much to put aside each day.'));
        em.appendChild(K.btn('Create a goal', 'btn solid', function () { K.openGoal(null); })); box.appendChild(em);
      }
      sts.forEach(function (s) {
        var g = s.goal, el = E('article', 'goal ' + s.state), body = el;
        el.setAttribute('data-goal', g.id);
        if (opts.tear) {
          var d = C.parseISO(g.deadline), tr = E('div', 'tear'); tr.setAttribute('aria-hidden', 'true');
          tr.appendChild(E('i', '', K.MON[d.getMonth()])); tr.appendChild(E('b', '', String(d.getDate()))); tr.appendChild(E('em', '', K.WD[d.getDay()]));
          el.appendChild(tr); body = E('div', 'g-body'); el.appendChild(body);
        }
        var top = E('div', 'g-top'); top.appendChild(E('h2', '', g.name)); top.appendChild(E('span', opts.tear ? 'sr' : 'g-by', (opts.tear ? 'Due ' : 'by ') + K.shortDay(g.deadline))); body.appendChild(top);
        var ln = E('p', 'g-amt'); ln.appendChild(E('b', '', inr(s.savedPaise))); ln.appendChild(document.createTextNode(' of ' + inr(g.targetPaise))); body.appendChild(ln);
        body.appendChild(meter(s.pctExact, g.name + ' progress', s.state === 'overdue' || s.state === 'due' ? 'warn' : ''));
        body.appendChild(E('p', 'g-pace', K.paceLine(s)));
        var acts = E('div', 'acts');
        if (s.state !== 'reached') acts.appendChild(K.btn('Add savings', 'btn solid', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
        acts.appendChild(K.btn('Edit', 'btn', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
        body.appendChild(acts); box.appendChild(el);
      });
      miles(st, t);
    }
    // milestones: the no-spend streak and the badges, wherever a view shows them
    function miles(st, t) {
      var n = C.noSpendStreak(st.entries, t), ul = $('miles'); if (!ul) return; K.clear(ul);
      $('streak-n').textContent = String(n); $('streak-l').textContent = 'no-spend ' + K.plural(n, 'day', 'days') + ' in a row';
      C.badges(st, t).forEach(function (x) {
        var li = E('li', x.earned ? 'on' : '');
        li.appendChild(K.svgPath(x.earned ? 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM8.2 12.3l2.6 2.6 5-5.4' : 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z'));
        li.appendChild(E('span', '', x.label)); li.appendChild(E('span', 'sr', x.earned ? ' (done)' : ' (not yet)'));
        ul.appendChild(li);
      });
    }

    // stats: totals for the period, category rows (tap = filtered History), the last 7 days, ideas
    function stats(st, t, period) {
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === period)); });
      var rows = inPeriod(st, period), tt = C.totals(rows), dl = $('totals'); K.clear(dl);
      [['In', tt.inPaise], ['Spent', tt.spentPaise], ['Saved', tt.savedPaise]].forEach(function (p) { var d = E('div'); d.appendChild(E('dt', '', p[0])); d.appendChild(E('dd', '', inr(p[1]))); dl.appendChild(d); });
      var box = $('cbars'), sp = C.spendByCategory(rows); K.clear(box);
      if (!sp.list.length) box.appendChild(E('p', 'empty', period === 'all' ? 'Nothing spent yet.' : period === 'week' ? 'Nothing spent in the last 7 days.' : 'Nothing spent this month.'));
      else {
        var max = sp.list[0].paise, ul = E('ul', 'cbars');
        sp.list.forEach(function (x) {
          var li = E('li'), b = E('button', 'cb'); b.type = 'button';
          b.setAttribute('aria-label', x.label + ', ' + inr(x.paise) + ', ' + x.pct + '% of spending. Show these entries');
          b.appendChild(E('span', 'cb-l', x.label)); b.appendChild(E('span', 'cb-v', inr(x.paise))); b.appendChild(E('span', 'cb-p', x.pct + '%'));
          var tr = E('span', 'cb-t'), bar = E('span'); bar.style.width = Math.max(1, x.paise * 100 / max) + '%'; tr.appendChild(bar); b.appendChild(tr);
          b.addEventListener('click', function () { var r = K.range(period); K.showHistory({ category: x.category, type: 'out', from: r ? r.from : '', to: r ? r.to : '' }); });
          li.appendChild(b); ul.appendChild(li);
        });
        box.appendChild(ul);
      }
      var wk = C.lastNDays(7, t), days = C.dailySpend(st.entries, wk.from, wk.to), wmax = Math.max.apply(null, days.map(function (x) { return x.paise; }).concat([100])), wbox = $('week'); K.clear(wbox);
      var wsum = days.reduce(function (a, x) { return a + x.paise; }, 0), free = days.filter(function (x) { return !x.paise; }).length;
      $('wk-tot').textContent = inr(wsum);
      days.forEach(function (x, i) {
        var now = x.date === t, b = E('button', 'wcol' + (now ? ' today' : '')); b.type = 'button';
        b.setAttribute('aria-label', (now ? 'Today' : K.WD[C.parseISO(x.date).getDay()] + ' ' + K.dayMonth(x.date)) + ', ' + inr(x.paise) + ' spent. Show entries');
        b.appendChild(E('span', 'v', x.paise ? K.inrShort(x.paise) : ''));
        var bar = E('span', 'b'); bar.style.height = (x.paise ? Math.max(3, 92 * x.paise / wmax) : 3) + 'px'; bar.style.setProperty('--i', String(i)); b.appendChild(bar);
        b.appendChild(E('span', 'd', now ? 'Today' : K.WD[C.parseISO(x.date).getDay()]));
        b.addEventListener('click', function () { K.showHistory({ from: x.date, to: x.date }); });
        wbox.appendChild(b);
      });
      var wa = C.buildAlerts(st, t).filter(function (x) { return x.id === 'week'; })[0];
      $('wk-cap').textContent = wa ? K.dash(wa.text) : free + ' no-spend ' + K.plural(free, 'day', 'days') + ' in the last 7.';
      var tips = C.coachTips(st, t), tl = $('tips'); K.clear(tl);
      if (!tips.length) tl.appendChild(E('li', 'empty', 'Add a few more entries and ideas show up here.'));
      tips.forEach(function (x) { tl.appendChild(E('li', '', K.dash(x))); });
    }
    // alerts: trouble first; goal alerts carry the goal name, what is saved and a meter. o.max folds the rest (returns how many are folded)
    function glyph(level) {
      var s = K.S('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
      s.appendChild(K.S('circle', { cx: 12, cy: 12, r: 9 })); s.appendChild(K.S('path', { d: K.LV[level] })); return s;
    }
    function alerts(st, t, o) {
      o = o || {};
      var list = C.buildAlerts(st, t).filter(function (x) { return x.id !== 'week' && !(o.skip && o.skip(x)); });
      list = list.filter(function (x) { return x.level === 'warn'; }).concat(list.filter(function (x) { return x.level !== 'warn'; }));
      if (o.first) list = list.filter(function (x) { return x.id === o.first; }).concat(list.filter(function (x) { return x.id !== o.first; }));
      return alertList($('alerts'), list, st, t, o);
    }
    // draw given alerts into any list; o.detail adds the alert's own detail line to alerts that are not about a goal
    function alertList(ul, list, st, t, o) {
      o = o || {}; var sts = C.goalStatuses(st, t); K.clear(ul);
      list.forEach(function (x, i) {
        var g = K.alertGoal(x), s = g ? sts.filter(function (y) { return y.goal.id === g.id; })[0] : null, go = K.alertGo(x);
        var li = E('li', o.first === x.id ? 'lead' : ''), el = E('button', 'al ' + x.level); el.type = 'button'; el.addEventListener('click', go);
        if (o.max && !o.open && i >= o.max) li.hidden = true;
        var tt = E('span', 'al-t'); if (x.level !== 'info') tt.appendChild(glyph(x.level)); tt.appendChild(E('span', '', K.dash(x.text))); el.appendChild(tt);
        if (s && !o.plain) {
          el.appendChild(E('span', 'al-d', g.name + ' · ' + inr(s.savedPaise) + ' of ' + inr(g.targetPaise)));
          el.appendChild(meter(s.pctExact, g.name + ' progress', s.state === 'overdue' || s.state === 'due' ? 'warn' : ''));
        }
        else if (!s && o.detail && x.detail) el.appendChild(E('span', 'al-d', K.dash(x.detail)));
        el.appendChild(K.chev()); li.appendChild(el); ul.appendChild(li);
      });
      return o.max && !o.open ? Math.max(0, list.length - o.max) : 0;
    }
    // shrink a one-line figure (the balance) until it fits its box; nothing wraps or breaks inside a number
    function fit(el, min) {
      if (!el) return; el.style.fontSize = '';
      var cw = el.clientWidth, w = el.scrollWidth; if (!cw || w <= cw) return;
      el.style.fontSize = Math.max(min || 24, Math.floor(parseFloat(getComputedStyle(el).fontSize) * cw / w)) + 'px';
    }
    return { goals: goals, miles: miles, stats: stats, alerts: alerts, alertList: alertList, meter: meter, inPeriod: inPeriod, fit: fit };
  };
})();
