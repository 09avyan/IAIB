/* Points the back link at the view that opened this page (?from=v2|v3|v4|classic). */
(function () {
  var from = (location.search.match(/[?&]from=(\w+)/) || [])[1];
  var map = { v2: ['../v2/#settings', 'Back to Stash'], v3: ['../v3/#settings', 'Back to The Pocket Times'], v4: ['../v4/#settings', 'Back to Onyx'], classic: ['../', 'Back to MoneyWise'] };
  if (!map[from]) return;
  document.getElementById('back').setAttribute('href', map[from][0]);
  document.getElementById('back-label').textContent = map[from][1];
})();
