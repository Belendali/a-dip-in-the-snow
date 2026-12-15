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

  // Lay the three illustrated prints down, then the opening landscape.
  // The first film buffers behind the paper and starts only after it settles.
  async function arrive() {
    turning = true;
    highlight(current);
    setPhase('loading');
    const cards = [...backs].reverse().concat(front);
    const covers = cards.map((card, i) => {
      const key = seasons[wrap(current + i + 1)].key;
      const image = new Image();
      image.src = resource(key + (card === front ? '-start.webp' : '.webp'));
      card.style.setProperty('--poster', 'url("' + image.src + '")');
      return image;
    });
    prepareCard(current);
    if (!reduced.matches && front.animate) {
      const deck = byId('deck');
      let skip;
      const skipped = new Promise(resolve => { skip = resolve; });
      deck.addEventListener('pointerdown', skip, {once:true});
      const ready = Promise.all(covers.map(image => image.decode?.().catch(() => {})));
      await Promise.race([ready, skipped, new Promise(resolve => setTimeout(resolve, 650))]);
      document.body.classList.add('falling');
      const falls = cards.map((card, i) => {
        const side = [-1, 1, -.78, .58][i];
        const base = getComputedStyle(card).transform;
        const pose = (x, y, twist, tip, scale) =>
          'perspective(1100px) translate3d(' + x * side + '%, ' + y + ', 0) ' +
          'rotateX(' + tip + 'deg) rotate(' + twist * side + 'deg) scale(' + scale + ') ' +
          (base === 'none' ? '' : base);
        return card.animate([
          {transform:pose(23, '-116vh', 15, -24, 1.07), easing:'cubic-bezier(.35,.02,.7,.55)'},
          {transform:pose(-3.8, '-21%', -5.2, 8, 1.035), offset:.47, easing:'cubic-bezier(.14,.55,.24,1)'},
          {transform:pose(.5, '1.5%', .85, -1, .997), offset:.77, easing:'ease-out'},
          {transform:pose(-.12, '-.42%', -.17, .2, 1), offset:.89, easing:'ease-in-out'},
          {transform:pose(0, '0%', 0, 0, 1)}
        ], {duration:820, delay:410*i, fill:'backwards'});
      });
      await Promise.race([Promise.all(falls.map(a => a.finished)), skipped]);
      deck.removeEventListener('pointerdown', skip);
      falls.forEach(a => a.cancel());
    } else {
      stack(wrap(current + 1));
    }
    document.body.classList.remove('opening','falling');
    turning = false;
    if (requested !== current) return turn(requested);
    if (film.error) setPhase('boot');
    else play('intro', false);
  }
  arrive();
})();
