(function () {
  try {
    var root = document.documentElement;
    var pref = localStorage.getItem('civictrack_theme') || 'system';
    var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = pref === 'dark' || (pref === 'system' && sysDark);
    root.classList.toggle('dark', dark);
    var colorTheme = localStorage.getItem('civictrack_color_theme') || 'aurora';
    root.setAttribute('data-color-theme', colorTheme);
    var scale = localStorage.getItem('civictrack_text_scale');
    if (scale === '112' || scale === '125') root.setAttribute('data-text-scale', scale);
    if (localStorage.getItem('civictrack_high_contrast') === 'true') {
      root.setAttribute('data-high-contrast', 'true');
    }
    if (localStorage.getItem('civictrack_reduced_motion') === 'true') {
      root.setAttribute('data-reduced-motion', 'true');
    }
  } catch (e) {}
})();
