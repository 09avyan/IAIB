/* Points the back link at the view that opened this page (?from=home). */
(function () {
  var from = (location.search.match(/[?&]from=(\w+)/) || [])[1];
  var map = { home: ['../#settings', 'Back to MoneyWise'] };
  if (!map[from]) return;
  document.getElementById('back').setAttribute('href', map[from][0]);
  document.getElementById('back-label').textContent = map[from][1];
})();
