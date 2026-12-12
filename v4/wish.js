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
    var sts = C.goalStatuses(st, t), box = $('wish'), sw = $('wishes'); K.clear(box); K.clear(sw);
    $('first').hidden = st.entries.length > 0;
    if (!sts.some(function (s) { return s.goal.id === sel; })) sel = sts[0] ? sts[0].goal.id : '';
    sw.hidden = sts.length < 2;
    sts.forEach(function (s) {
      var b = E('button', 'chip', s.goal.name); b.type = 'button'; b.setAttribute('aria-pressed', String(s.goal.id === sel));
      b.addEventListener('click', function () { sel = s.goal.id; render(K); }); sw.appendChild(b);
    });
    var cur = sts.filter(function (s) { return s.goal.id === sel; })[0];
    var art = E('article', 'wish' + (cur ? ' ' + cur.state : ' none'));
    if (!cur) {
      var pe = E('div', 'poster none'); pe.appendChild(E('p', 'kick', 'Nothing to save for yet')); var pt0 = E('div', 'pt'); pt0.appendChild(E('span', 'pl', 'Your wish')); pe.appendChild(pt0); art.appendChild(pe);
      var ac0 = E('div', 'acts'); ac0.appendChild(K.btn('Name a wish', 'btn solid grow', function () { K.openGoal(null); })); art.appendChild(ac0);
      box.appendChild(art); P.alerts(st, t, { skip: function (x) { return x.id === 'goal-none'; } }); requestAnimationFrame(fit); return;
    }
    var g = cur.goal, pct = cur.pctExact, poster = E('div', 'poster ' + cur.state);
    art.setAttribute('data-goal', g.id);
    poster.appendChild(E('p', 'kick', cur.state === 'reached' ? 'Got it' : 'Saving for'));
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
    art.appendChild(acts); box.appendChild(art);
    P.alerts(st, t, { first: 'goal-' + g.id, plain: true, skip: function (x) { return x.id === 'goal-none' || (x.id.indexOf('goal-') === 0 && x.id !== 'goal-' + g.id); } });
    requestAnimationFrame(fit);
  }

  function render(k) {
    var st = k.state(), t = k.today();
    renderBalance(st); renderWish(st, t); P.goals(st, t); P.stats(st, t, catPeriod);
  }

  MW.kit.start({
    name: '', home: 'wish', feedTab: 'history', goalsTab: 'wish', statsTab: 'stats',
    tabs: { wish: 'Wishlist', history: 'History', stats: 'Stats', settings: 'Settings' },
    boot: function (k) {
      K = k; C = k.C; $ = k.$; E = k.E; S = k.S; inr = k.inr; P = MW.panels(k);
      document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catPeriod = b.getAttribute('data-p'); P.stats(K.state(), K.today(), catPeriod); }); });
      var lastW = window.innerWidth, rz = null;
      window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rz); rz = setTimeout(function () { fit(); P.fit($('bal'), 24); }, 100); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    },
    onShow: function (tab) { if (tab === 'wish') setTimeout(function () { fit(); P.fit($('bal'), 24); }, 0); },
    render: render
  });
})();
