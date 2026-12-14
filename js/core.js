/* MoneyWise core: pure logic (no DOM). Works in the browser (window.MW) and in Node (module.exports). */
(function () {
  'use strict';

  // ---------- Categories ----------
  const IN_CATS = [
    { id: 'pocket', label: 'Pocket money', color: 'var(--c-pocket)' },
    { id: 'gift', label: 'Gift', color: 'var(--c-gift)' },
    { id: 'earned', label: 'Earned (part-time)', color: 'var(--c-earned)' },
    { id: 'other_in', label: 'Other income', color: 'var(--c-other_in)' }
  ];
  const OUT_CATS = [
    { id: 'food', label: 'Food & snacks', color: 'var(--c-food)', plural: true },
    { id: 'travel', label: 'Travel', color: 'var(--c-travel)' },
    { id: 'books', label: 'Books & stationery', color: 'var(--c-books)', plural: true },
    { id: 'fun', label: 'Entertainment', color: 'var(--c-fun)' },
    { id: 'shopping', label: 'Shopping', color: 'var(--c-shopping)' },
    { id: 'recharge', label: 'Mobile recharge', color: 'var(--c-recharge)' },
    { id: 'other_out', label: 'Other', color: 'var(--c-other_out)' },
    { id: 'savings', label: 'Savings (for a goal)', color: 'var(--c-savings)' }
  ];
  // money that moves between you and a friend: it changes what is in hand, but it is neither income nor spending
  const LOAN_CATS = [
    { id: 'lent', label: 'I lent', type: 'out', dir: 1 },
    { id: 'got_back', label: 'Paid back to me', type: 'in', dir: -1 },
    { id: 'borrowed', label: 'I borrowed', type: 'in', dir: -1 },
    { id: 'paid_back', label: 'I paid back', type: 'out', dir: 1 }
  ];
  const CAT = {};
  IN_CATS.forEach(function (c) { c.type = 'in'; CAT[c.id] = c; });
  OUT_CATS.forEach(function (c) { c.type = 'out'; CAT[c.id] = c; });
  LOAN_CATS.forEach(function (c) { c.loan = true; CAT[c.id] = c; });
  const MAX_PERSON = 30;

  const MAX_ENTRY_PAISE = 100000 * 100;     // ₹1,00,000
  const MAX_GOAL_PAISE = 1000000 * 100;     // ₹10,00,000
  const MIN_DATE = '2000-01-01';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // ---------- Dates (always LOCAL time; never new Date('YYYY-MM-DD'), which parses as UTC) ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayISO(now) { return fmtISO(now || new Date()); }
  function parseISO(s) {
    if (typeof s !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null; // 31 Feb etc.
    return dt;
  }
  function daysBetween(a, b) {
    const A = parseISO(a), B = parseISO(b);
    return Math.round((B - A) / 86400000); // local midnights -> DST-safe
  }
  function addDays(iso, n) {
    const d = parseISO(iso);
    d.setDate(d.getDate() + n);
    return fmtISO(d);
  }
  function lastNDays(n, today) { return { from: addDays(today, -(n - 1)), to: today }; } // today + previous n-1 days
  function inRange(date, from, to) { return date >= from && date <= to; } // ISO strings compare correctly
  function formatDate(iso, today) {
    const d = parseISO(iso);
    if (!d) return iso;
    const showYear = !today || iso.slice(0, 4) !== today.slice(0, 4);
    return d.getDate() + ' ' + MON[d.getMonth()] + (showYear ? ' ' + d.getFullYear() : '');
  }
  function monthLabel(iso) { const d = parseISO(iso); return MONTHS[d.getMonth()]; }

  // ---------- Money (integer paise) ----------
  const NF0 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const NF2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function formatINR(paise) {
    const neg = paise < 0;
    const a = Math.abs(paise);
    const s = a % 100 === 0 ? NF0.format(a / 100) : NF2.format(a / 100);
    return (neg ? '-' : '') + '₹' + s;
  }
  function parseAmount(raw, maxPaise) {
    let s = String(raw == null ? '' : raw).trim();
    if (s === '') return { ok: false, error: 'Enter an amount.' };
    if (/^-/.test(s)) return { ok: false, error: "Amount can't be negative." };
    // thousands separators: Indian (1,00,000) or international (100,000) grouping only
    if (/^(\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return { ok: false, error: 'Use a number like 120 or 49.50.' };
    const parts = s.split('.');
    const paise = parseInt(parts[0], 10) * 100 + (parts[1] ? parseInt((parts[1] + '0').slice(0, 2), 10) : 0);
    if (paise <= 0) return { ok: false, error: 'Amount must be more than ₹0.' };
    if (paise > maxPaise) return { ok: false, error: "That's more than " + formatINR(maxPaise) + ' - check the amount.' };
    return { ok: true, paise: paise };
  }

  // ---------- Validation ----------
  function checkDate(s, today) {
    if (!s) return 'Pick a date.';
    const d = parseISO(s);
    if (!d) return "That date doesn't exist.";
    if (s > today) return "Date can't be in the future.";
    if (s < MIN_DATE) return 'Date looks too old.';
    return null;
  }
  function validateEntry(input, today, goals) {
    const errors = {};
    const v = {};
    const e = checkDate(input.date, today);
    if (e) errors.date = e; else v.date = input.date;

    if (input.type !== 'in' && input.type !== 'out') errors.type = 'Choose Spent, Got, Saved or Friends.';
    else v.type = input.type;

    const cat = CAT[input.category];
    if (!input.category) errors.category = 'Pick a category.';
    else if (!cat || cat.type !== input.type) errors.category = 'Pick a category that matches Spent or Got.';
    else v.category = input.category;

    if (cat && cat.loan) {
      const who = String(input.person == null ? '' : input.person).trim().replace(/\s+/g, ' ');
      if (!who) errors.person = 'Whose money is it? Type a name.';
      else if (who.length > MAX_PERSON) errors.person = 'Name is too long (max ' + MAX_PERSON + ' characters).';
      else v.person = who;
    }

    if (v.category === 'savings') {
      const list = goals || [];
      if (!list.length) errors.goalId = 'Create a goal first, then save towards it.';
      else if (!list.some(function (g) { return g.id === input.goalId; })) errors.goalId = 'Choose which goal this is for.';
      else v.goalId = input.goalId;
    }

    const a = parseAmount(input.amount, MAX_ENTRY_PAISE);
    if (!a.ok) errors.amount = a.error; else v.amountPaise = a.paise;

    const note = String(input.note == null ? '' : input.note).trim();
    if (note.length > 100) errors.note = 'Note is too long (max 100 characters).';
    else v.note = note;

    return { ok: Object.keys(errors).length === 0, value: v, errors: errors };
  }
  function validateGoal(input, today) {
    const errors = {};
    const v = {};
    const name = String(input.name == null ? '' : input.name).trim();
    if (name.length > 40) errors.name = 'Goal name is too long (max 40 characters).';
    else v.name = name || 'My goal';

    const a = parseAmount(input.target, MAX_GOAL_PAISE);
    if (!a.ok) errors.target = a.error; else v.targetPaise = a.paise;

    if (!input.deadline) errors.deadline = 'Pick a target date.';
    else if (!parseISO(input.deadline)) errors.deadline = "That date doesn't exist.";
    else if (input.deadline <= today) errors.deadline = 'Goal date must be in the future.';
    else if (daysBetween(today, input.deadline) > 1826) errors.deadline = 'Pick a date within the next 5 years.';
    else v.deadline = input.deadline;

    return { ok: Object.keys(errors).length === 0, value: v, errors: errors };
  }
  function validateBudget(raw) {
    const a = parseAmount(raw, MAX_ENTRY_PAISE);
    return a.ok ? { ok: true, paise: a.paise } : { ok: false, error: a.error };
  }
  function validateFilter(f) {
    const errors = {};
    if (f.from && !parseISO(f.from)) errors.from = "'From' date doesn't exist.";
    if (f.to && !parseISO(f.to)) errors.to = "'To' date doesn't exist.";
    if (!errors.from && !errors.to && f.from && f.to && f.from > f.to) errors.range = "'From' date is after 'To' date.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  // ---------- Entries ----------
  function sortEntries(entries) {
    return entries.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      if ((a.createdAt || 0) !== (b.createdAt || 0)) return (b.createdAt || 0) - (a.createdAt || 0);
      return a.id < b.id ? 1 : -1;
    });
  }
  function filterEntries(entries, f) {
    const q = String(f.q || '').trim().toLowerCase();
    return entries.filter(function (e) {
      if (f.type && f.type !== 'all' && e.type !== f.type) return false;
      if (f.category && f.category !== 'all' && e.category !== f.category) return false;
      if (f.from && e.date < f.from) return false;
      if (f.to && e.date > f.to) return false;
      if (q) {
        const hay = [e.note || '', e.person || '', CAT[e.category] ? CAT[e.category].label : '', String(e.amountPaise / 100), e.date].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }
  function isLoan(e) { return !!(CAT[e.category] && CAT[e.category].loan); }
  function isIncome(e) { return e.type === 'in' && !isLoan(e); }
  function isSpend(e) { return e.type === 'out' && e.category !== 'savings' && !isLoan(e); }
  function isSaving(e) { return e.type === 'out' && e.category === 'savings'; }
  // in hand = got − spent − saved − (lent − paid back to me) + (borrowed − I paid back)
  function totals(entries) {
    let inP = 0, spent = 0, saved = 0, lent = 0, owe = 0;
    entries.forEach(function (e) {
      const c = e.category;
      if (c === 'lent') lent += e.amountPaise;
      else if (c === 'got_back') lent -= e.amountPaise;
      else if (c === 'borrowed') owe += e.amountPaise;
      else if (c === 'paid_back') owe -= e.amountPaise;
      else if (e.type === 'in') inP += e.amountPaise;
      else if (isSaving(e)) saved += e.amountPaise;
      else spent += e.amountPaise;
    });
    return { inPaise: inP, spentPaise: spent, savedPaise: saved, lentPaise: lent, owePaise: owe, balancePaise: inP - spent - saved - lent + owe };
  }
  // what is still open with each friend: net > 0 means they owe you, < 0 means you owe them.
  // since = the day the balance last moved off zero, so "for N days" counts from when the debt began.
  function loans(entries, today) {
    const by = {};
    entries.filter(isLoan).slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0); }).forEach(function (e) {
      const name = String(e.person || 'A friend'), key = name.toLowerCase();
      const p = by[key] || (by[key] = { person: name, net: 0, since: null, last: null });
      p.person = name;
      const before = p.net;
      p.net += CAT[e.category].dir * e.amountPaise;
      if (p.net === 0) p.since = null; else if (before === 0 || Math.sign(before) !== Math.sign(p.net)) p.since = e.date;
      p.last = e.date;
    });
    return Object.keys(by).map(function (k) { const p = by[k]; p.days = p.since ? daysBetween(p.since, today) : 0; return p; })
      .filter(function (p) { return p.net !== 0; })
      .sort(function (a, b) { return b.days - a.days || Math.abs(b.net) - Math.abs(a.net); });
  }
  // when the next pocket money is due: the last one plus the usual gap between them (the median of gaps of 5+ days),
  // or a month when there is only one to go on
  function nextPocket(entries, today) {
    const days = entries.filter(function (e) { return isIncome(e) && e.category === 'pocket' && e.date <= today; }).map(function (e) { return e.date; }).sort();
    if (!days.length) return null;
    const gaps = [];
    for (let i = 1; i < days.length; i++) { const g = daysBetween(days[i - 1], days[i]); if (g >= 5) gaps.push(g); }
    gaps.sort(function (a, b) { return a - b; });
    const gap = gaps.length ? gaps[Math.floor((gaps.length - 1) / 2)] : 30, last = days[days.length - 1], due = addDays(last, gap);
    return { last: last, gap: gap, guessed: !gaps.length, due: due, inDays: daysBetween(today, due) };
  }
  function spendByCategory(entries) {
    const map = {};
    let total = 0;
    entries.forEach(function (e) {
      if (!isSpend(e)) return;
      map[e.category] = (map[e.category] || 0) + e.amountPaise;
      total += e.amountPaise;
    });
    const list = Object.keys(map).map(function (id) {
      return { category: id, label: CAT[id] ? CAT[id].label : id, color: CAT[id] ? CAT[id].color : '#999', plural: !!(CAT[id] && CAT[id].plural), paise: map[id], exact: map[id] * 100 / total };
    }).sort(function (a, b) { return b.paise - a.paise; });
    // largest-remainder rounding so the shown percentages add up to exactly 100
    let sum = 0;
    list.forEach(function (x) { x.pct = Math.floor(x.exact); sum += x.pct; });
    list.slice().sort(function (a, b) { return (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)); })
      .slice(0, total ? 100 - sum : 0).forEach(function (x) { x.pct += 1; });
    return { list: list, totalPaise: total };
  }
  function dailySpend(entries, from, to) {
    const out = [];
    for (let d = from; d <= to; d = addDays(d, 1)) out.push({ date: d, paise: 0 });
    const idx = {};
    out.forEach(function (o, i) { idx[o.date] = i; });
    entries.forEach(function (e) { if (isSpend(e) && idx[e.date] !== undefined) out[idx[e.date]].paise += e.amountPaise; });
    return out;
  }
  function spendBetween(entries, from, to) {
    let s = 0;
    entries.forEach(function (e) { if (isSpend(e) && inRange(e.date, from, to)) s += e.amountPaise; });
    return s;
  }
  function monthRange(today, offset) {
    const d = parseISO(today);
    const first = new Date(d.getFullYear(), d.getMonth() + (offset || 0), 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    return { from: fmtISO(first), to: fmtISO(last) };
  }
  function monthSpend(entries, today) { const r = monthRange(today, 0); return spendBetween(entries, r.from, r.to); }

  // ---------- Goals ----------
  function goalStatus(goal, entries, today) {
    let saved = 0;
    entries.forEach(function (e) { if (isSaving(e) && e.goalId === goal.id) saved += e.amountPaise; });
    const needed = Math.max(goal.targetPaise - saved, 0);
    const daysLeft = daysBetween(today, goal.deadline);
    const exact = Math.min(saved * 100 / goal.targetPaise, 100);
    let state;
    if (needed === 0) state = 'reached';
    else if (daysLeft > 0) state = 'active';
    else if (daysLeft === 0) state = 'due';
    else state = 'overdue';
    return {
      goal: goal, state: state, savedPaise: saved, neededPaise: needed, daysLeft: daysLeft,
      pctExact: exact, pct: state === 'reached' ? 100 : Math.floor(exact),
      perDayRupees: state === 'active' ? Math.ceil(needed / (daysLeft * 100)) : null
    };
  }
  function goalStatuses(state, today) {
    return state.goals.map(function (g) { return goalStatus(g, state.entries, today); }).sort(function (a, b) {
      const ra = a.state === 'reached' ? 1 : 0, rb = b.state === 'reached' ? 1 : 0;
      if (ra !== rb) return ra - rb;
      return a.goal.deadline < b.goal.deadline ? -1 : a.goal.deadline > b.goal.deadline ? 1 : 0;
    });
  }

  // ---------- Today's plan ----------
  // How much can be spent today, and what each goal needs today. Both are worked out from the start of
  // the day (today's own entries are added back), so they stay put while the day's entries come in.
  // With a budget: what is left of it ÷ days left in the month (today counts), never more than is in hand.
  // Without one: money in hand minus what the goals need this month, ÷ the same days.
  function dayPlan(state, today) {
    const entries = state.entries, daysLeft = daysBetween(today, monthRange(today, 0).to) + 1;
    let spentToday = 0, savedToday = 0;
    entries.forEach(function (e) { if (e.date !== today) return; if (isSpend(e)) spentToday += e.amountPaise; else if (isSaving(e)) savedToday += e.amountPaise; });
    const goals = goalStatuses(state, today).filter(function (s) { return s.state !== 'reached' || entries.some(function (e) { return e.date === today && e.goalId === s.goal.id; }); }).map(function (s) {
      let mine = 0;
      entries.forEach(function (e) { if (isSaving(e) && e.goalId === s.goal.id && e.date === today) mine += e.amountPaise; });
      const start = s.neededPaise + mine, days = Math.max(s.daysLeft, 0);
      const perDay = days > 0 ? Math.ceil(start / days / 100) * 100 : start;
      return { goal: s.goal, state: days > 0 ? 'active' : s.daysLeft === 0 ? 'due' : 'overdue', daysLeft: s.daysLeft, todayPaise: perDay, savedTodayPaise: mine,
        reservePaise: Math.min(start, days > 0 ? perDay * Math.min(days, daysLeft) : start) };
    }).filter(function (g) { return g.todayPaise > 0; });
    const cash = totals(entries).balancePaise + spentToday + savedToday;
    const reserve = goals.reduce(function (a, g) { return a + g.reservePaise; }, 0);
    let pool, basis;
    if (state.budget) {
      const left = state.budget.monthlyPaise - (monthSpend(entries, today) - spentToday);
      const free = cash - savedToday; // money put into goals today is not spendable
      basis = free < left ? 'cash' : 'budget'; pool = Math.min(left, free);
    } else { basis = 'cash'; pool = cash - reserve; }
    const perDay = Math.max(0, Math.floor(pool / daysLeft / 100) * 100);
    return { daysLeft: daysLeft, basis: basis, poolPaise: pool, reservePaise: state.budget ? 0 : reserve, cashPaise: cash, perDayPaise: perDay,
      spentTodayPaise: spentToday, leftTodayPaise: perDay - spentToday, goals: goals };
  }

  // ---------- Streak, badges ----------
  function noSpendStreak(entries, today) {
    if (!entries.length) return 0;
    let earliest = today;
    const spendDays = {};
    entries.forEach(function (e) { if (e.date < earliest) earliest = e.date; if (isSpend(e)) spendDays[e.date] = true; });
    let n = 0;
    for (let d = today; d >= earliest; d = addDays(d, -1)) {
      if (spendDays[d]) break;
      n++;
    }
    return n;
  }
  function badges(state, today) {
    const sts = goalStatuses(state, today);
    const best = sts.reduce(function (m, s) { return Math.max(m, s.pctExact); }, 0);
    const lastM = monthRange(today, -1);
    const hadLastMonth = state.entries.some(function (e) { return inRange(e.date, lastM.from, lastM.to); });
    const underBudget = !!(state.budget && hadLastMonth && spendBetween(state.entries, lastM.from, lastM.to) <= state.budget.monthlyPaise);
    return [
      { id: 'first', label: 'First entry logged', earned: state.entries.length > 0 },
      { id: 'g25', label: '25% of a goal', earned: best >= 25 },
      { id: 'g50', label: '50% of a goal', earned: best >= 50 },
      { id: 'g75', label: '75% of a goal', earned: best >= 75 },
      { id: 'g100', label: 'Goal reached', earned: best >= 100 },
      { id: 'streak7', label: '7 no-spend days', earned: noSpendStreak(state.entries, today) >= 7 },
      { id: 'budget', label: 'Under budget last month', earned: underBudget }
    ];
  }

  // ---------- Alerts ----------
  function plural(n, one, many) { return n === 1 ? one : many; }
  function buildAlerts(state, today) {
    const alerts = [];
    const entries = state.entries;
    const sts = goalStatuses(state, today);

    // 1. Goal alerts (date-based)
    if (!sts.length) {
      alerts.push({ id: 'goal-none', level: 'info', text: 'Set a savings goal to get a daily saving target.' });
    }
    sts.slice(0, 3).forEach(function (s) {
      const detail = s.goal.name + ' - ' + formatINR(s.savedPaise) + ' of ' + formatINR(s.goal.targetPaise) + ' saved';
      if (s.state === 'reached') {
        alerts.push({ id: 'goal-' + s.goal.id, level: 'good', text: "Goal reached! You've saved " + formatINR(s.savedPaise) + ' of your ' + formatINR(s.goal.targetPaise) + ' target.', detail: s.goal.name });
      } else if (s.state === 'active') {
        alerts.push({ id: 'goal-' + s.goal.id, level: 'info', text: 'Save ' + formatINR(s.perDayRupees * 100) + ' a day to reach your goal in ' + s.daysLeft + ' ' + plural(s.daysLeft, 'day', 'days') + '.', detail: detail });
      } else if (s.state === 'due') {
        alerts.push({ id: 'goal-' + s.goal.id, level: 'warn', text: 'Your goal is due today - you still need ' + formatINR(s.neededPaise) + '.', detail: detail });
      } else {
        const n = -s.daysLeft;
        alerts.push({ id: 'goal-' + s.goal.id, level: 'warn', text: 'Your goal date passed ' + n + ' ' + plural(n, 'day', 'days') + ' ago - ' + formatINR(s.neededPaise) + ' still to go. Set a new date?', detail: detail });
      }
    });

    // 2. Category share
    const sp = spendByCategory(entries);
    if (sp.list.length) {
      const top = sp.list[0];
      const verb = top.plural ? 'are' : 'is';
      const name = top.label;
      alerts.push({ id: 'share', level: top.pct >= 40 ? 'warn' : 'info', text: name + ' ' + verb + ' ' + top.pct + '% of your spending.', detail: formatINR(top.paise) + ' of ' + formatINR(sp.totalPaise) + ' spent' });
    }

    // 3. Inactivity (date-based)
    if (!entries.length) {
      alerts.push({ id: 'inactive', level: 'info', text: 'Add your first entry to start tracking.' });
    } else {
      const last = entries.reduce(function (m, e) { return e.date > m ? e.date : m; }, '0000-00-00');
      const gap = daysBetween(last, today);
      if (gap >= 3) alerts.push({ id: 'inactive', level: 'warn', text: 'No entries for ' + gap + ' days - log recent spending to keep your totals right.' });
    }

    // 3b. Money lent or borrowed that has stayed open a week or more (date-based)
    loans(entries, today).filter(function (p) { return p.days >= 7; }).slice(0, 2).forEach(function (p) {
      const amt = formatINR(Math.abs(p.net)), d = p.days + ' ' + plural(p.days, 'day', 'days');
      alerts.push({ id: 'loan-' + p.person.toLowerCase(), level: p.days >= 14 ? 'warn' : 'info', person: p.person,
        text: p.net > 0 ? p.person + ' has owed you ' + amt + ' for ' + d + '.' : 'You have owed ' + p.person + ' ' + amt + ' for ' + d + '.' });
    });

    // 4. This week (last 7 days incl. today) vs the 7 days before
    const wk = lastNDays(7, today);
    const prev = { from: addDays(wk.from, -7), to: addDays(wk.from, -1) };
    const thisW = spendBetween(entries, wk.from, wk.to);
    const prevW = spendBetween(entries, prev.from, prev.to);
    if (thisW || prevW) {
      let t = 'This week (last 7 days) you spent ' + formatINR(thisW);
      if (prevW) {
        const diff = thisW - prevW;
        t += diff === 0 ? ', the same as the 7 days before.' : ', ' + formatINR(Math.abs(diff)) + (diff > 0 ? ' more' : ' less') + ' than the 7 days before.';
      } else t += '.';
      alerts.push({ id: 'week', level: thisW > prevW && prevW ? 'warn' : 'info', text: t });
    }

    // 5. Negative balance
    const tot = totals(entries);
    if (tot.balancePaise < 0) alerts.push({ id: 'negative', level: 'warn', text: 'You are ' + formatINR(-tot.balancePaise) + ' short: more has gone out (spent, saved or lent) than has come in.' });

    // 6. Budget
    if (state.budget) {
      const used = monthSpend(entries, today);
      const pct = Math.floor(used * 100 / state.budget.monthlyPaise);
      const m = monthLabel(today);
      if (used > state.budget.monthlyPaise) alerts.push({ id: 'budget', level: 'warn', text: "You're " + formatINR(used - state.budget.monthlyPaise) + ' over your ' + m + ' budget.' });
      else if (pct >= 80) alerts.push({ id: 'budget', level: 'warn', text: "You've used " + pct + '% of your ' + formatINR(state.budget.monthlyPaise) + ' budget for ' + m + '.' });
    }
    return alerts;
  }

  // ---------- Rule-based coach (no AI, no network) ----------
  function coachTips(state, today) {
    const tips = [];
    const entries = state.entries;
    const sts = goalStatuses(state, today).filter(function (s) { return s.state !== 'reached'; });
    const target = sts[0];

    if (target) {
      const win = lastNDays(30, today);
      let last30 = 0;
      entries.forEach(function (e) { if (isSaving(e) && e.goalId === target.goal.id && inRange(e.date, win.from, win.to)) last30 += e.amountPaise; });
      if (target.daysLeft > 0) {
        const projected = target.savedPaise + Math.round(last30 / 30 * target.daysLeft);
        if (last30 === 0) tips.push('You have not saved towards "' + target.goal.name + '" in the last 30 days. Even ' + formatINR(target.perDayRupees * 100) + ' a day would get you there by ' + formatDate(target.goal.deadline, today) + '.');
        else if (projected >= target.goal.targetPaise) tips.push('At your current saving pace you will reach "' + target.goal.name + '" by ' + formatDate(target.goal.deadline, today) + '. Keep going!');
        else tips.push('At your current saving pace you will have ' + formatINR(projected) + ' by ' + formatDate(target.goal.deadline, today) + ' - ' + formatINR(target.goal.targetPaise - projected) + ' short of "' + target.goal.name + '".');
      }
    }

    const win28 = lastNDays(28, today);
    const recent = spendByCategory(entries.filter(function (e) { return inRange(e.date, win28.from, win28.to); }));
    if (recent.list.length) {
      const top = recent.list[0];
      const weekly = Math.round(top.paise / 4 * 0.2 / 100) * 100;
      if (weekly > 0) tips.push('Trimming ' + top.label + ' by 20% would free about ' + formatINR(weekly) + ' a week' + (target ? ' - put it towards "' + target.goal.name + '".' : '.'));
    }

    const spends = entries.filter(isSpend);
    if (spends.length >= 5) {
      const byDay = [0, 0, 0, 0, 0, 0, 0];
      let all = 0;
      spends.forEach(function (e) { byDay[parseISO(e.date).getDay()] += e.amountPaise; all += e.amountPaise; });
      let best = 0;
      byDay.forEach(function (v, i) { if (v > byDay[best]) best = i; });
      tips.push(DAYS[best] + 's are your biggest spending day (' + Math.round(byDay[best] * 100 / all) + '% of your spending).');
    }

    const w30 = lastNDays(30, today);
    const big = spends.filter(function (e) { return inRange(e.date, w30.from, w30.to); }).sort(function (a, b) { return b.amountPaise - a.amountPaise; })[0];
    if (big) tips.push('Biggest expense in the last 30 days: ' + formatINR(big.amountPaise) + ' on ' + CAT[big.category].label + ' (' + formatDate(big.date, today) + ')' + (big.note ? ' - ' + big.note : '') + '.');

    if (!tips.length) tips.push('Add a few entries and a goal - tips appear here from your own numbers.');
    return tips.slice(0, 4);
  }

  // ---------- Stored-state sanitising (used for load and import) ----------
  function normalizeState(o) {
    if (!o || typeof o !== 'object') return null;
    const seenG = {};
    const goals = (Array.isArray(o.goals) ? o.goals : []).filter(function (g) {
      if (!g || typeof g.id !== 'string' || seenG[g.id]) return false;
      if (!Number.isInteger(g.targetPaise) || g.targetPaise <= 0 || g.targetPaise > MAX_GOAL_PAISE || !parseISO(g.deadline)) return false;
      seenG[g.id] = true;
      return true;
    }).map(function (g) {
      return { id: g.id, name: String(g.name || 'My goal').slice(0, 40), targetPaise: g.targetPaise, deadline: g.deadline, createdAt: +g.createdAt || Date.now(), sample: !!g.sample };
    });
    const seenE = {};
    const entries = (Array.isArray(o.entries) ? o.entries : []).filter(function (e) {
      if (!e || typeof e.id !== 'string' || seenE[e.id]) return false;
      const cat = CAT[e.category];
      if (!parseISO(e.date) || (e.type !== 'in' && e.type !== 'out') || !cat || cat.type !== e.type) return false;
      if (!Number.isInteger(e.amountPaise) || e.amountPaise <= 0 || e.amountPaise > MAX_ENTRY_PAISE) return false;
      if (e.category === 'savings' && !seenG[e.goalId]) return false;
      seenE[e.id] = true;
      return true;
    }).map(function (e) {
      const out = { id: e.id, date: e.date, type: e.type, category: e.category, amountPaise: e.amountPaise, note: String(e.note || '').slice(0, 100), createdAt: +e.createdAt || 0, updatedAt: +e.updatedAt || 0 };
      if (e.category === 'savings') out.goalId = e.goalId;
      if (CAT[e.category].loan) out.person = String(e.person || '').trim().slice(0, MAX_PERSON) || 'A friend';
      if (e.sample) out.sample = true;
      return out;
    });
    const b = o.budget && Number.isInteger(o.budget.monthlyPaise) && o.budget.monthlyPaise > 0 && o.budget.monthlyPaise <= MAX_ENTRY_PAISE ? { monthlyPaise: o.budget.monthlyPaise } : null;
    const st = { entries: entries, goals: goals, budget: b };
    if (parseISO(o.sampleAnchor) && hasSampleData(st)) st.sampleAnchor = o.sampleAnchor;
    return st;
  }
  function hasSampleData(st) {
    return st.entries.some(function (e) { return e.sample; }) || st.goals.some(function (g) { return g.sample; });
  }
  // Fictional sample data is written relative to the day it was made (sampleAnchor). On a later
  // (or earlier) day, shift every sample date by the same number of days so the demo always reads
  // as "today": goal 20 days out, last entry yesterday. The user's own entries are never moved.
  // Returns true when anything changed (the caller saves).
  function reanchorSample(st, today) {
    if (!hasSampleData(st)) { const had = 'sampleAnchor' in st; delete st.sampleAnchor; return had; }
    let anchor = parseISO(st.sampleAnchor) ? st.sampleAnchor : null;
    if (!anchor) { // saved before anchors existed: the newest sample entry was "yesterday"
      const last = st.entries.filter(function (e) { return e.sample; }).map(function (e) { return e.date; }).sort().pop();
      if (!last) { st.sampleAnchor = today; return true; }
      anchor = addDays(last, 1);
    }
    const shift = daysBetween(anchor, today);
    if (!shift) { if (st.sampleAnchor === today) return false; st.sampleAnchor = today; return true; }
    st.entries.forEach(function (e) {
      if (!e.sample) return;
      e.date = addDays(e.date, shift);
      if (e.date > today) e.date = today; // never let the demo create future entries
    });
    st.goals.forEach(function (g) { if (g.sample) g.deadline = addDays(g.deadline, shift); });
    st.sampleAnchor = today;
    return true;
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  const MW = {
    IN_CATS: IN_CATS, OUT_CATS: OUT_CATS, LOAN_CATS: LOAN_CATS, CAT: CAT, MAX_PERSON: MAX_PERSON, MAX_ENTRY_PAISE: MAX_ENTRY_PAISE, MAX_GOAL_PAISE: MAX_GOAL_PAISE,
    todayISO: todayISO, parseISO: parseISO, fmtISO: fmtISO, daysBetween: daysBetween, addDays: addDays, lastNDays: lastNDays,
    inRange: inRange, formatDate: formatDate, monthLabel: monthLabel, monthRange: monthRange,
    formatINR: formatINR, parseAmount: parseAmount,
    validateEntry: validateEntry, validateGoal: validateGoal, validateBudget: validateBudget, validateFilter: validateFilter,
    sortEntries: sortEntries, filterEntries: filterEntries, isSpend: isSpend, isSaving: isSaving, isLoan: isLoan, isIncome: isIncome, totals: totals, loans: loans, nextPocket: nextPocket,
    spendByCategory: spendByCategory, dailySpend: dailySpend, spendBetween: spendBetween, monthSpend: monthSpend,
    goalStatus: goalStatus, goalStatuses: goalStatuses, noSpendStreak: noSpendStreak, badges: badges,
    dayPlan: dayPlan, buildAlerts: buildAlerts, coachTips: coachTips, normalizeState: normalizeState, hasSampleData: hasSampleData, reanchorSample: reanchorSample, newId: newId
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MW;
  else { window.MW = window.MW || {}; window.MW.core = MW; }
})();
