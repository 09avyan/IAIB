/* Browser storage with graceful fallback when localStorage is blocked (private mode, cookies off). */
(function () {
  'use strict';
  var core = window.MW.core;
  var KEY = 'moneywise:v1';
  var ok = true;

  function probe() {
    try { localStorage.setItem('__mw_probe', '1'); localStorage.removeItem('__mw_probe'); return true; } catch (e) { return false; }
  }
  ok = probe();

  // -> { state|null, fresh, storageOk }   (state null + fresh = nothing saved yet)
  function load() {
    if (!ok) return { state: null, fresh: true, storageOk: false };
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { ok = false; return { state: null, fresh: true, storageOk: false }; }
    if (raw === null) return { state: null, fresh: true, storageOk: true };
    try {
      var st = core.normalizeState(JSON.parse(raw));
      if (st) {
        // keep fictional sample data dated relative to today, whenever the app is opened
        if (core.reanchorSample(st, core.todayISO())) save(st);
        return { state: st, fresh: false, storageOk: true };
      }
    } catch (e) { /* fall through */ }
    try { localStorage.setItem(KEY + ':corrupt-backup', raw); } catch (e) { /* ignore */ }
    return { state: { entries: [], goals: [], budget: null }, fresh: false, storageOk: true };
  }
  function save(state) {
    if (!ok) return false;
    try {
      var out = { version: 1, entries: state.entries, goals: state.goals, budget: state.budget };
      if (state.sampleAnchor && core.hasSampleData(state)) out.sampleAnchor = state.sampleAnchor;
      localStorage.setItem(KEY, JSON.stringify(out));
      return true;
    } catch (e) { ok = false; return false; }
  }
  function exportJSON(state) {
    return JSON.stringify({ app: 'MoneyWise', version: 1, exportedAt: new Date().toISOString(), entries: state.entries, goals: state.goals, budget: state.budget }, null, 2);
  }
  function importJSON(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'That file is not valid JSON.' }; }
    var st = core.normalizeState(obj);
    if (!st) return { ok: false, error: 'That file does not look like a MoneyWise backup.' };
    return { ok: true, state: st, dropped: ((obj.entries || []).length - st.entries.length) };
  }
  function onExternalChange(cb) {
    window.addEventListener('storage', function (ev) {
      if (ev.key !== KEY) return;
      var r = load();
      if (r.state) cb(r.state);
    });
  }

  window.MW.storage = { load: load, save: save, exportJSON: exportJSON, importJSON: importJSON, onExternalChange: onExternalChange, isOk: function () { return ok; } };
})();
