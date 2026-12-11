/* Points the back link at the view that opened this page (?from=v2|v3|classic). */
(function () {
  var from = (location.search.match(/[?&]from=(\w+)/) || [])[1];
  var map = { v2: ['../v2/#settings', 'Back to Daily'], v3: ['../v3/#settings', 'Back to The Pocket Times'], classic: ['../', 'Back to MoneyWise'] };
  if (!map[from]) return;
  document.getElementById('back').setAttribute('href', map[from][0]);
  document.getElementById('back-label').textContent = map[from][1];
})();
