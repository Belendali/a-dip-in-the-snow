// One active film. The three prints behind it only need the illustrated stills.
(() => {
  'use strict';
  const seasons = [
    {key:'winter', name:'Winter', stop:85/24, verb:'dip', color:'#9ca5c6', scene:'Dip a marshmallow in hot chocolate at the Christmas market.'},
    {key:'spring', name:'Spring', stop:86/24, verb:'blow', color:'#d6b2b7', scene:'Blow a dandelion on Roosevelt Island.'},
    {key:'summer', name:'Summer', stop:70/24, verb:'split', color:'#75bbcf', scene:'Split a double ice pop at Coney Island.'},
    {key:'autumn', name:'Autumn', stop:82/24, verb:'snap', color:'#c39579', scene:'Take a Halloween photo in Central Park.'}
  ];
  const resource = name => name === 'winter.mp4' ? '../assets/snow.mp4' :
    name === 'winter.webp' ? '../assets/poster.webp' : 'media/' + name;
  const wrap = i => (i + seasons.length) % seasons.length;
  const byId = id => document.getElementById(id);
  const film = byId('film'), tap = byId('tap'), sound = byId('sound');
  const front = document.querySelector('.front');
  const backs = ['.near','.middle','.far'].map(s => document.querySelector(s));
  const seasonLabel = byId('season');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fromHash = () => Math.max(0, seasons.findIndex(s => '#' + s.key === location.hash.toLowerCase()));
  let current = fromHash(), requested = current, turning = false;
  let phase, resume, watch, attempt = 0, soundChoice = null, restoreSound = false;
  let finger = null, hold, keyHeld = false, springBack;

  function setPhase(value) {
    phase = front.dataset.phase = value;
    const title = {
      loading:'Loading', intro:'The family walks in', action:seasons[current].scene,
      ready:'Hold to ' + seasons[current].verb, again:'Play again',
      boot:film.error ? 'Retry' : 'Play', resume:'Resume'
    }[value];
    const active = ['ready','again','boot','resume'].includes(value);
    tap.setAttribute('aria-disabled', String(!active));
    tap.setAttribute('aria-label', title);
    if (active) {
      byId('label').textContent = title;
      byId('live').textContent = seasons[current].name + '. ' + title;
    }
    if (value !== 'intro') cancelAnimationFrame(watch);
  }

  function audio(on) {
    film.muted = !on;
    sound.setAttribute('aria-pressed', String(on));
    sound.title = on ? 'Mute' : 'Sound on';
    sound.setAttribute('aria-label', sound.title);
  }

  function checkStop() {
    const stop = seasons[current].stop;
    if (phase !== 'intro' || film.currentTime < stop - .008) return;
    setPhase('ready');
    film.pause();
    if (Math.abs(film.currentTime - stop) > .045) film.currentTime = stop;
  }
  function watchIntro() {
    checkStop();
    if (phase === 'intro' && !film.paused) watch = requestAnimationFrame(watchIntro);
  }

  async function play(value, user) {
    const token = ++attempt;
    if (user) audio(soundChoice !== false);
    setPhase(value);
    try {
      await film.play();
    } catch (error) {
      if (token !== attempt || phase !== value || film.error) return;
      if (error.name === 'NotAllowedError' && !film.muted) {
        restoreSound = user;
        audio(false);
        return play(value, false);
      }
      resume = value;
      setPhase(value === 'intro' && film.currentTime < .1 ? 'boot' : 'resume');
    }
  }

  function act() {
    release();
    if (turning) return;
    if (phase === 'ready') play('action', true);
    else if (phase === 'resume') play(resume, true);
    else if (phase === 'again' || phase === 'boot') {
      if (film.error) film.load();
      else film.currentTime = 0;
      play('intro', true);
    }
  }

  sound.addEventListener('click', () => {
    restoreSound = false;
    soundChoice = film.muted;
    audio(soundChoice);
  });
  film.addEventListener('playing', () => {
    if (turning || film.paused) return;
    film.style.transition = reduced.matches ? 'none' : 'opacity .16s ease-out';
    film.style.opacity = '1';
    cancelAnimationFrame(watch);
    watchIntro();
  });
  film.addEventListener('timeupdate', checkStop);
  film.addEventListener('ended', () => {
    if (!turning && film.ended) setPhase('again');
  });
  film.addEventListener('pause', () => {
    if (turning || !film.paused || film.ended || film.duration - film.currentTime < .06) return;
    checkStop();
    if (phase === 'intro' || phase === 'action') {
      resume = phase;
      setPhase('resume');
    }
  });
  film.addEventListener('error', () => {
    if (turning || !film.error) return;
    film.style.opacity = '0';
    setPhase('boot');
  });

  function paint(card, i) {
    card.style.setProperty('--poster', 'url("' + resource(seasons[i].key + '-start.webp') + '")');
  }
  function highlight(i) {
    document.body.dataset.season = seasons[i].key;
    document.querySelector('meta[name="theme-color"]').content = seasons[i].color;
    seasonLabel.textContent = seasons[i].name;
  }
  function prepareCard(i) {
    current = i;
    const season = seasons[i];
    restoreSound = false;
    paint(front, i);
    front.style.setProperty('--portrait', 'url("' + resource(season.key + '.webp') + '")');
    film.poster = resource(season.key + '-start.webp');
    film.style.transition = 'none';
    film.style.opacity = '0';
    film.setAttribute('aria-label', season.name + ' in New York. ' + season.scene);
    film.src = resource(season.key + '.mp4');
    audio(soundChoice === true);
  }

  // Put the destination under the moving card, even when skipping a season.
  function stack(target) {
    const order = seasons.map((_, j) => wrap(target + j)).filter(i => i !== current);
    backs.forEach((card, j) => paint(card, order[j]));
    return order;
  }
  function tilt(dx) {
    const x = Math.max(-1.15, Math.min(1.15, dx / front.offsetWidth));
    return 'translate(' + (x * 100) + '%,' + (-Math.abs(x) * 5) + '%) rotate(' + (x * 9) + 'deg)';
  }

  async function turn(target) {
    turning = true;
    release();
    springBack?.cancel();
    ++attempt;
    setPhase('loading');
    film.pause();
    highlight(target);
    const order = stack(target);
    if (!reduced.matches && front.animate) {
      const angles = backs.map(card => getComputedStyle(card).transform);
      const sign = wrap(target - current) === 3 ? 1 : -1;
      const start = front.style.transform || 'none';
      const out = tilt(sign * front.offsetWidth * 1.14);
      const animate = (node, a, b, duration, easing) => node.animate(
        [{transform:a},{transform:b}], {duration, easing, fill:'forwards'}
      );
      const rise = backs.map((node, j) =>
        animate(node, angles[j], angles[j-1] || 'none', 440, 'cubic-bezier(.2,.72,.25,1)'));
      const slide = animate(front, start, out, 245, 'cubic-bezier(.32,.07,.4,1)');
      await slide.finished;
      // While clear of the stack the actual moving video goes underneath it.
      front.style.zIndex = '-1';
      const tuck = animate(front, out, angles[2], 320, 'cubic-bezier(.3,.02,.18,1)');
      await tuck.finished;
      for (const animation of [slide,tuck,...rise]) animation.cancel();
    }
    front.style.zIndex = '';
    front.style.transform = '';
    [order[1], order[2], current].forEach((i, j) => paint(backs[j], i));
    turning = false;
    prepareCard(target);
    play('intro', false);
    if (requested !== target) turn(requested);
  }
  function choose(i) {
    requested = wrap(i);
    const hash = '#' + seasons[requested].key;
    if (location.hash !== hash) {
      try { history.replaceState(null, '', hash); } catch { location.hash = hash; }
    }
    if (!turning && requested !== current) turn(requested);
  }
  byId('prev').addEventListener('click', () => choose(requested - 1));
  byId('next').addEventListener('click', () => choose(requested + 1));
  window.addEventListener('hashchange', () => choose(fromHash()));

  function startHold() {
    tap.classList.add('pressing');
    hold = setTimeout(act, 210);
  }
  function clearHold() {
    clearTimeout(hold);
    tap.classList.remove('pressing');
  }
  function release() {
    clearHold();
    finger = null;
    keyHeld = false;
  }
  function cancelDrag() {
    release();
    if (turning || !front.style.transform) return;
    if (!reduced.matches && front.animate) {
      springBack = front.animate([{transform:front.style.transform},{transform:'none'}],
        {duration:270, easing:'cubic-bezier(.2,.8,.25,1.12)'});
    }
    front.style.transform = '';
  }

  tap.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || finger || turning || keyHeld) return;
    e.preventDefault();
    springBack?.cancel();
    finger = {id:e.pointerId, x:e.clientX, y:e.clientY, start:e.timeStamp, phase, direction:0};
    try { tap.setPointerCapture(e.pointerId); } catch {}
    if (phase === 'ready') startHold();
  });
  tap.addEventListener('pointermove', e => {
    if (finger?.id !== e.pointerId) return;
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
    if (!finger.direction && Math.hypot(dx,dy) < 9) return;
    clearHold();
    if (!finger.direction && Math.abs(dy) > Math.abs(dx)) return cancelDrag();
    const direction = dx < 0 ? 1 : -1;
    if (direction !== finger.direction) stack(wrap(current + direction));
    finger.direction = direction;
    if (!reduced.matches) front.style.transform = tilt(dx);
  });
  tap.addEventListener('pointerup', e => {
    if (finger?.id !== e.pointerId) return;
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
    const d = Math.abs(dx), elapsed = e.timeStamp - finger.start;
    if (d > Math.abs(dy) && (d > front.offsetWidth * .16 || (d > 25 && d > elapsed * .45))) {
      choose(current + (dx < 0 ? 1 : -1));
    } else if (!finger.direction && finger.phase === phase && phase !== 'ready' && d < 9 && Math.abs(dy) < 9) {
      act();
    } else cancelDrag();
  });
  for (const name of ['pointercancel','lostpointercapture']) {
    tap.addEventListener(name, e => { if (finger?.id === e.pointerId) cancelDrag(); });
  }
  tap.addEventListener('contextmenu', e => e.preventDefault());
  // Assistive technologies may activate the button without any pointer events.
  tap.addEventListener('click', e => { if (e.detail === 0 && !keyHeld) act(); });
  window.addEventListener('pointerup', () => {
    if (restoreSound && soundChoice !== false) { restoreSound = false; audio(true); }
  });
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!e.repeat) choose(requested + (e.key === 'ArrowRight' ? 1 : -1));
      return;
    }
    if (e.target !== tap && e.target !== document.body && !(e.key === ' ' && e.target.closest('nav'))) return;
    if (![' ','Enter'].includes(e.key)) return;
    e.preventDefault();
    if (turning || finger || e.repeat || keyHeld) return;
    if (phase === 'ready' && e.key === ' ') { keyHeld = true; startHold(); }
    else act();
  });
  window.addEventListener('keyup', e => { if (e.key === ' ' && keyHeld) release(); });
  window.addEventListener('blur', cancelDrag);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelDrag(); });

  // Orbit the stack, then lift the camera and push in as winter touches down.
  // Sample the two overlapping curves once and let the browser interpolate.
  function cameraPath(width, portrait) {
    return Array.from({length:49}, (_, n) => {
      const t = n / 48;
      const orbit = 1 - (1 - t) ** 2;
      const u = Math.max(0, (t - .52) / .48);
      const push = u * u * (3 - 2 * u);
      const tilt = (55 - 19 * orbit) * (1 - push);
      const pan = (-6 + 10 * orbit) * (1 - push);
      const rise = (13 - 5 * orbit) * (1 - push);
      const roll = (-20 + 26 * orbit) * (1 - push);
      const zoom = 1 - (.30 + .12 * portrait - .08 * orbit) * (1 - push);
      return {transform: `perspective(${3 * width}px) translate(${pan}%, ${rise}%)
        scale3d(${zoom},${zoom},${zoom}) rotateX(${tilt}deg) rotateZ(${roll}deg)`};
    });
  }

  function openingShot(cards, animations, shadows) {
    const deck = byId('deck');
    const width = Math.max(1, deck.offsetWidth);
    const duration = 2820;
    // Tall phones have more space above the deck but less room for sideways drift.
    const extraHeight = Math.max(0, innerHeight / width - 1.64);
    const portrait = Math.min(1, Math.max(0, (width / innerWidth - .56) * 4));
    const entry = 1.95 + Math.min(1.28, extraHeight);
    const angles = cards.map(card => getComputedStyle(card).transform);
    animations.push(deck.animate(cameraPath(width, portrait), {duration}));
    animations.push(document.querySelector('.frost').animate([
      {transform:'translate(3%, -4%) scale(1.16)'},
      {transform:'translate(-1.6%, -2%) scale(1.09)', offset:.56},
      {transform:'none'}
    ], {duration, easing:'cubic-bezier(.3,.2,.4,1)'}));

    cards.forEach((card, i) => {
      const top = card === front;
      const delay = [0, 470, 935, 1490][i];
      const fall = top ? 980 : 830;
      const span = duration - delay;
      const direction = [-1, 1, -.83, .72][i];
      const side = direction * (1 - .48 * portrait);
      const drift = [30 + 8 * extraHeight, 0, 6, -5][i] * portrait;
      const fan = top ? 0 : direction * (1 - .23 * portrait);
      const layer = i * .8;
      const rest = angles[i] === 'none' ? '' : angles[i];
      const pose = (x, y, lift, yaw, pitch, bank) =>
        `translate3d(${x}%, ${y}%, ${lift * width + layer}px)
         rotateZ(${yaw}deg) rotateX(${pitch}deg) rotateY(${bank}deg) ${rest}`;
      const land = pose(6 * fan, 1.5 * fan, 0, 5 * fan, 0, 0);
      // Touch one corner down first, then lower the opposite edge.
      const track = [
        {transform:pose(32*side + drift, -58 - 32*portrait, entry, 26*side, -24, 15*side),
          offset:0, opacity:0, easing:'cubic-bezier(.31,.22,.61,.75)'},
        {opacity:1, offset:.04},
        {transform:pose(15*side + drift*.55, -16, .62, 12*side, -10, -10*side),
          offset:.38, easing:'cubic-bezier(.32,.4,.56,.8)'},
        {transform:pose(6*fan - 3*side, 1.5*fan + 1, .052, 5*fan - 2*side, 2.5, -2.8*side),
          offset:.69, easing:'cubic-bezier(.22,.52,.38,1)'},
        {transform:pose(6*fan - side, 1.5*fan + .5, .009, 5*fan - .65*side, -.6, .25*side),
          offset:.8, easing:'ease-out'},
        {transform:land, offset:1}
      ];
      // The top stamp stays put while the others slide into their resting angles.
      track.forEach(frame => { frame.offset *= fall / span; });
      if (!top) {
        track.push({transform:land, offset:(2040 - delay) / span, easing:'cubic-bezier(.4,0,.2,1)'});
      }
      track.push({transform:angles[i], offset:1});
      animations.push(card.animate(track, {duration:span, delay, fill:'both'}));

      // Project a soft shadow onto the previous card, independent of the flying paper.
      const shade = document.createElement('div');
      shade.className = 'cast';
      card.before(shade);
      shadows.push(shade);
      const shadow = (x, y, scale) =>
        `translate3d(${x}%, ${y}%, ${layer - .38}px) rotate(${5*fan}deg) scale(${scale}) ${rest}`;
      animations.push(shade.animate([
        {transform:shadow(24*side + 12, -10, .76), opacity:0},
        {transform:shadow(12*side + 6, 0, .90), opacity:.12, offset:.45},
        {transform:shadow(6*fan + 2, 1.5*fan + 3, 1), opacity:.32, offset:.7},
        {transform:shadow(6*fan, 1.5*fan, .97), opacity:0}
      ], {duration:fall, delay, fill:'both'}));
    });
  }

  async function dropCards() {
    const cards = [...backs].reverse().concat(front);
    const covers = cards.map((card, i) => {
      const key = seasons[wrap(current + i + 1)].key;
      const image = new Image();
      image.src = resource(key + (card === front ? '-start.webp' : '.webp'));
      card.style.setProperty('--poster', 'url("' + image.src + '")');
      return image.decode?.().catch(() => {});
    });
    prepareCard(current);
    const animations = [], shadows = [];
    let skip;
    const skipped = new Promise(resolve => { skip = () => resolve(false); });
    const shortcut = e => { if (['Escape','Enter',' '].includes(e.key)) skip(); };
    window.addEventListener('pointerdown', skip, {once:true});
    window.addEventListener('keydown', shortcut);
    reduced.addEventListener?.('change', skip);
    try {
      const ready = Promise.all(covers).then(() => true);
      const deadline = new Promise(resolve => setTimeout(() => resolve(true), 800));
      if (!await Promise.race([ready, skipped, deadline])) return;
      document.body.classList.add('falling');
      openingShot(cards, animations, shadows);
      await Promise.race([Promise.all(animations.map(a => a.finished)), skipped]);
    } catch (error) {
      console.warn('Skipping the opening animation', error);
    } finally {
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', shortcut);
      reduced.removeEventListener?.('change', skip);
      animations.forEach(a => a.cancel());
      shadows.forEach(shade => shade.remove());
    }
  }

  async function arrive() {
    turning = true;
    highlight(current);
    setPhase('loading');
    if (!reduced.matches && front.animate) {
      await dropCards();
    } else {
      stack(wrap(current + 1));
      prepareCard(current);
    }
    document.body.classList.remove('opening','falling');
    turning = false;
    if (requested !== current) return turn(requested);
    if (film.error) setPhase('boot');
    else play('intro', false);
  }
  arrive();
})();
