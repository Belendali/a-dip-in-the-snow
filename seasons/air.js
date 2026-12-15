/* Ambient details drawn in the illustration's original coordinate system. */
(() => {
  'use strict';
  const canvas = document.getElementById('snow');
  const card = document.querySelector('.post.front');
  const ctx = canvas?.getContext('2d');
  if (!ctx || !card) return;
  const W = 1122, H = 1402, tau = 2 * Math.PI;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin, cos} = Math;
  const device = matchMedia('(pointer: coarse)');
  let frame = 0, last = 0, time = 0, season, phase, still = 0;
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));

  // Leaves and petals drift down from the branches or pass close to the edge.
  // The middle band stays clear for faces, hands and oversized objects.
  const petal = new Path2D('M-12 1 Q-4 -8 7 -6 Q12 -6 10 -2 L8 0 Q15 2 10 5 Q0 10 -12 1Z');
  const maple = new Path2D('M0 10 L-9 11 -8 8 -16 2 -12 1 -13 -5 -7 -3 -6 -6 -4 -2 -6 -11 -3 -9 0 -16 3 -9 6 -11 4 -2 7 -6 8 -3 13 -5 12 1 16 2 8 8 9 11Z');
  const veins = new Path2D('M0 16 Q-1 9 0 -7 M-7 0 L0 7 7 0');
  const curl = new Path2D('M-10 1 Q-1 1 6 -2 Q1 3 -10 1Z');
  const leafColors = ['#f9ad39', '#e86527', '#f8cd5c', '#e75025'];
  const petals = ['#fff6f4', '#ffd2dd', '#fff5fa', '#ffe6ec'];

  // [anchor x, fall duration, initial cycle, size, lateral swing]
  const blossoms = [
    [75, 8.3, .67, .85, 44], [168, 10.7, .2, .63, 89],
    [321, 8.9, .91, .92, 77], [373, 12.1, .41, .75, 126],
    [521, 9.6, .06, .56, 95], [647, 11.4, .76, .82, 78],
    [788, 8.7, .58, .66, 107], [895, 11.3, .33, .91, 68],
    [1069, 9.8, .1, .82, 35]
  ];
  const leaves = [
    [112, 12.8, .66, .81, 107], [318, 10.9, .29, .74, 98],
    [670, 12.3, .85, .65, 132], [902, 11.2, .17, .88, 95],
    [1050, 13.3, .5, .63, 84]
  ];
  function drift(t, fall) {
    const items = fall ? leaves : blossoms;
    for (let i = 0; i < items.length; i++) {
      const [x0, period, start, scale, swing] = items[i];
      const u = (start + t / period) % 1;
      const beat = u * tau * 1.55 + i * 2.67;
      const x = x0 + swing * sin(beat) + 35 * sin(t * .52) + (u - .5) * 65;
      const y = -21 + u * (fall ? 485 : 437) + 10 * sin(2 * beat);
      const size = scale * (1 + .08 * sin(beat));
      const turn = cos(beat * 1.75);
      const a = smooth((1 - u) * 5) * (.76 + .23 * Math.abs(turn));
      if (a < .02) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(.56 * cos(beat) + t * .39 + i);
      ctx.scale(size, size * (.18 + .82 * Math.abs(turn)));
      ctx.globalAlpha = a;
      ctx.fillStyle = (fall ? leafColors : petals)[i % 4];
      ctx.strokeStyle = fall ? '#a44d1c' : '#dd759c';
      ctx.lineJoin = 'round';
      ctx.lineWidth = .95;
      ctx.fill(fall ? maple : petal);
      ctx.stroke(fall ? maple : petal);
      if (fall) {
        ctx.strokeStyle = '#853c2099';
        ctx.stroke(veins);
      } else {
        ctx.fillStyle = '#f8a0c7';
        ctx.fill(curl);
      }
      ctx.restore();
    }
  }

  // An uneven pulse avoids a row of lights blinking in unison.
  const glimmer = new Path2D('M0 -1 Q.08 -.08 .78 0 Q.08 .08 0 1 Q-.08 .08 -.78 0 Q-.08 -.08 0 -1Z');
  const ice = [[385,423],[617,550],[478,622],[583,350],[356,585],[636,672]];
  const sea = [[787,373],[839,356],[878,378],[952,363],[1004,383],[1071,366],[1105,386]];
  const christmas = [[795,300],[822,383],[780,396],[805,350],[880,403],[1037,410],[266,388],[731,56],[167,391],[756,428]];
  function sparkle(points, t, alpha, water) {
    if (alpha < .02) return;
    for (let i = 0; i < points.length; i++) {
      const speed = (water ? 4.5 : 1.8) + i * .083;
      const strength = Math.max(0, cos(t * speed + i * 2.39)) ** (water ? 5 : 9);
      if (strength < .045) continue;
      const [x, y] = points[i];
      const r = 4 + strength * (water ? 10 : 12);
      ctx.save();
      ctx.translate(x + (water ? 4 * sin(i + t * 2) : 0), y);
      ctx.globalAlpha = strength * alpha;
      ctx.fillStyle = water ? '#fffcea' : '#fffcec';
      ctx.scale(water ? r * 1.48 : r, water ? r * .42 : r);
      ctx.fill(glimmer);
      ctx.restore();
    }
  }
  const flakes = Array.from({length: 100}, (_, i) => {
    const depth = Math.random();
    return {x: Math.random() * (W + 100), y: Math.random() * (H + 20),
      speed: 17 + 50 * depth, radius: .95 + 2.25 * depth ** 2, phase: i * 1.95};
  });
  function snow(t) {
    ctx.fillStyle = '#fffdf5';
    for (const f of flakes) {
      const y = (f.y + t * f.speed) % (H + 20) - 10;
      const x = (f.x + t * 8) % (W + 100) - 50 + 15 * sin(t * .64 + f.phase);
      const mask = smooth((y - 327) / 130) * smooth((1128 - y) / 135);
      ctx.globalAlpha = (.74 + .22 * cos(t * 1.29 + f.phase)) * (1 - .78 * mask);
      ctx.beginPath();
      ctx.arc(x, y, f.radius, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    sparkle(christmas, t, .86, false);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const interval = 1000 / (device.matches ? 24 : 30);
    if (now - last < interval - .6) return;
    const dt = Math.min(.1, (now - last) / 1000);
    time += dt;
    last = now;
    still += ((phase === 'ready' ? 1 : 0) - still) * Math.min(1, 6 * dt);
    ctx.clearRect(0, 0, W, H);
    if (season === 'spring') drift(time, false);
    if (season === 'autumn') drift(time, true);
    if (season === 'summer') {
      sparkle(sea, time, phase === 'again' ? .9 : .72, true);
      sparkle(ice, time, still * .94, false);
    }
    if (season === 'winter') snow(time);
  }
  function sync() {
    const next = document.body.dataset.season;
    if (season !== next) {
      season = next;
      still = 0;
      ctx.clearRect(0, 0, W, H);
    }
    phase = card.dataset.phase;
    if (document.hidden || motion.matches || phase === 'loading' || !canvas.clientWidth) {
      cancelAnimationFrame(frame);
      frame = 0;
      ctx.clearRect(0, 0, W, H);
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.min(Math.round(canvas.clientWidth * dpr), W);
    const height = Math.round(width * H / W);
    if (width && (width !== canvas.width || height !== canvas.height)) {
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(width / W, 0, 0, height / H, 0, 0);
    }
    sync();
  }
  const observer = new MutationObserver(sync);
  observer.observe(document.body, {attributeFilter: ['data-season']});
  observer.observe(card, {attributeFilter: ['data-phase']});
  document.addEventListener('visibilitychange', sync);
  if (motion.addEventListener) motion.addEventListener('change', resize);
  else motion.addListener(resize);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);
  resize();
})();
