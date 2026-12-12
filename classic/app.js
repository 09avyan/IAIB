/* MoneyWise app glue: owns the state; every change goes through mutate() -> save -> render, so all views update at once. */
(function () {
  'use strict';
  var C = window.MW.core, ST = window.MW.storage, UI = window.MW.ui;
  var state;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function persist() { return ST.save(state); }
  function render() { UI.render(state, { storageBlocked: !ST.isOk() }); }

  // fn mutates state. If undoMsg is given, a toast offers to restore the previous state.
  function mutate(fn, undoMsg) {
    var prev = clone(state);
    fn(state);
    persist();
    render();
    if (undoMsg) {
      UI.toast(undoMsg, 'Undo', function () { state = prev; persist(); render(); });
    }
  }

  var handlers = {
    saveEntry: function (v, id) {
      mutate(function (s) {
        var now = Date.now();
        if (id) {
          var e = s.entries.filter(function (x) { return x.id === id; })[0];
          if (!e) return;
          e.date = v.date; e.type = v.type; e.category = v.category; e.amountPaise = v.amountPaise; e.note = v.note; e.updatedAt = now;
          if (v.goalId) e.goalId = v.goalId; else delete e.goalId;
        } else {
          var n = { id: C.newId(), date: v.date, type: v.type, category: v.category, amountPaise: v.amountPaise, note: v.note, createdAt: now, updatedAt: now };
          if (v.goalId) n.goalId = v.goalId;
          s.entries.push(n);
        }
      });
    },
    deleteEntry: function (id) {
      mutate(function (s) { s.entries = s.entries.filter(function (e) { return e.id !== id; }); }, 'Entry deleted.');
    },
    saveGoal: function (v, id) {
      mutate(function (s) {
        if (id) {
          var g = s.goals.filter(function (x) { return x.id === id; })[0];
          if (g) { g.name = v.name; g.targetPaise = v.targetPaise; g.deadline = v.deadline; }
        } else s.goals.push({ id: C.newId(), name: v.name, targetPaise: v.targetPaise, deadline: v.deadline, createdAt: Date.now() });
      });
    },
    deleteGoal: function (id) {
      var n = state.entries.filter(function (e) { return e.goalId === id; }).length;
      if (n && !window.confirm('Delete this goal? Its ' + n + ' savings ' + (n === 1 ? 'entry' : 'entries') + ' will be removed and the money returns to your balance. (You can undo right after.)')) return;
      mutate(function (s) {
        s.goals = s.goals.filter(function (g) { return g.id !== id; });
        s.entries = s.entries.filter(function (e) { return e.goalId !== id; });
      }, 'Goal deleted.');
    },
    setBudget: function (paise) { mutate(function (s) { s.budget = paise ? { monthlyPaise: paise } : null; }); },
    loadSample: function () {
      var smp = window.MW.sample.build(C.todayISO());
      mutate(function (s) {
        // replace any previous sample, keep the user's own entries
        s.entries = s.entries.filter(function (e) { return !e.sample; }).concat(smp.entries);
        s.goals = s.goals.filter(function (g) { return !g.sample; }).concat(smp.goals);
        s.sampleAnchor = smp.sampleAnchor;
        if (!s.budget) s.budget = smp.budget;
      });
      UI.toast('Sample data loaded.');
    },
    clearSample: function () {
      mutate(function (s) {
        s.entries = s.entries.filter(function (e) { return !e.sample; });
        s.goals = s.goals.filter(function (g) { return !g.sample; });
      }, 'Sample data cleared.');
    },
    resetAll: function () {
      if (!window.confirm('Delete ALL entries, goals and budget from this browser? This cannot be undone.')) return;
      mutate(function (s) { s.entries = []; s.goals = []; s.budget = null; });
      try { localStorage.removeItem('moneywise:prefs'); localStorage.removeItem('moneywise:check-skips'); } catch (e) { /* storage blocked */ }
      UI.resetEntryForm();
      UI.toast('All data cleared.');
    },
    exportData: function () {
      var blob = new Blob([ST.exportJSON(state)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'moneywise-backup-' + C.todayISO() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    },
    importData: function (text) {
      var r = ST.importJSON(text);
      if (!r.ok) { UI.toast(r.error); return; }
      if (!window.confirm('Replace the data in this browser with the backup (' + r.state.entries.length + ' entries)?')) return;
      mutate(function (s) { s.entries = r.state.entries; s.goals = r.state.goals; s.budget = r.state.budget; });
      UI.toast('Backup imported' + (r.dropped ? ' (' + r.dropped + ' invalid entries skipped)' : '') + '.');
    },
    refresh: render
  };

  var loaded = ST.load();
  if (loaded.state) state = loaded.state;
  else {
    // first visit: start with fictional sample data (dates relative to today) so the dashboard is not empty
    state = window.MW.sample.build(C.todayISO());
    ST.save(state);
  }
  UI.init(handlers, state);
  render();
  ST.onExternalChange(function (st) { state = st; render(); });
})();
