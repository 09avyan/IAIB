/* Theme choice shared by every view: 'system' (follow the device), 'light' or 'dark'.
   Loaded without defer in <head>, after the theme-color tags, so the page never flashes the wrong theme. */
(function () {
  'use strict';
  var KEY = 'moneywise:theme', root = document.documentElement, choice = 'system';
  try { var v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark') choice = v; } catch (e) { /* storage blocked: follow the device */ }
  var metas = [].slice.call(document.querySelectorAll('meta[name="theme-color"]'));
  metas.forEach(function (m) { m.setAttribute('data-orig-media', m.getAttribute('media') || ''); m.setAttribute('data-color', m.getAttribute('content')); });
  function colorFor(mode) { var m = metas.filter(function (x) { return x.getAttribute('data-orig-media').indexOf(mode) > -1; })[0]; return m ? m.getAttribute('data-color') : null; }
  function apply() {
    if (choice === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', choice);
    metas.forEach(function (m) {
      if (choice === 'system') { m.setAttribute('media', m.getAttribute('data-orig-media')); m.setAttribute('content', m.getAttribute('data-color')); }
      else { m.removeAttribute('media'); m.setAttribute('content', colorFor(choice) || m.getAttribute('data-color')); }
    });
  }
  apply();
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  window.MW = window.MW || {};
  window.MW.theme = {
    get: function () { return choice; },
    set: function (v) { choice = v === 'light' || v === 'dark' ? v : 'system'; try { if (choice === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice); } catch (e) { /* keep it for this visit only */ } apply(); },
    isDark: function () { return choice === 'dark' || (choice === 'system' && !!mq && mq.matches); },
    toggle: function () { this.set(this.isDark() ? 'light' : 'dark'); }
  };
  window.addEventListener('storage', function (ev) { if (ev.key === KEY) { choice = ev.newValue === 'light' || ev.newValue === 'dark' ? ev.newValue : 'system'; apply(); } });
})();
