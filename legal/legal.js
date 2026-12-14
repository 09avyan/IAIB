/* Points the back link at the view that opened this page (?from=home|v2). */
(function () {
  var from = (location.search.match(/[?&]from=(\w+)/) || [])[1];
  var map = { home: ['../#settings', 'Back to MoneyWise'], v2: ['../v2/#settings', 'Back to Quota'] };
  if (!map[from]) return;
  document.getElementById('back').setAttribute('href', map[from][0]);
  document.getElementById('back-label').textContent = map[from][1];
})();
