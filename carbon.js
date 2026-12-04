// Shared behaviour for pages on the Carbon shell (html.carbon).
// Load it synchronously in <head>, before first paint, so a stored theme
// choice is applied without a flash of the wrong theme.
(() => {
  const root = document.documentElement;
  const KEY = 'insights-theme';
  const dark = matchMedia('(prefers-color-scheme: dark)');

  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'light' || stored === 'dark') root.dataset.theme = stored;
  } catch (_) { /* storage can be blocked; follow the device setting */ }

  // Cross-page view transitions need both pages to opt in. Doing it here, not in
  // styles.css, keeps pages not yet on the shell from animating.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const vt = document.createElement('style');
    vt.textContent = '@view-transition { navigation: auto; }';
    document.head.append(vt);
  }

  const current = () => root.dataset.theme || (dark.matches ? 'dark' : 'light');

  // Charts and canvases cannot read light-dark(), so they ask for a resolved
  // colour and redraw on 'carbon-themechange'.
  window.Carbon = {
    theme: current,
    // Applies the Carbon chart theme to Chart.js and returns the palette for one
    // chart. Text, grid and series colours all come from tokens, in the Plex face.
    chartTheme() {
      const color = this.color;
      const palette = {
        text: color('var(--text-secondary)'), grid: color('var(--border-subtle)'), background: color('var(--background)'),
        accent: color('var(--interactive)'), highlight: color('var(--support-error)'),
        series: ['--viz-1', '--viz-2', '--viz-3', '--viz-4'].map((v) => color(`var(${v})`)),
      };
      const d = Chart.defaults;
      d.font.family = getComputedStyle(document.body).fontFamily;
      d.font.size = 12;
      d.color = palette.text;
      d.borderColor = palette.grid;
      d.animation = matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 150 };
      d.scale.grid.color = palette.grid;
      d.scale.border.color = palette.grid;
      return palette;
    },
    // Builds a chart with makeConfig(palette) and rebuilds it when the theme changes
    // or Plex finishes loading, since canvases cannot read light-dark() themselves.
    // Returns { chart } where chart is always the current instance.
    mountChart(canvas, makeConfig) {
      const handle = { chart: null };
      const draw = () => {
        if (handle.chart) handle.chart.destroy();
        handle.chart = new Chart(canvas, makeConfig(Carbon.chartTheme()));
      };
      document.addEventListener('carbon-themechange', draw);
      document.fonts.ready.then(draw);
      return handle;
    },
    color(value) {
      const probe = document.createElement('i');
      probe.style.color = value;
      document.body.append(probe);
      const resolved = getComputedStyle(probe).color;
      probe.remove();
      return resolved;
    },
  };

  // The theme-color metas are tied to the device scheme by media query, so they
  // ignore the header switch. Keep one value, the resolved page background, so the
  // phone's browser bar and an installed app's status bar match the page.
  function syncThemeColor() {
    const c = getComputedStyle(root).backgroundColor.match(/\d+(\.\d+)?/g);
    if (!c) return;
    const hex = '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m, i) => {
      if (i === 0) { m.removeAttribute('media'); m.content = hex; } else m.remove();
    });
  }

  const notify = () => document.dispatchEvent(new CustomEvent('carbon-themechange', { detail: current() }));

  function syncToggle() {
    syncThemeColor();
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-label', current() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    syncToggle();

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = current() === 'dark' ? 'light' : 'dark';
        root.dataset.theme = next;
        try { localStorage.setItem(KEY, next); } catch (_) { /* see above */ }
        syncToggle();
        notify();
      });
    });

    // Slider with stepper buttons: <button data-step-for="id" data-step="-1">.
    // The step is the input's own, so keyboard and buttons agree.
    const paint = (input) => {
      const min = +input.min || 0, max = +input.max || 100;
      input.style.setProperty('--fill', ((input.value - min) / (max - min)) * 100 + '%');
    };
    document.querySelectorAll('input[type="range"]').forEach((input) => {
      paint(input);
      input.addEventListener('input', () => paint(input));
    });
    document.querySelectorAll('[data-step-for]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.stepFor);
        if (btn.dataset.step > 0) input.stepUp(); else input.stepDown();
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  });

  dark.addEventListener('change', () => { syncToggle(); if (!root.dataset.theme) notify(); });
})();
