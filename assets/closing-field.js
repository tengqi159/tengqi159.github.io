/* Original pixel-signal field for the closing research links.
   Decorative Canvas2D only; native links remain the foreground interaction. */
(() => {
  'use strict';
  function init() {
    const host = document.getElementById('links-finale');
    const canvas = document.getElementById('closing-field');
    if (!host || !canvas?.getContext) return;
    const ctx = canvas.getContext('2d', {alpha: true});
    if (!ctx) return;
    const root = document.documentElement;
    const media = query => typeof matchMedia === 'function' ? matchMedia(query) : {matches: false};
    const reduced = media('(prefers-reduced-motion: reduce)');
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const smooth = (a, b, value) => {
      const t = clamp((value - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const hash = (x, y, salt = 0) => {
      const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
      return value - Math.floor(value);
    };
    // A second silhouette lives inside the same point cloud. Each lit cell
    // borrows a particle's origin so the cat assembles and unwinds in place.
    const toggle = host.querySelector(".pixel-toggle");
    const pixels = [];
    [
      "......k.........k..........",
      "......kk.......kk......r.r.",
      "......krkkkkkkkrk.....rrrrr",
      "......kkkkkkkkkkk......rrr.",
      ".....kkkyykkkyykkk......r..",
      ".....kkkywkkkywkkk.........",
      ".....kkkkkkrkkkkkk.........",
      "......kkkwwwwwkkk....kkk...",
      ".......rrrrrrrrr....kk.kk..",
      ".....rrrktwwwtkkk...kk.....",
      "....rr.kkkwwwkkkkk..kk.....",
      ".......kkkkwkkkkkkk..kk....",
      ".......kkwkkkwkkkkk..kk....",
      ".......kkwkkkwkkkkkkkk.....",
      "......wwwkkkwwwkkkkk......."
    ].forEach((row, y) => [...row].forEach((ink, x) => {
      if (ink !== ".") pixels.push({x: x - 14, y: y - 7, ink});
    }));
    let amount = 0, target = 0, unit, centerX, centerY, palette;
    let colors = [];
    let width = 1, height = 1, hostWidth = 1, bleed = 0, artWidth = 1, artHeight = 1, compact = false;
    let particles = [], frame = 0, lastPaint = 0, phase = 4.2;
    let needsLayout = true, needsColors = true, dirty = true, failed = false, onScreen = false;
    let lastInput = performance.now();
    // Hovering a research link bends the end of the stream toward that row.
    const focus = {y: 0, target: 0, amount: 0};
    // Density, rather than the canvas clip, defines the silhouette. The left
    // envelope is exactly zero at x <= 0, so no row can form a vertical seam.
    const envelope = (u, v) => {
      const organic = .88 + .12 * Math.sin(v * 12.7 + u * 5.1) * Math.sin(v * 5.3 - u * 8.4);
      return smooth(0, compact ? .25 : .31, u)
        * (1 - smooth(compact ? .69 : .53, compact ? 1 : .96, u))
        * organic;
    };
    const paused = () => reduced.matches || root.dataset.motionPaused === 'true';
    const moving = time => onScreen && !document.hidden && !paused() && time - lastInput < 20000;

    function measure() {
      const rect = host.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      hostWidth = Math.max(1, rect.width);
      // The canvas bleeds into the page gutter while content keeps its column.
      bleed = Math.max(0, rect.left - canvasRect.left);
      width = Math.max(1, canvasRect.width);
      height = Math.max(1, rect.height);
      compact = (window.innerWidth || hostWidth) <= 760;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 1600 / width);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // The lower-left invitation and the right-hand links have quiet space.
      artWidth = hostWidth * (compact ? 1 : .62) + bleed;
      artHeight = Math.min(height * (compact ? .30 : .56), compact ? 190 : 320);
      const spacing = compact ? 6.7 : 7.2;
      const candidates = [];
      for (let col = 0; col * spacing < artWidth + spacing; col++) {
        const x = col * spacing;
        const u = x / artWidth;
        const ridges = [
          .29 + Math.sin(u * 6.8 + .2) * .14,
          .64 + Math.sin(u * 7.4 + 1.4) * .14,
          .44 + Math.sin(u * 4.6 + 2.8) * .22
        ];
        for (let row = 0; row * spacing < artHeight; row++) {
          const y = row * spacing;
          const v = y / artHeight;
          const spread = .065 + .085 * (1 - u);
          let density = 0;
          for (const ridge of ridges) {
            const distance = (v - ridge) / spread;
            density += Math.exp(-distance * distance * .5) * .55;
          }
          density *= envelope(u, v);
          density *= smooth(0, .14, v) * (1 - smooth(.76, 1, v));
          const seed = hash(col, row);
          if (seed > density * .82) continue;
          candidates.push({
            x: x + (hash(col, row, 1) - .5) * spacing * .96,
            y: y + artHeight * .08 + (hash(col, row, 2) - .5) * spacing * .92,
            u, v, seed, density: clamp(density, 0, 1),
            size: 1.4 + hash(col, row, 3) * 1.7,
            color: seed < .085 ? 2 : seed < .34 ? 0 : seed < .77 ? 1 : 3,
            rank: hash(col, row, 4)
          });
        }
      }
      // A stable selection bounds work on large/high-DPR screens.
      const limit = compact ? 650 : 2200;
      particles = candidates.length > limit
        ? candidates.sort((a, b) => a.rank - b.rank).slice(0, limit)
        : candidates;
      const column = host.querySelector(".links-finale-copy");
      const gap = column.offsetWidth - toggle.offsetWidth;
      unit = Math.min(gap / 30, toggle.offsetHeight / 15, 10);
      centerX = bleed + toggle.offsetWidth + gap * .48;
      centerY = toggle.offsetTop + toggle.offsetHeight * .52;
      needsLayout = false;
    }

    function readColors() {
      const style = getComputedStyle(root);
      const token = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
      const ink = token('--ink-2', '#4d565f');
      // Use the surrounding page's palette in both light and dark themes.
      colors = [
        token('--teal', '#0e5f63'),
        ink,
        token('--gold', '#96690f'),
        token('--ink-3', ink)
      ];
      palette = { k: token("--teal-strong", "#18555b"), r: "#ec765a", y: "#ffbd54", w: "#fff4cb", t: "#539795" };
      if (root.dataset.theme === "dark") palette.w = "#20394a";
      needsColors = false;
    }

    function requestFrame() {
      if (!failed && !frame && onScreen && !document.hidden) frame = requestAnimationFrame(tick);
    }
    function cancelFrame() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }
    function wake(input = true) {
      if (input) lastInput = performance.now();
      dirty = true;
      requestFrame();
    }
    function layout() {
      needsLayout = true;
      wake(false);
    }
    function draw(time, animate) {
      const delta = lastPaint ? Math.min((time - lastPaint) / 1000, .09) : 0;
      if (animate) phase += delta;
      amount = animate ? amount + clamp(target - amount, -delta * 1.18, delta * 1.18) : target;
      const drawn = smooth(0, 1, amount);
      ctx.clearRect(0, 0, width, height);
      // Ease the hover convergence in and out instead of snapping.
      if (animate) {
        focus.amount += (focus.target - focus.amount) * Math.min(1, delta * 4.2);
        if (Math.abs(focus.target - focus.amount) < .002) focus.amount = focus.target;
      } else if (paused()) {
        focus.amount = 0;
      }
      // A soft pulse travels along the band, like a signal reaching the links.
      const pulseOn = !paused();
      const sweep = ((phase * .085) % 1.7) - .35;
      for (const p of particles) {
        const drift = Math.sin(phase * .23 + p.u * 7.6 + p.seed * 2.4) * artHeight * .025;
        const fold = Math.sin(phase * .12 - p.u * 11.3) * artHeight * .012;
        const wave = pulseOn ? Math.exp(-((p.u - sweep) * (p.u - sweep)) / .0055) : 0;
        const pull = focus.amount * smooth(.32, .96, p.u);
        const x = p.x + Math.sin(phase * .14 + p.seed * 6.3) * 1.8 + wave * 3;
        const baseY = p.y + drift + fold - wave * artHeight * .03;
        const y = baseY + (focus.y - baseY) * pull * (.38 + p.seed * .3);
        const twinkle = .90 + .10 * Math.sin(phase * .34 + p.seed * 24);
        const edgeFade = smooth(0, Math.max(24, bleed * .85), x)
          * (1 - smooth(width - 36, width, x))
          * smooth(0, 22, y) * (1 - smooth(height - 36, height, y));
        const fade = envelope(p.u, p.v) * edgeFade;
        const glow = 1 + wave * .9 + pull * .45;
        ctx.globalAlpha = (1 - .84 * drawn) * Math.min(1, (.22 + p.seed * .42 + p.density * .16) * fade * twinkle * glow);
        ctx.fillStyle = colors[wave > .55 && p.seed < .5 ? 0 : p.color];
        const size = p.size * (1 + wave * .55);
        ctx.fillRect(Math.round(x), Math.round(y), size, size);
      }
      if (amount > 0 && particles.length) {
        for (let i = 0; i < pixels.length; i++) {
          const cell = pixels[i];
          const from = particles[(i * 37) % particles.length];
          const t = smooth(from.rank * .34, .74 + from.rank * .26, amount);
          const lift = cell.ink === "r" && cell.x > 6 && animate ? Math.sin(phase * 3) * .45 : 0;
          const x = from.x + t * (centerX + cell.x * unit - from.x);
          const y = from.y + t * (centerY + (cell.y + lift) * unit - from.y);
          const size = from.size + (unit * .93 - from.size) * t;
          ctx.globalAlpha = t;
          ctx.fillStyle = palette[cell.ink];
          ctx.fillRect(x, y, size, size);
        }
      }
      ctx.globalAlpha = 1;
      host.classList.add('has-closing-field');
    }

    function tick(time) {
      frame = 0;
      if (!onScreen || document.hidden) return;
      const animate = moving(time);
      const interval = 1000 / (compact ? 18 : 24);
      if ((dirty || animate) && (!lastPaint || time - lastPaint >= interval)) {
        try {
          if (needsLayout) measure();
          if (needsColors) readColors();
          draw(time, animate);
        } catch {
          failed = true;
          host.classList.remove('has-closing-field');
          return;
        }
        lastPaint = time;
        dirty = false;
      }
      if (dirty || moving(time)) requestFrame();
    }

    function syncMotion() {
      cancelFrame();
      if (!document.hidden) wake(false);
    }
    const watch = (query, callback) => {
      if (query.addEventListener) query.addEventListener('change', callback);
      else query.addListener?.(callback);
    };
    // Converge on the hovered or keyboard-focused link row.
    const aim = row => {
      if (!onScreen || paused()) return;
      const hostRect = host.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      focus.y = rowRect.top + rowRect.height / 2 - hostRect.top;
      focus.target = 1;
      wake();
    };
    host.querySelectorAll('.link-row').forEach(row => {
      row.addEventListener('pointerenter', () => aim(row), {passive: true});
      row.addEventListener('focus', () => aim(row));
      row.addEventListener('blur', () => { focus.target = 0; wake(); });
      row.addEventListener('pointerleave', () => { focus.target = 0; wake(); }, {passive: true});
    });
    toggle.disabled = false;
    toggle.addEventListener("click", () => {
      target = 1 - target;
      toggle.setAttribute("aria-pressed", Boolean(target));
      wake();
    });
    window.addEventListener('resize', layout, {passive: true});
    window.addEventListener('scroll', () => {
      if (!('IntersectionObserver' in window)) {
        const rect = host.getBoundingClientRect();
        onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
        if (!onScreen) cancelFrame();
      }
      if (onScreen) wake();
    }, {passive: true});
    document.addEventListener('qt-motionchange', syncMotion);
    document.addEventListener('qt-themechange', () => {
      needsColors = true;
      wake(false);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) lastInput = performance.now();
      syncMotion();
    });
    watch(reduced, syncMotion);
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(host);
    document.fonts?.ready?.then(layout).catch(() => {});
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        onScreen = entries[entries.length - 1].isIntersecting;
        if (onScreen) wake();
        else cancelFrame();
      }, {threshold: .01}).observe(host);
    } else {
      const rect = host.getBoundingClientRect();
      onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
      wake();
    }
  }
  const start = () => { try { init(); } catch { /* Links remain useful without decoration. */ } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
