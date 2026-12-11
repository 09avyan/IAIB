/* Gullak's sentence parser. Turns "40 samosa yesterday" or "got 500 pocket money" into an entry draft,
   and "where did my money go?" into a question intent. Pure functions, no DOM, no network, no AI.
   Works in the browser (window.MW.parse) and in Node (module.exports) so it can be unit-tested. */
(function () {
  'use strict';
  var core = (typeof module !== 'undefined' && module.exports) ? require('../js/core.js') : window.MW.core;

  var MONS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var MON_RE = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
  var WD = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };

  // Category keywords. Order inside the object is the tie-break order.
  var OUT_KW = {
    food: ['food', 'snack', 'samosa', 'chai', 'tea', 'coffee', 'lunch', 'dinner', 'breakfast', 'pizza', 'burger', 'canteen', 'maggi', 'momo', 'momos', 'juice', 'ice cream', 'icecream', 'chips', 'biscuit', 'cake', 'sandwich', 'vada pav', 'pav bhaji', 'dosa', 'idli', 'chocolate', 'cold drink', 'coke', 'pepsi', 'swiggy', 'zomato', 'kfc', 'mcd', 'mcdonalds', 'dominos', 'frankie', 'noodles', 'fries', 'shake', 'meal', 'mess', 'tiffin', 'golgappa', 'pani puri', 'bhel', 'sweets', 'mithai', 'kulfi', 'lassi', 'paratha', 'biryani', 'roll', 'eat', 'ate', 'treat'],
    travel: ['auto', 'bus', 'metro', 'cab', 'uber', 'ola', 'rapido', 'train', 'petrol', 'fuel', 'travel', 'rickshaw', 'taxi', 'parking', 'fare', 'bus pass', 'toll'],
    books: ['book', 'notebook', 'pen', 'pencil', 'stationery', 'stationary', 'guide', 'xerox', 'photocopy', 'print', 'printout', 'project', 'chart paper', 'register', 'geometry', 'calculator', 'refill', 'eraser', 'copy', 'notes', 'tuition book'],
    fun: ['movie', 'film', 'game', 'gaming', 'cricket', 'match', 'netflix', 'spotify', 'prime', 'hotstar', 'party', 'fun', 'concert', 'bowling', 'arcade', 'bgmi', 'steam', 'outing', 'entertainment', 'ticket', 'show', 'fair', 'mela'],
    shopping: ['shirt', 'tshirt', 't-shirt', 'shoe', 'shoes', 'clothes', 'jeans', 'shopping', 'amazon', 'flipkart', 'myntra', 'meesho', 'bag', 'watch', 'earphones', 'earbuds', 'cover', 'phone case', 'cap', 'hoodie', 'jacket', 'gift', 'present', 'haircut', 'salon'],
    recharge: ['recharge', 'data pack', 'data', 'mobile', 'sim', 'wifi', 'jio', 'airtel', 'phone bill', 'internet', 'top up', 'topup']
  };
  var IN_KW = {
    pocket: ['pocket money', 'pocket', 'allowance', 'monthly money', 'weekly money'],
    gift: ['gift', 'gifted', 'birthday', 'diwali', 'rakhi', 'eid', 'christmas', 'shagun', 'blessing', 'from nani', 'from dadi', 'from nana', 'from dada', 'from uncle', 'from aunt'],
    earned: ['earned', 'earn', 'tutoring', 'taught', 'freelance', 'job', 'sold', 'prize', 'won', 'work', 'salary', 'stipend', 'scholarship', 'part-time', 'part time']
  };
  var IN_WORDS = ['got', 'get', 'gets', 'received', 'receive', 'recieved', 'earned', 'earn', 'allowance', 'salary', 'credited', 'refund', 'refunded', 'won', 'sold', 'gave me', 'paid me', 'sent me', 'pocket money', 'mila', 'mile', 'income', 'stipend', 'scholarship'];
  var SAVE_WORDS = ['save', 'saved', 'saving', 'gullak', 'piggy', 'put', 'deposit', 'deposited', 'towards', 'toward', 'set aside', 'kept aside'];
  var FILLER = ['spent', 'spend', 'spending', 'paid', 'pay', 'bought', 'buy', 'purchased', 'got', 'get', 'received', 'recieved', 'on', 'for', 'of', 'at', 'to', 'a', 'an', 'the', 'i', 'my', 'me', 'rs', 'rs.', 'rupees', 'rupee', 'inr', 'and', 'from', 'towards', 'toward', 'saved', 'save', 'put', 'into', 'in', 'gullak', 'today', 'with', 'some', 'by', 'was', 'it', 'just', 'kharcha', 'mila', 'mile'];

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function has(s, word) { return new RegExp('(^|[^a-z0-9])' + esc(word) + 's?(?![a-z0-9])', 'i').test(s); }
  function cut(s, m) { return s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }

  // ---------- dates ----------
  // mode 'past' (entries: a date without a year that would be in the future means last year)
  // mode 'future' (goals: a date without a year that is today or earlier means next year)
  function findDate(s, today, mode) {
    var t = core.parseISO(today), y0 = t.getFullYear(), m;
    function explicit(y, mo, d, hasYear, match) {
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return { error: "That date doesn't exist.", match: match };
      if (y < 100) y += 2000;
      var out = iso(y, mo, d);
      if (!core.parseISO(out)) return { error: "That date doesn't exist.", match: match };
      if (!hasYear && mode === 'past' && out > today) { out = iso(y - 1, mo, d); if (!core.parseISO(out)) return { error: "That date doesn't exist.", match: match }; }
      if (!hasYear && mode === 'future' && out <= today) { out = iso(y + 1, mo, d); if (!core.parseISO(out)) return { error: "That date doesn't exist.", match: match }; }
      return { date: out, match: match, explicit: true };
    }
    if ((m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(s))) return explicit(+m[1], +m[2], +m[3], true, m);
    if ((m = /(?:\b(?:on|by|till|until|before)\s+)?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/i.exec(s))) return explicit(m[3] ? +m[3] : y0, +m[2], +m[1], !!m[3], m);
    if ((m = new RegExp('(?:\\b(?:on|by|till|until|before)\\s+)?\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MON_RE + '(?:,?\\s+(\\d{4}))?(?![a-z])', 'i').exec(s))) return explicit(m[3] ? +m[3] : y0, MONS.indexOf(m[2].toLowerCase().slice(0, 3)) + 1, +m[1], !!m[3], m);
    if ((m = new RegExp('(?:\\b(?:on|by|till|until|before)\\s+)?\\b' + MON_RE + '\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b', 'i').exec(s))) return explicit(m[3] ? +m[3] : y0, MONS.indexOf(m[1].toLowerCase().slice(0, 3)) + 1, +m[2], !!m[3], m);
    if ((m = /\bday before yesterday\b/i.exec(s))) return { date: core.addDays(today, -2), match: m };
    if ((m = /\b(yesterday|yday|yest)\b/i.exec(s))) return { date: core.addDays(today, -1), match: m };
    if ((m = /\b(day after tomorrow)\b/i.exec(s))) return { date: core.addDays(today, 2), match: m };
    if ((m = /\b(tomorrow|tmrw|tmr)\b/i.exec(s))) return { date: core.addDays(today, 1), match: m };
    if ((m = /\b(today|tonight|this morning|this evening|this afternoon|just now)\b/i.exec(s))) return { date: today, match: m };
    if ((m = /\b(\d{1,3}|a|one|two|three)\s+(day|week)s?\s+ago\b/i.exec(s))) {
      var n = { a: 1, one: 1, two: 2, three: 3 }[m[1].toLowerCase()] || +m[1];
      return { date: core.addDays(today, -n * (m[2].toLowerCase() === 'week' ? 7 : 1)), match: m };
    }
    if ((m = /\b(?:in|within)\s+(\d{1,4}|a|one|two|three)\s+(day|week|month)s?\b/i.exec(s))) {
      var k = { a: 1, one: 1, two: 2, three: 3 }[m[1].toLowerCase()] || +m[1], u = m[2].toLowerCase();
      if (u === 'month') { var d = core.parseISO(today); var tgt = new Date(d.getFullYear(), d.getMonth() + k, d.getDate()); return { date: core.fmtISO(tgt), match: m }; }
      return { date: core.addDays(today, k * (u === 'week' ? 7 : 1)), match: m };
    }
    if ((m = /\b(?:by\s+)?(?:the\s+)?end of (?:the\s+)?month\b/i.exec(s))) return { date: core.monthRange(today, 0).to, match: m };
    if ((m = /\b(?:by\s+)?next month\b/i.exec(s))) return { date: core.monthRange(today, 1).to, match: m };
    if ((m = /\b(?:(on|last)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat)\b/i.exec(s))) {
      var dow = WD[m[2].toLowerCase()], diff = (t.getDay() - dow + 7) % 7;
      if (diff === 0 && m[1] && m[1].toLowerCase() === 'last') diff = 7;
      return { date: core.addDays(today, -diff), match: m };
    }
    return null;
  }

  // ---------- amount ----------
  function findAmount(s) {
    var work = s.replace(/(\d)\s*\/-/g, '$1   ');
    var re = /(^|[\s(₹:=+]|rs\.?|inr)(-?)\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(k\b)?(?=$|[\s,!?)]|\.(?!\d)|rs\b|rupee)/gi;
    var m, found = [];
    while ((m = re.exec(work))) {
      var lead = (m[1] || '').toLowerCase();
      var after = work.slice(m.index + m[0].length, m.index + m[0].length + 8).toLowerCase();
      var marked = /₹|rs|inr/.test(lead) || /^\s*(rs\b|rupee|₹)/.test(after);
      found.push({ m: m, neg: m[2] === '-', raw: m[3], k: !!m[4], marked: marked, val: parseFloat(m[3].replace(/,/g, '')) * (m[4] ? 1000 : 1) });
    }
    if (!found.length) return null;
    var pick = found.filter(function (f) { return f.marked; })[0] || found.slice().sort(function (a, b) { return b.val - a.val; })[0];
    var raw = pick.k ? String(Math.round(pick.val * 100) / 100) : pick.raw;
    return { raw: raw, neg: pick.neg, index: pick.m.index + pick.m[1].length, length: pick.m[0].length - pick.m[1].length };
  }

  function scoreCats(s, table) {
    var best = null, bestN = 0;
    Object.keys(table).forEach(function (id) {
      var n = 0;
      table[id].forEach(function (w) { if (has(s, w)) n += w.indexOf(' ') > -1 ? 2 : 1; });
      if (n > bestN) { bestN = n; best = id; }
    });
    return best;
  }

  function cleanNote(s) {
    s = s.replace(/₹/g, ' ').replace(/\b(rs\.?|rupees?|inr)(?![a-z])/gi, ' ').replace(/[\s,;:]+/g, ' ').trim();
    var words = s.split(' ').filter(Boolean), changed = true;
    function filler(w) { return FILLER.indexOf(w.toLowerCase().replace(/[^a-z.]/g, '')) > -1 || /^[-–—+.,!?]+$/.test(w); }
    while (changed && words.length) {
      changed = false;
      if (filler(words[0])) { words.shift(); changed = true; }
      if (words.length && filler(words[words.length - 1])) { words.pop(); changed = true; }
    }
    s = words.join(' ').replace(/[.!?]+$/, '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  function matchGoal(s, goals) {
    var hit = null;
    goals.forEach(function (g) {
      if (hit) return;
      var name = g.name.toLowerCase();
      if (s.toLowerCase().indexOf(name) > -1) { hit = g; return; }
      name.split(/\s+/).forEach(function (w) { if (!hit && w.length >= 4 && has(s, w)) hit = g; });
    });
    return hit;
  }

  // ---------- questions ----------
  function catFromWords(s) {
    var c = scoreCats(s, OUT_KW);
    if (c) return c;
    if (/\bother\b/i.test(s)) return 'other_out';
    if (/\bsav(e|ed|ing|ings)\b/i.test(s)) return 'savings';
    return null;
  }
  function period(s) {
    if (/\btoday\b/i.test(s)) return 'today';
    if (/\byesterday\b/i.test(s)) return 'yesterday';
    if (/\b(last|previous|prev)\s+week\b/i.test(s)) return 'prevweek';
    if (/\b(this\s+week|week|last\s+7\s+days|7\s+days)\b/i.test(s)) return 'week';
    if (/\b(last|previous|prev)\s+month\b/i.test(s)) return 'prevmonth';
    if (/\b(this\s+month|month)\b/i.test(s)) return 'month';
    return 'all';
  }
  function question(s, goals) {
    var l = s.toLowerCase().trim();
    if (/^(hi+|hello|hey+|namaste|yo|hola|good (morning|evening|afternoon))\b/.test(l)) return { intent: 'hello' };
    if (/\b(thank|thanks|thx|ty)\b/.test(l)) return { intent: 'thanks' };
    if (/^(help|commands|\?|what can you do)/.test(l) || /\bwhat can (you|u) do\b/.test(l)) return { intent: 'help' };
    if (/^undo\b/.test(l)) return { intent: 'undo' };
    var how = /\bhow much\b|\btotal\b|\bkitna\b/.test(l);
    var cat = catFromWords(l);
    if (how && cat && /\b(spen[dt]|on|for|kharch)/.test(l)) return { intent: 'catspend', category: cat, period: period(l) };
    if (how && /\bspen[dt]\b/.test(l)) return { intent: 'spend', period: period(l) };
    if (/\b(history|ledger|transactions?|records?|all entries|my entries|entries|list)\b/.test(l)) return { intent: 'history' };
    if (/\b(where|breakdown|categor|split|pie|donut|what (did|do) i spend|spending on what|biggest expense)/.test(l)) return { intent: 'where', period: period(l) };
    if (/\b(badge|medal|streak|achievement|award|no-spend|no spend)/.test(l)) return { intent: 'badges' };
    if (/\b(tip|tips|advice|advise|suggest|coach|idea|how (can|do|should) i save|help me save|save more)/.test(l)) return { intent: 'tips' };
    if (/\b(goal|goals|target|saving for|save for)\b/.test(l) || matchGoal(l, goals)) return { intent: 'goals' };
    if (/\b(budget|limit)\b/.test(l)) return { intent: 'budget' };
    if (/\bweek\b/.test(l)) return { intent: 'week' };
    if (/\bmonth\b/.test(l)) return { intent: 'month' };
    if (/\b(balance|left|have|wallet|summary|overview|dashboard|status|received|income|how am i doing|kitne)\b/.test(l)) return { intent: 'balance' };
    var sm = /^(find|search|search for|look for|show me|show)\s+(.+)$/.exec(l);
    if (sm) return { intent: 'search', q: cleanNote(sm[2].replace(/\b(entries|entry|records?|for|my|the|all)\b/g, ' ')).toLowerCase() };
    return { intent: 'unknown' };
  }

  // ---------- main ----------
  // ctx: { today: 'YYYY-MM-DD', goals: [{id,name,...}] }
  function parse(text, ctx) {
    var raw = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    var goals = (ctx && ctx.goals) || [], today = ctx.today;
    if (!raw) return { kind: 'empty' };
    var l = raw.toLowerCase();

    if (/^(remove|clear|delete|no)\s+budget\b/.test(l)) return { kind: 'budget-clear' };
    if (/^(set\s+)?(my\s+)?(monthly\s+)?budget\b/.test(l)) {
      var ba = findAmount(raw);
      if (!ba) return { kind: 'ask', intent: 'budget' };
      if (ba.neg) return { kind: 'error', field: 'amount', error: "Amount can't be negative." };
      return { kind: 'budget', amount: ba.raw };
    }
    if (/^(new\s+|add\s+(a\s+)?|set\s+(a\s+)?|create\s+(a\s+)?)?goal\b/.test(l)) {
      var gs = raw.replace(/^(new\s+|add\s+(a\s+)?|set\s+(a\s+)?|create\s+(a\s+)?)?goal\s*:?\s*/i, ' ');
      var gd = findDate(gs, today, 'future'), out = { kind: 'goal', input: { name: '', target: '', deadline: '' } };
      if (gd) { if (gd.error) out.dateError = gd.error; else out.input.deadline = gd.date; gs = cut(gs, gd.match); }
      var ga = findAmount(gs);
      if (ga) { if (ga.neg) out.amountError = "Amount can't be negative."; else out.input.target = ga.raw; gs = gs.slice(0, ga.index) + ' ' + gs.slice(ga.index + ga.length); }
      out.input.name = cleanNote(gs.replace(/\b(by|before|till|until|of|worth|costing|cost|target|for|to buy|buy)\b/gi, ' ')).slice(0, 60);
      return out;
    }

    var isQuestion = /\?\s*$/.test(raw) || /^(how|what|where|when|which|why|who|show|find|search|list|tell|give|can|could|do|did|does|is|are|am|kitna|kitne|look)\b/.test(l);
    if (isQuestion) { var q = question(raw, goals); q.kind = 'ask'; return q; }

    var s = raw, date = today, dateError = null, dateExplicit = false;
    var dm = findDate(s, today, 'past');
    if (dm) { if (dm.error) dateError = dm.error; else { date = dm.date; dateExplicit = true; } s = cut(s, dm.match); }

    var am = findAmount(s);
    if (!am) {
      var q2 = question(raw, goals);
      if (q2.intent !== 'unknown') { q2.kind = 'ask'; return q2; }
      return { kind: 'ask', intent: 'noamount' };
    }
    if (am.neg) return { kind: 'error', field: 'amount', error: "Amount can't be negative. Type it without the minus sign; I work out in or out from your words." };
    s = s.slice(0, am.index) + ' ' + s.slice(am.index + am.length);

    var type = 'out', category = null, goalId = null, missing = null;
    var lead = /^\s*\+/.test(raw);
    var saving = SAVE_WORDS.some(function (w) { return has(s, w); });
    var incoming = lead || IN_WORDS.some(function (w) { return has(s, w); }) || (/\bfrom\b/i.test(s) && scoreCats(s, IN_KW) !== null && !scoreCats(s, OUT_KW));
    if (saving) {
      category = 'savings';
      var g = matchGoal(s, goals);
      if (g) goalId = g.id; else if (goals.length === 1) goalId = goals[0].id; else missing = goals.length ? 'goal' : 'nogoal';
      if (g) s = s.replace(new RegExp(esc(g.name), 'i'), ' ');
    } else if (incoming) {
      type = 'in';
      category = scoreCats(s, IN_KW);
      if (!category && /\bfrom (mom|mum|dad|papa|mummy|mother|father|parents)\b/i.test(s)) category = 'pocket';
      if (!category) missing = 'category';
    } else {
      category = scoreCats(s, OUT_KW);
      if (!category) missing = 'category';
    }
    var note = cleanNote(s);
    return {
      kind: 'entry', missing: missing, dateExplicit: dateExplicit, dateError: dateError,
      input: { type: type, category: category, amount: am.raw, date: date, note: note, goalId: goalId }
    };
  }

  var API = { parse: parse, findDate: findDate, findAmount: findAmount, cleanNote: cleanNote };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { window.MW = window.MW || {}; window.MW.parse = API; }
})();
