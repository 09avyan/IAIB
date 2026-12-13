/* Points the back link at the view that opened this page (?from=v2|v3|v4|classic). */
(function () {
  var from = (location.search.match(/[?&]from=(\w+)/) || [])[1];
  var map = { home: ['../#settings', 'Back to MoneyWise'], v2: ['../v2/#settings', 'Back to Scoreboard'], v3: ['../v3/#settings', 'Back to Pocket Times'], v4: ['../v4/#settings', 'Back to Wishlist'], classic: ['../classic/', 'Back to Classic'] };
  if (!map[from]) return;
  document.getElementById('back').setAttribute('href', map[from][0]);
  document.getElementById('back-label').textContent = map[from][1];
})();
