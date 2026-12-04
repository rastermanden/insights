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

  const current = () => root.dataset.theme || (dark.matches ? 'dark' : 'light');

  // Charts and canvases cannot read light-dark(), so they ask for a resolved
  // colour and redraw on 'carbon-themechange'.
  window.Carbon = {
    theme: current,
    color(value) {
      const probe = document.createElement('i');
      probe.style.color = value;
      document.body.append(probe);
      const resolved = getComputedStyle(probe).color;
      probe.remove();
      return resolved;
    },
  };

  const notify = () => document.dispatchEvent(new CustomEvent('carbon-themechange', { detail: current() }));

  function syncToggle() {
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
