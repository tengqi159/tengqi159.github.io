/* A small relay in the atlas illustration, independent of visitor locations. */
(() => {
  const globe = document.querySelector('.atlas-globe');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  const flights = [];

  function settle() {
    clearTimeout(timer);
    for (const flight of flights) flight.cancel();
    flights.length = 0;
    globe.classList.remove('is-sending');
  }

  globe.addEventListener('click', () => {
    if (globe.classList.contains('is-sending')) return;
    globe.classList.add('is-sending');
    const root = document.documentElement;
    if (reduced.matches || root.dataset.motionPaused === 'true' || !globe.animate) {
      timer = setTimeout(settle, 1250);
      return;
    }

    const route = globe.querySelector('.atlas-route path');
    const delay = route.getClientRects().length ? 700 : 0;
    if (delay) {
      const dot = globe.querySelector('.atlas-route circle');
      const length = route.getTotalLength();
      const trail = Array.from({length: 48}, (_, i) => {
        const point = route.getPointAtLength(length * i / 47);
        return {transform: `translate(${point.x - dot.cx.baseVal.value}px, ${point.y - dot.cy.baseVal.value}px)`};
      });
      flights.push(dot.animate(trail, {duration: delay, easing: 'ease-in-out'}));
    }

    // Individual rotation composes with the existing tilt on hover.
    const night = root.dataset.theme === 'dark';
    const craft = globe.querySelector(night ? '.satellite' : '.map-plane');
    const timing = {delay, duration: 1700, easing: 'cubic-bezier(.38, .04, .25, 1)'};
    flights.push(craft.animate({rotate: ['0deg', '360deg'], scale: [1, .9, 1]}, timing));
    if (night) {
      globe.querySelectorAll('.city-lights circle').forEach((light, i) => {
        flights.push(light.animate({r: [light.getAttribute('r') + 'px', '4px', light.getAttribute('r') + 'px']},
          {delay: delay + i * 135, duration: 550}));
      });
    } else {
      // Turn the nose into the flight path and level out on return.
      flights.push(craft.firstElementChild.animate([-18, 68, 68, -18].map((angle, i) => ({
        transform: `translate(78px, 23px) rotate(${angle}deg) scale(.84)`,
        offset: [0, .14, .88, 1][i]
      })), timing));
    }
    timer = setTimeout(settle, delay + timing.duration + 120);
  });
  document.addEventListener('qt-themechange', settle);
  document.addEventListener('qt-motionchange', settle);
  document.addEventListener('visibilitychange', settle);
})();
