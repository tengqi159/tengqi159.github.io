/* Qi Teng — motion for the introduction, news timeline and visitor atlas. */

(function () {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const motionEnabled = () => !reducedMotion.matches && !document.hidden &&
    root.dataset.motionPaused !== "true";
  const watchMedia = (query, callback) => {
    if (query.addEventListener) query.addEventListener("change", callback);
    else query.addListener?.(callback);
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function remToPx(value) {
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return value * (Number.isFinite(root) && root > 0 ? root : 16);
  }

  function rafThrottle(fn) {
    let frame = 0;
    return () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        fn();
      });
    };
  }

  function syncMotion() {
    const suspended = !motionEnabled();
    root.classList.toggle("fx-motion-suspended", suspended);
    if (suspended) {
      // Finish entrances already underway so resuming won't replay them.
      document.querySelectorAll(".fx-split")
        .forEach(element => element.classList.add("fx-settled"));
    }
  }

  /* fire onEnter once per element, the first time it shows up */
  function onceVisible(elements, options, onEnter) {
    const list = Array.from(elements);
    if (!("IntersectionObserver" in window)) {
      list.forEach((element) => onEnter(element));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        onEnter(entry.target);
      });
    }, options);
    list.forEach((element) => observer.observe(element));
  }

  /* ============================================================
     1. signal-lock text reveal
     Each unit rises out of a blur, as if the signal were
     acquiring lock. Characters for the name, words for prose.
     ============================================================ */

  function splitTextNode(textNode, units, byChar) {
    const text = textNode.nodeValue || "";
    if (!text) return;

    const fragment = document.createDocumentFragment();
    const pieces = byChar ? Array.from(text) : text.split(/(\s+)/);

    pieces.forEach((piece) => {
      if (!piece) return;
      if (!byChar && /^\s+$/.test(piece)) {
        fragment.appendChild(document.createTextNode(piece));
        return;
      }
      const unit = document.createElement("span");
      unit.className = "fx-unit";
      unit.textContent = piece;
      units.push(unit);
      fragment.appendChild(unit);
    });

    if (textNode.parentNode) {
      textNode.parentNode.replaceChild(fragment, textNode);
    }
  }

  function collectUnits(root, byChar) {
    const units = [];
    (function walk(node) {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) splitTextNode(child, units, byChar);
        else if (child.nodeType === Node.ELEMENT_NODE) walk(child);
      });
    })(root);
    return units;
  }

  function setupSignalLock() {
    const targets = [
      [".hero-name", true],
      [".hero-native", true],
      [".kicker", false],
      [".hero-statement", false]
    ]
      .map(([selector, byChar]) => ({
        element: document.querySelector(selector),
        byChar
      }))
      .filter((target) => target.element);

    if (!targets.length) return;

    targets.forEach(({ element, byChar }) => {
      const units = collectUnits(element, byChar);
      element.classList.add("fx-split", "fx-armed");
      units.forEach((unit, index) => unit.style.setProperty("--i", String(index)));
    });

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        targets.forEach(({ element }) => element.classList.add("is-locked"));
      });
    });
  }

  /* ============================================================
     2. news rail — the thread fills as you read down the timeline
     ============================================================ */

  function setupNewsRail() {
    const timeline = document.querySelector(".news-timeline");
    if (!timeline) return;

    const items = Array.from(timeline.querySelectorAll(".news-item"));
    if (!items.length) return;

    const rail = document.createElement("div");
    rail.className = "news-rail";
    rail.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "news-rail-fill";
    const head = document.createElement("div");
    head.className = "news-rail-head";
    rail.append(fill, head);
    timeline.appendChild(rail);

    let top = 0;
    let span = 0;

    // Vertical centre of an item's icon, in timeline-local coordinates.
    // Uses offsetTop/offsetHeight (layout boxes) rather than
    // getBoundingClientRect so the entrance translateY transition and
    // hover transforms can never skew the measurement.
    function nodeCenterY(item) {
      const node = item.querySelector(".news-node");
      if (!node) return item.offsetTop + remToPx(3.55);
      return item.offsetTop + node.offsetTop + node.offsetHeight / 2;
    }

    function measure() {
      // X: derive from the real icon disc so the rail always matches the
      // grid (padding, column widths and breakpoints included).
      const node = items[0].querySelector(".news-node");
      if (node) {
        const nr = node.getBoundingClientRect();
        const tr = timeline.getBoundingClientRect();
        rail.style.left = `${(nr.left + nr.width / 2 - tr.left).toFixed(1)}px`;
      }
      top = nodeCenterY(items[0]);
      span = Math.max(0, nodeCenterY(items[items.length - 1]) - top);
      rail.style.top = `${top.toFixed(1)}px`;
      fill.style.height = `${span.toFixed(1)}px`;
      update();
    }

    function update() {
      if (span <= 0 || !motionEnabled()) return;
      const rect = timeline.getBoundingClientRect();
      const anchor = window.innerHeight * 0.62;
      const progress = clamp((anchor - (rect.top + top)) / span, 0, 1);
      fill.style.transform = `scaleY(${progress.toFixed(4)})`;
      head.style.transform = `translateY(${(progress * span).toFixed(1)}px)`;
    }

    const onScroll = rafThrottle(update);
    const onResize = rafThrottle(measure);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    measure();
    // late font swaps change line wraps and item heights — re-measure
    if (document.fonts?.ready) document.fonts.ready.then(measure);
    window.addEventListener("load", measure);

    onceVisible(items, { threshold: 0.25, rootMargin: "0px 0px -6% 0px" }, (item) => {
      item.classList.add("is-locked");
    });
  }

  /* ============================================================
     3. atlas packets — the signal runs the arc back to Zhengzhou
     ============================================================ */

  const PACKET_COUNT = 3;
  const PACKET_TRAIL = 5;
  const PACKET_PERIOD = 2800;

  function setupPackets() {
    const map = document.getElementById("visitor-map-canvas");
    const homeMarker = document.querySelector(".home-marker");
    if (!map) return;

    const layer = document.createElement("div");
    layer.className = "packet-layer";
    layer.setAttribute("aria-hidden", "true");
    map.appendChild(layer);

    let path = null;
    let points = [];
    let offsetX = 0;
    let offsetY = 0;
    let scaleX = 1;
    let scaleY = 1;
    let trails = [];
    let frame = 0;
    let running = false;
    let onScreen = false;
    let lastArrival = 0;

    function buildTrails() {
      layer.replaceChildren();
      trails = [];
      for (let i = 0; i < PACKET_COUNT; i += 1) {
        const trail = [];
        for (let j = 0; j < PACKET_TRAIL; j += 1) {
          const dot = document.createElement("span");
          dot.className = "signal-packet";
          dot.style.opacity = "0";
          layer.appendChild(dot);
          trail.push(dot);
        }
        trails.push(trail);
      }
    }

    function measure() {
      if (!path || !path.ownerSVGElement) return;
      const svg = path.ownerSVGElement;
      const mapRect = map.getBoundingClientRect();
      const svgRect = svg.getBoundingClientRect();
      offsetX = svgRect.left - mapRect.left;
      offsetY = svgRect.top - mapRect.top;
      scaleX = svgRect.width / 100;
      scaleY = svgRect.height / 100;

      const total = path.getTotalLength();
      if (!Number.isFinite(total) || total <= 0) {
        points = [];
        return;
      }
      const steps = 120;
      points = [];
      for (let i = 0; i <= steps; i += 1) {
        const point = path.getPointAtLength((i / steps) * total);
        points.push({ x: point.x, y: point.y });
      }
    }

    function sampleAt(t) {
      if (points.length < 2) return null;
      const position = clamp(t, 0, 1) * (points.length - 1);
      const index = Math.floor(position);
      const frac = position - index;
      const a = points[index];
      const b = points[Math.min(points.length - 1, index + 1)];
      return {
        x: offsetX + (a.x + (b.x - a.x) * frac) * scaleX,
        y: offsetY + (a.y + (b.y - a.y) * frac) * scaleY
      };
    }

    function ripple() {
      if (!homeMarker) return;
      const ring = document.createElement("span");
      ring.className = "fx-ripple";
      homeMarker.appendChild(ring);
      window.setTimeout(() => ring.remove(), 950);
    }

    function render(now) {
      frame = 0;
      if (!running || !onScreen || !points.length || !motionEnabled()) {
        stop();
        return;
      }

      const cycle = (now / PACKET_PERIOD) % 1;

      trails.forEach((trail, index) => {
        const head = (cycle + index / PACKET_COUNT) % 1;
        trail.forEach((dot, step) => {
          const t = head - step * 0.016;
          if (t < 0 || t > 1) {
            dot.style.opacity = "0";
            return;
          }
          const point = sampleAt(t);
          if (!point) {
            dot.style.opacity = "0";
            return;
          }
          const fade = clamp(Math.min(t * 7, (1 - t) * 7 + 0.2), 0, 1);
          dot.style.transform =
            `translate3d(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px, 0) ` +
            `scale(${(1 - step * 0.14).toFixed(2)})`;
          dot.style.opacity = (fade * (1 - step * 0.17)).toFixed(3);
        });
        if (head > 0.98 && now - lastArrival > 850) {
          lastArrival = now;
          ripple();
        }
      });

      frame = window.requestAnimationFrame(render);
    }

    function start() {
      if (running || !points.length || !onScreen || !motionEnabled()) return;
      running = true;
      frame = window.requestAnimationFrame(render);
    }

    function stop() {
      running = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      trails.forEach((trail) =>
        trail.forEach((dot) => {
          dot.style.opacity = "0";
        })
      );
    }

    const onResize = rafThrottle(measure);
    window.addEventListener("resize", onResize);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          onScreen = entries[entries.length - 1].isIntersecting;
          if (onScreen) start();
          else stop();
        },
        { threshold: 0.05 }
      ).observe(map);
    } else {
      onScreen = true;
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else if (onScreen) start();
    });

    document.addEventListener("qt-motionchange", () => {
      stop();
      start();
    });
    watchMedia(reducedMotion, () => {
      stop();
      start();
    });

    document.addEventListener("qt-arcdrawn", (event) => {
      path = event.detail;
      if (!path) return;
      path.ownerSVGElement.classList.add("fx-packets");
      buildTrails();
      measure();
      start();
    });

    document.addEventListener("qt-arcclear", () => {
      if (path && path.ownerSVGElement) {
        path.ownerSVGElement.classList.remove("fx-packets");
      }
      path = null;
      points = [];
      stop();
    });
  }

  /* ============================================================
     wiring
     ============================================================ */

  function setupSignature() {
    const button = document.querySelector(".sky-signature");
    const path = button.querySelector(".sky-letters");
    const tip = button.querySelector(".sky-tip");
    const stars = button.querySelector(".sky-ink g.night-art");
    const length = path.getTotalLength();
    let frame;
    button.disabled = false;
    button.addEventListener("click", () => {
      cancelAnimationFrame(frame);
      const show = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", show);
      if (!show) return;
      const start = performance.now();
      // Keep the plane tangent to the ink as the letters turn.
      function trace(now) {
        const t = motionEnabled() ? Math.min(1, (now - start) / 1850) : 1;
        const progress = 1 - (1 - t) ** 1.45;
        const distance = progress * length;
        const { x, y } = path.getPointAtLength(distance);
        const from = path.getPointAtLength(Math.max(0, distance - 4));
        const angle = Math.atan2(y - from.y, x - from.x) * 180 / Math.PI;
        path.style.strokeDasharray = progress + " 1";
        stars.style.opacity = Math.max(0, (t - .77) / .23);
        tip.setAttribute("transform", `translate(${x} ${y}) rotate(${angle + 30})`);
        if (t < 1) frame = requestAnimationFrame(trace);
      }
      trace(start);
    });
  }

  function init() {
    setupSignature();
    if (!reducedMotion.matches) {
      setupSignalLock();
      setupNewsRail();
    }
    // The active research icon plays its short trace when it first enters view.
    onceVisible(document.querySelectorAll(".direction-row"), { threshold: 0.45 }, (row) => {
      row.classList.add("study-seen");
    });
    // Touch enters on contact. Leave the enclosing link or summary in charge of clicks.
    document.querySelectorAll(".ink-spot, .day-sky, .cat-constellation, .archive-cat").forEach(scene => {
      const play = () => {
        if (!motionEnabled() || scene.classList.contains("is-playing")) return;
        scene.classList.add("is-playing");
        setTimeout(() => scene.classList.remove("is-playing"), 1100);
      };
      scene.addEventListener("pointerenter", play);
      // The mobile disclosure's hit area includes the cat.
      if (scene.closest(".venue-intro")) document.getElementById("venue-toggle").addEventListener("pointerenter", play);
    });
    // Always subscribe to future arcs, including when reduced motion was on
    // at load. Preference changes can then resume without reloading the page.
    setupPackets();

    document.addEventListener("qt-motionchange", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    watchMedia(reducedMotion, syncMotion);
    syncMotion();
  }

  /* site.js renders the news, metrics and publication cards from a
     DOMContentLoaded handler. Because this file is deferred it runs
     during the "interactive" phase — before that handler — so we must
     queue on DOMContentLoaded too (registered afterwards, therefore
     fired afterwards) rather than initialising straight away. */
  if (document.readyState === "complete") {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
