/* MoneyWise Check (v4): decide before you spend.
   Check   = type the price of something you're about to buy. Before you type: where you stand (balance, budget, alerts).
             As you type: what it would do (balance, this month's budget, that category's share, your nearest goal),
             summed up as Fits / Think twice / Over budget / Can't afford it. Then log it, or skip it.
   History = every entry.  Goals = progress per goal.  Stats = totals, categories, the last 7 days, what you skipped.
   Built on js/appkit.js (same ids as the main app). Skips are this view's own record, kept in their own storage key. */
(function () {
  'use strict';
  var K, C, $, E, clear, inr;
  var amt = '', cat = '', catP = 'all', sheetCount = -1;
  var MAX = 100000 * 100, SKIPS = 'moneywise:check-skips', memSkips = null;

  function money(p) { return p < 0 ? '−' + inr(-p) : inr(p); }
  function monthName() { return K.MONTH[C.parseISO(K.today()).getMonth()]; }

  // ---------- skips: purchases you checked and then didn't make ----------
  function validSkip(x) { return x && typeof x.d === 'string' && !!C.parseISO(x.d) && Number.isInteger(x.p) && x.p > 0 && x.p <= MAX; }
  function skips() {
    if (memSkips) return memSkips;
    try { var a = JSON.parse(localStorage.getItem(SKIPS) || '[]'); memSkips = Array.isArray(a) ? a.filter(validSkip) : []; } catch (e) { memSkips = []; }
    return memSkips;
  }
  function saveSkips(a) { memSkips = a; try { if (a.length) localStorage.setItem(SKIPS, JSON.stringify(a)); else localStorage.removeItem(SKIPS); } catch (e) { /* storage blocked: keep in memory */ } }

  // ---------- the amount ----------
  function clean(s) {
    s = String(s).replace(/[^\d.]/g, '');
    var i = s.indexOf('.'); if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
    if (s.charAt(0) === '.') s = '0' + s;
    s = s.replace(/^0+(?=\d)/, '');
    var p = s.split('.');
    return p[0].length > 6 || (p[1] && p[1].length > 2) ? null : s;
  }
  function shown(raw) { if (!raw) return ''; var p = raw.split('.'); return Number(p[0]).toLocaleString('en-IN') + (p.length > 1 ? '.' + p[1] : ''); }
  function setAmt(s) {
    var c = clean(s), inp = $('c-amount');
    if (c === null) { nudge(); inp.value = shown(amt); return; }
    amt = c; inp.value = shown(amt);
    // the number narrows (Anybody's width axis) instead of shrinking as it grows
    inp.style.fontStretch = Math.max(62, Math.min(118, 118 - (Math.max(inp.value.length, 1) - 4) * 9)) + '%';
    if (document.activeElement === inp) inp.setSelectionRange(inp.value.length, inp.value.length);
    setErr('c-err', '', 'c-amount');
    update();
  }
  function press(k) { setAmt(k === 'del' ? amt.slice(0, -1) : amt + k); }
  function nudge() { var b = $('c-amount').parentNode; b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
  function setErr(id, msg, input) { $(id).textContent = msg || ''; if (input) { if (msg) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); } }
  function reset() {
    cat = ''; document.querySelectorAll('#c-cats input').forEach(function (i) { i.checked = false; });
    setErr('c-err-cat', ''); setAmt('');
  }

  // ---------- what it would do ----------
  function preview(p) {
    var st = K.state(), t = K.today(), tot = C.totals(st.entries), bal = tot.balancePaise, after = bal - p, M = monthName(), rows = [];
    rows.push({ id: 'bal', label: 'Left to spend', from: money(bal), to: money(after), lv: after < 0 ? 'over' : 'ok', why: "You'd be " + inr(Math.max(0, -after)) + ' short.' });
    var used = C.monthSpend(st.entries, t), u2 = used + p;
    if (st.budget) {
      var lim = st.budget.monthlyPaise, pct = Math.floor(u2 * 100 / lim);
      rows.push({ id: 'budget', label: M + ' budget', from: inr(used), to: inr(u2), of: ' of ' + inr(lim), lv: u2 > lim ? 'over' : pct >= 80 ? 'care' : 'ok',
        why: u2 > lim ? "That's " + inr(u2 - lim) + ' over your ' + M + ' budget.' : "You'd have used " + pct + '% of your ' + M + ' budget.' });
    } else rows.push({ id: 'budget', label: 'Spent in ' + M, from: inr(used), to: inr(u2), lv: 'ok' });
    if (cat) {
      var pick = function (list) { var x = list.filter(function (y) { return y.category === cat; })[0]; return x ? x.pct : 0; };
      var b4 = pick(C.spendByCategory(st.entries).list), af = pick(C.spendByCategory(st.entries.concat([{ type: 'out', category: cat, amountPaise: p }])).list), lab = K.cat(cat).label;
      rows.push({ id: 'share', label: lab + ' share', from: b4 + '%', to: af + '%', lv: af >= 40 ? 'care' : 'ok', why: lab + ' would be ' + af + '% of your spending.' });
    }
    var g = C.goalStatuses(st, t).filter(function (s) { return s.state === 'active'; })[0];
    if (g) {
      var days = p / (g.perDayRupees * 100);
      rows.push({ id: 'goal', label: g.goal.name, value: days < 1 ? 'Less than a day of saving' : '≈ ' + Math.round(days) + ' ' + K.plural(Math.round(days), 'day', 'days') + ' of saving',
        lv: after < g.neededPaise ? 'care' : 'ok', why: "You'd have less than the " + inr(g.neededPaise) + ' ' + g.goal.name + ' still needs.' });
    }
    var worst = rows.some(function (r) { return r.lv === 'over'; }) ? 'over' : rows.some(function (r) { return r.lv === 'care'; }) ? 'care' : 'ok';
    var order = { over: ['bal', 'budget'], care: ['budget', 'goal', 'share'] }, lead = null;
    if (worst !== 'ok') order[worst].some(function (id) { lead = rows.filter(function (r) { return r.id === id && r.lv === worst; })[0]; return !!lead; });
    return {
      rows: rows, lv: worst,
      word: worst === 'ok' ? 'Fits' : worst === 'care' ? 'Think twice' : lead.id === 'bal' ? "Can't afford it" : 'Over budget',
      why: worst === 'ok' ? 'Fits your money' + (st.budget ? (g ? ', budget and goals.' : ' and budget.') : g ? ' and goals.' : '.') : lead.why
    };
  }

  function row(r) {
    var li = E('li', 'vr lv-' + r.lv); li.setAttribute('data-row', r.id);
    li.appendChild(E('span', 'vr-l', r.label));
    var v = E('span', 'vr-v');
    if (r.value) v.appendChild(E('b', '', r.value));
    else if (r.to == null) { v.appendChild(E('b', '', r.from)); if (r.of) v.appendChild(E('span', 'of', r.of)); }
    else {
      v.appendChild(E('span', 'from', r.from));
      v.appendChild(K.svgPath('M5 12h13M13 7l5 5-5 5', 'arr'));
      v.appendChild(E('b', '', r.to)); if (r.of) v.appendChild(E('span', 'of', r.of));
    }
    li.appendChild(v); return li;
  }

  function update() {
    var st = K.state(), t = K.today(), a = C.parseAmount(amt, 1e12), panel = $('panel'), rows = $('v-rows'), al = $('alerts');
    var typing = !!amt && a.ok;
    clear(rows); clear(al);
    if (typing) {
      var v = preview(a.paise);
      panel.className = 'panel v-' + v.lv;
      $('v-word').textContent = v.word; $('v-why').textContent = v.why; $('v-why').hidden = false;
      v.rows.forEach(function (r) { rows.appendChild(row(r)); });
      al.hidden = true; return;
    }
    panel.className = 'panel idle';
    $('v-word').textContent = 'Where you stand'; $('v-why').hidden = true;
    var tot = C.totals(st.entries), M = monthName(), used = C.monthSpend(st.entries, t);
    var bal = row({ id: 'bal', label: 'Left to spend', from: money(tot.balancePaise), lv: tot.balancePaise < 0 ? 'over' : 'ok' });
    var gotIt = K.btn('Money in', 'tbtn', function () { openSheet('in'); }, 'Add money you received');
    gotIt.insertBefore(K.svgPath('M12 5v14M5 12h14'), gotIt.firstChild); bal.appendChild(gotIt);
    bal.querySelector('b').style.setProperty('--chars', String(money(tot.balancePaise).length));
    rows.appendChild(bal);
    if (st.budget) {
      var lim = st.budget.monthlyPaise, pct = used * 100 / lim, br = row({ id: 'budget', label: M + ' budget', from: inr(used), of: ' of ' + inr(lim), lv: used > lim ? 'over' : pct >= 80 ? 'care' : 'ok' });
      var m = E('span', 'meter'), f = E('i'); f.style.width = Math.min(100, pct) + '%'; m.appendChild(f);
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(Math.min(100, Math.floor(pct)))); m.setAttribute('aria-label', M + ' budget used');
      br.appendChild(m); rows.appendChild(br);
    }
    // the budget alert is the budget row above; every other alert is listed
    al.hidden = false;
    C.buildAlerts(st, t).filter(function (x) { return x.id !== 'budget'; }).forEach(function (x) {
      var g = K.alertGoal(x), li = E('li'), b = E('button', 'al ' + x.level); b.type = 'button'; b.setAttribute('data-alert', x.id);
      var dot = E('span', 'dot'); dot.appendChild(K.svgPath(K.LV[x.level] || K.LV.info)); b.appendChild(dot);
      var tx = E('span', 'al-t'); tx.appendChild(document.createTextNode(K.dash(x.text))); if (g) tx.appendChild(E('small', '', g.name)); b.appendChild(tx);
      b.appendChild(K.chev()); b.addEventListener('click', K.alertGo(x));
      li.appendChild(b); al.appendChild(li);
    });
  }

  // ---------- log it / skip it / details ----------
  function logIt(ev) {
    ev.preventDefault();
    var t = K.today(), v = C.validateEntry({ type: 'out', category: cat, amount: amt, date: t, note: '', goalId: '' }, t, K.state().goals);
    setErr('c-err', v.errors.amount, 'c-amount');
    setErr('c-err-cat', v.errors.category ? 'Pick what it’s for.' : '');
    if (!v.ok) { if (v.errors.amount) $('c-amount').focus(); else document.querySelector('#c-cats input').focus(); return; }
    var now = Date.now(), e = { id: C.newId(), date: t, type: 'out', category: cat, amountPaise: v.value.amountPaise, note: '', createdAt: now, updatedAt: now }, tok = 'chk-' + e.id;
    K.mutate(function (s) { s.entries.push(e); }, tok);
    reset();
    K.toast('−' + inr(e.amountPaise) + ' · ' + K.cat(e.category).label, 'Undo', function () { if (K.undo(tok)) K.toast('Removed'); });
  }
  function skipIt() {
    var a = C.parseAmount(amt, MAX);
    if (!a.ok) { setErr('c-err', a.error, 'c-amount'); $('c-amount').focus(); return; }
    var x = { d: K.today(), p: a.paise }; if (cat) x.c = cat;
    saveSkips(skips().concat([x])); reset(); renderChecks();
    K.toast('Skipped. ' + inr(a.paise) + ' stays yours', 'Undo', function () { saveSkips(skips().filter(function (y) { return y !== x; })); renderChecks(); K.toast('Undone'); });
  }
  function openSheet(type) {
    sheetCount = K.state().entries.length;
    K.openEntry(null, type === 'in' ? { type: 'in', category: 'pocket' } : { type: 'out', category: cat });
    if (amt && C.parseAmount(amt, 1e12).ok) $('f-amount').value = amt;
  }

  // ---------- goals ----------
  function renderGoals() {
    var st = K.state(), t = K.today(), sts = C.goalStatuses(st, t), box = $('goal-list'); clear(box);
    if (!sts.length) {
      var em = E('div', 'goal empty-goal'); em.appendChild(E('p', '', 'Name it, price it, date it. Check will tell you what each purchase costs it.'));
      em.appendChild(K.btn('New goal', 'btn primary', function () { K.openGoal(null); })); box.appendChild(em); return;
    }
    sts.forEach(function (s) {
      var g = s.goal, late = s.state === 'overdue' || s.state === 'due', el = E('article', 'goal ' + s.state); el.setAttribute('data-goal', g.id);
      var top = E('div', 'g-top'); top.appendChild(E('h2', '', g.name));
      top.appendChild(E('span', 'g-by' + (late ? ' late' : ''), s.state === 'reached' ? 'Done' : s.state === 'due' ? 'Due today' : s.state === 'overdue' ? 'Overdue' : 'by ' + K.dayMonth(g.deadline)));
      el.appendChild(top);
      var amt2 = E('p', 'g-amt'); amt2.appendChild(E('b', '', inr(s.savedPaise))); amt2.appendChild(E('span', '', ' of ' + inr(g.targetPaise))); el.appendChild(amt2);
      var m = E('div', 'meter'), f = E('i'); f.style.width = Math.min(100, s.pctExact) + '%'; m.appendChild(f);
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-valuemin', '0'); m.setAttribute('aria-valuemax', '100'); m.setAttribute('aria-valuenow', String(s.pct)); m.setAttribute('aria-label', g.name + ' progress');
      el.appendChild(m);
      var foot = E('div', 'g-foot'); foot.appendChild(E('span', 'g-pace', K.paceLine(s)));
      var acts = E('span', 'g-acts');
      if (s.state !== 'reached') acts.appendChild(K.btn('Save', 'btn primary sm', function () { K.openEntry(null, { type: 'out', category: 'savings', goalId: g.id }); }, 'Add savings to ' + g.name));
      acts.appendChild(K.btn('Edit', 'btn sm', function () { K.openGoal(g.id); }, 'Edit goal ' + g.name));
      foot.appendChild(acts); el.appendChild(foot); box.appendChild(el);
    });
  }

  // ---------- stats ----------
  function renderFlow() {
    var tot = C.totals(K.state().entries), dl = $('flow'); clear(dl);
    [['In', tot.inPaise, 'in'], ['Spent', tot.spentPaise, 'out'], ['Saved', tot.savedPaise, 'sv']].forEach(function (x) {
      var d = E('div', 'fl ' + x[2]); d.appendChild(E('dt', '', x[0])); d.appendChild(E('dd', '', inr(x[1]))); dl.appendChild(d);
    });
  }
  function renderChecks() {
    var mo = C.monthRange(K.today(), 0), list = skips().filter(function (x) { return C.inRange(x.d, mo.from, mo.to); }), p = $('checks'); clear(p);
    if (!list.length) { p.textContent = 'Nothing skipped yet. When Check says think twice and you agree, tap Skip it.'; return; }
    var sum = list.reduce(function (s, x) { return s + x.p; }, 0);
    p.appendChild(document.createTextNode('You skipped '));
    p.appendChild(E('b', '', inr(sum)));
    p.appendChild(document.createTextNode(' across ' + list.length + ' ' + K.plural(list.length, 'purchase', 'purchases') + '. It stayed in your pocket.'));
  }
  function renderCats() {
    var st = K.state(), r = K.range(catP), list = r ? st.entries.filter(function (e) { return C.inRange(e.date, r.from, r.to); }) : st.entries;
    var sp = C.spendByCategory(list), box = $('cbars'); clear(box);
    document.querySelectorAll('#cat-p button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === catP)); });
    if (!sp.list.length) { box.appendChild(E('p', 'empty', 'No spending here yet.')); return; }
    var max = sp.list[0].paise;
    sp.list.forEach(function (x) {
      var b = E('button', 'cb'); b.type = 'button'; b.setAttribute('aria-label', x.label + ': ' + inr(x.paise) + ', ' + x.pct + '%. Show entries');
      b.appendChild(K.catIcon(x.category)); b.appendChild(E('span', 'cb-l', x.label));
      var v = E('span', 'cb-v'); v.appendChild(E('b', '', inr(x.paise))); v.appendChild(E('span', '', x.pct + '%')); b.appendChild(v);
      var tr = E('span', 'cb-t'), i = E('i'); i.style.width = Math.max(2, x.paise * 100 / max) + '%'; tr.appendChild(i); b.appendChild(tr);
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

  function render() { update(); renderGoals(); renderFlow(); renderChecks(); renderCats(); renderWeek(); }

  function buildCats() {
    var box = $('c-cats'); clear(box);
    C.OUT_CATS.filter(function (c) { return c.id !== 'savings'; }).forEach(function (c) {
      var id = 'c-cat-' + c.id, inp = E('input'); inp.type = 'radio'; inp.name = 'ccat'; inp.id = id; inp.value = c.id;
      inp.addEventListener('change', function () { cat = c.id; setErr('c-err-cat', ''); update(); });
      var lab = E('label'); lab.htmlFor = id; lab.appendChild(K.catIcon(c.id)); lab.appendChild(E('span', '', c.label));
      // tapping the chosen category again clears it
      lab.addEventListener('click', function (ev) { if (cat === c.id) { ev.preventDefault(); inp.checked = false; cat = ''; update(); } });
      box.appendChild(inp); box.appendChild(lab);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    K = window.MW.kit.start({
      name: 'Check',
      tabs: { check: 'Check', history: 'History', goals: 'Goals', stats: 'Stats', settings: 'Settings' },
      home: 'check', feedTab: 'history', goalsTab: 'goals', statsTab: 'stats',
      boot: function (k) {
        K = k; C = k.C; $ = k.$; E = k.E; clear = k.clear; inr = k.inr;
        buildCats();
        $('c-amount').addEventListener('input', function () { setAmt(this.value); });
        $('check-form').addEventListener('submit', logIt);
        $('c-skip').addEventListener('click', skipIt);
        $('btn-add').addEventListener('click', function () { openSheet('out'); });
        $('sheet-entry').addEventListener('close', function () { if (sheetCount >= 0 && K.state().entries.length > sheetCount) reset(); sheetCount = -1; });
        document.querySelectorAll('#keypad button').forEach(function (b) { b.addEventListener('click', function () { press(b.getAttribute('data-k')); }); });
        document.addEventListener('keydown', function (ev) {
          if (K.current() !== 'check' || document.querySelector('dialog[open]') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          var tag = ev.target && ev.target.tagName;
          if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
          if (/^[0-9.]$/.test(ev.key)) { press(ev.key); ev.preventDefault(); }
          else if (ev.key === 'Backspace') { press('del'); ev.preventDefault(); }
          else if (ev.key === 'Escape' && amt) reset();
          else if (ev.key === 'Enter' && tag === 'BODY') { ev.preventDefault(); $('check-form').requestSubmit(); }
        });
        document.querySelectorAll('#cat-p button').forEach(function (b) { b.addEventListener('click', function () { catP = b.getAttribute('data-p'); renderCats(); }); });
        // "Delete all data" also forgets the skips
        $('t-reset').addEventListener('click', function () { var s = K.state(); if (!s.entries.length && !s.goals.length) { saveSkips([]); renderChecks(); } });
        window.addEventListener('storage', function (ev) { if (ev.key === SKIPS) { memSkips = null; renderChecks(); } });
      },
      render: render
    });
  });
})();
