/* From Sketch to Studio: interactions. Plain JS, no build step. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- HERO: draw in, then flood with colour on scroll ---------- */
  var portrait = document.querySelector('[data-portrait]');
  if (portrait && !reduce.matches) {
    var sheet = portrait.closest('.hero-sheet');
    var hero = portrait.closest('.hero');
    var color = portrait.querySelector('.portrait-color');
    var DROP = 14;      // % size of the first drop of colour
    var FULL = 330;     // % size at which the bloom covers the whole drawing
    var dropped = false;

    function decode(src) {
      var i = new Image(); i.src = src;
      return i.decode ? i.decode().catch(function () {}) : Promise.resolve();
    }

    function progress() {
      var reach = hero.offsetHeight * 0.45;
      return Math.max(0, Math.min(1, window.scrollY / reach));
    }
    function paint() {
      var p = progress();
      var base = dropped ? DROP : 0;
      if (p > 0 || dropped) color.style.setProperty('--bloom', (base + p * (FULL - base)).toFixed(2) + '%');
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { ticking = false; paint(); });
    }, { passive: true });

    Promise.all([decode('img/portrait-line.webp'), decode('img/portrait-color.webp')]).then(function () {
      // if the page opened already scrolled (reload mid-page), skip the lesson
      if (progress() >= 1) { dropped = true; paint(); sheet.classList.add('is-noted'); return; }
      portrait.classList.add('is-drawing');
      // the note writes on as the last pencil pass lands (~1.26s)
      setTimeout(function () { sheet.classList.add('is-noted'); }, 1080);
      // then one drop of colour waits for the first scroll
      setTimeout(function () {
        dropped = true;
        portrait.classList.add('is-dropping');
        paint();
        setTimeout(function () { portrait.classList.remove('is-dropping'); }, 560);
      }, 1500);
    });
  }

  /* ---------- THE WALL: tap bare brick to spray it. Clears on reload; nothing is stored. ---------- */
  var layer = document.querySelector('.spray-layer');
  var dock = document.querySelector('[data-cherub]');
  var ink = '#F2B705';   // yellow pops hardest on red brick
  // full URLs: a url() inside a custom property would otherwise resolve against the stylesheet
  var MASKS = ['img/spray-0.webp', 'img/spray-1.webp', 'img/spray-2.webp'].map(function (p) { return new URL(p, document.baseURI).href; });
  // anything on paper, or anything you can use, is never sprayed
  var NOT_WALL = 'a, button, input, label, select, textarea, canvas, img, svg, figure, dialog, ' +
                 '.paper-col, .hero-copy, .contact-copy, .doodle, .masthead ul, .site-foot, .cherub-dock';
  function isWall(el) { return !!el && !el.closest(NOT_WALL); }

  function sprayAt(pageX, pageY) {
    if (!layer) return;
    var s = document.createElement('span');
    var size = 150 + Math.random() * 110;
    s.className = 'spray';
    s.style.left = pageX + 'px'; s.style.top = pageY + 'px';
    s.style.setProperty('--s', Math.round(size) + 'px');
    s.style.setProperty('--r', Math.round(Math.random() * 360) + 'deg');
    s.style.setProperty('--m', 'url(' + MASKS[Math.floor(Math.random() * MASKS.length)] + ')');
    s.style.setProperty('--ink', ink);
    layer.appendChild(s);
    if (layer.children.length > 160) layer.removeChild(layer.firstChild);   // keep the page light
  }

  document.addEventListener('click', function (e) {
    if (e.button !== 0 || !isWall(e.target)) return;
    if (window.getSelection && String(window.getSelection())) return;      // a text selection isn't a tap
    sprayAt(e.pageX, e.pageY);
  });

  if (dock) (function () {
    var cherub = dock.querySelector('.cherub');
    var fan = dock.querySelector('.can-fan');
    var cans = [].slice.call(dock.querySelectorAll('.can'));
    function setOpen(open) {
      dock.classList.toggle('is-open', open);
      cherub.setAttribute('aria-expanded', String(open));
      fan.inert = !open;
      if (open) (cans.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; })[0] || cans[0]).focus({ preventScroll: true });
    }
    cherub.addEventListener('click', function () { setOpen(!dock.classList.contains('is-open')); });
    cans.forEach(function (c) {
      c.addEventListener('click', function () {
        ink = c.getAttribute('data-ink');
        dock.style.setProperty('--ink', ink);
        cans.forEach(function (o) { o.setAttribute('aria-pressed', String(o === c)); });
        setOpen(false);
        cherub.focus({ preventScroll: true });
      });
    });
    // keyboard and switch users: spray a few marks onto brick that's on screen right now
    dock.querySelector('[data-spray-now]').addEventListener('click', function () {
      var made = 0;
      for (var t = 0; t < 60 && made < 3; t++) {
        var x = Math.random() * window.innerWidth, y = Math.random() * window.innerHeight;
        if (isWall(document.elementFromPoint(x, y))) { sprayAt(x + window.scrollX, y + window.scrollY); made++; }
      }
    });
    dock.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dock.classList.contains('is-open')) { setOpen(false); cherub.focus(); }
    });
    document.addEventListener('pointerdown', function (e) {
      if (dock.classList.contains('is-open') && !dock.contains(e.target)) setOpen(false);
    });
    // hide it if it's in the way; a small tab at the edge brings it back
    var reopen = document.querySelector('[data-dock-reopen]');
    dock.querySelector('.cherub-close').addEventListener('click', function () {
      setOpen(false);
      dock.hidden = true;          // spraying keeps the last ink
      if (reopen) { reopen.hidden = false; reopen.focus({ preventScroll: true }); }
    });
    if (reopen) reopen.addEventListener('click', function () {
      reopen.hidden = true;
      dock.hidden = false;
      cherub.focus({ preventScroll: true });
    });
  })();

  /* ---------- HERO GRAFFITI: toggle between the drawing and the headshot ----------
     Showing the photo: the CG can sprays the headshot onto the brick (left to right) while
     the drawing fades under it, then tags the quote. Going back plays the same thing in
     reverse, a little faster. Tapping mid-way turns it around from wherever it is. */
  var flipRoot = document.querySelector('[data-flip-root]');
  if (flipRoot) (function () {
    var btn = flipRoot.querySelector('[data-flip]');
    var label = btn.querySelector('.canvas-turn-label');
    var face = flipRoot.querySelector('.canvas-flip');
    var front = flipRoot.querySelector('.canvas-front');
    var stencil = flipRoot.querySelector('.stencil');
    var can = stencil.querySelector('.stencil-can');
    var PASSES = [   // element, duration (ms), where the can rides (fraction of the piece's height)
      ['.mural-photo', 640, .42],
      ['.stencil-tag', 520, .9]
    ];
    var showing = false, anims = [];

    function setReadable(photo) {
      // only the side that's showing is read out and reachable
      stencil.inert = !photo; stencil.setAttribute('aria-hidden', String(!photo));
      front.setAttribute('aria-hidden', String(photo));
      label.textContent = photo ? 'Show the drawing' : 'Show the photo';
    }
    function build() {
      var W = face.offsetWidth, H = face.offsetHeight, canW = W * .34, t = 0, total = 0;
      PASSES.forEach(function (p) { total += p[1]; });
      var frames = [], list = [];
      PASSES.forEach(function (p) {
        var el = stencil.querySelector(p[0]), tag = el.classList.contains('stencil-tag');
        var y = H * p[2] - canW * .55;
        frames.push({ offset: t / total, opacity: 1, transform: 'translate(' + (-canW * .45) + 'px,' + y + 'px) rotate(-8deg)' });
        frames.push({ offset: (t + p[1]) / total, opacity: 1, transform: 'translate(' + (W - canW * .55) + 'px,' + (y - 6) + 'px) rotate(4deg)' });
        list.push(el.animate(
          [{ clipPath: tag ? 'inset(-20% 100% -20% 0)' : 'inset(0 100% 0 0)' },
           { clipPath: tag ? 'inset(-20% 0 -20% 0)' : 'inset(0 0 0 0)' }],
          { duration: p[1], delay: t, easing: 'linear', fill: 'both' }));
        t += p[1];
      });
      frames[0].opacity = 0; frames[frames.length - 1].opacity = 0;   // the can arrives and leaves
      list.push(can.animate(frames, { duration: total, easing: 'linear', fill: 'both' }));
      // the drawing fades out under the first pass
      list.push(front.animate([{ opacity: 1 }, { opacity: 0 }], { duration: PASSES[0][1], easing: 'linear', fill: 'both' }));
      return list;
    }
    function settle() {
      Promise.all(anims.map(function (a) { return a.finished; })).then(function () {
        if (!showing) {                                   // fully back on the drawing: tidy up
          anims.forEach(function (a) { a.cancel(); });
          anims = [];
          flipRoot.classList.remove('is-sprayed');
        }
      }, function () {});
    }
    function toggle() {
      showing = !showing;
      setReadable(showing);
      if (reduce.matches || !stencil.animate) { flipRoot.classList.toggle('is-sprayed', showing); return; }
      if (showing) flipRoot.classList.add('is-sprayed');
      if (!anims.length) anims = build();
      // forward to show the photo; backward (a bit quicker) to return to the drawing
      anims.forEach(function (a) { a.playbackRate = showing ? 1 : -1.5; a.play(); });
      settle();
    }
    btn.addEventListener('click', toggle);
    face.addEventListener('click', toggle);
  })();

  /* ---------- LIGHTBOX: one native dialog for the whole site ---------- */
  var lb = document.querySelector('.lightbox');
  function openLightbox(img, caption, tall) {
    if (!lb || !lb.showModal) return;
    lb.classList.toggle('is-tall', !!tall);
    lb.scrollTop = 0;
    var big = lb.querySelector('img');
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    lb.querySelector('figcaption').textContent = caption || '';
    lb.showModal();
  }
  if (lb) {
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); }); // click the backdrop
    lb.addEventListener('close', function () { lb.querySelector('img').removeAttribute('src'); });
  }

  /* ---------- SKETCHBOOK SPREADS: the stage follows your reading ---------- */
  [].forEach.call(document.querySelectorAll('[data-spread]'), function (spread) {
    var beats = [].slice.call(spread.querySelectorAll('.beat'));
    var figs = [].slice.call(spread.querySelectorAll('.stage-fig'));
    var steps = [].slice.call(spread.querySelectorAll('.stage-steps li'));
    var cap = spread.querySelector('.stage-cap');
    var stagePage = spread.querySelector('.page--stage');
    var current = -1, settle = 0;

    function show(i, instant) {
      if (i === current || !figs[i]) return;
      var next = figs[i], prev = figs[current];
      var dir = i > current ? 'from-right' : 'from-left';   // forward reads left to right
      figs.forEach(function (f) { if (f !== prev && f !== next) f.classList.remove('is-on', 'is-under', 'from-right', 'from-left'); });
      if (prev) { prev.classList.remove('is-on', 'from-right', 'from-left'); prev.classList.add('is-under'); }
      next.classList.remove('is-under', 'is-on', 'from-right', 'from-left');
      if (!instant) {
        next.classList.add(dir);
        void next.offsetWidth;                                // commit the hidden start before wiping in
        next.classList.remove(dir);
      }
      next.classList.add('is-on');
      current = i;

      var step = next.getAttribute('data-step');
      steps.forEach(function (s) { s.classList.toggle('is-on', s.getAttribute('data-step') === step); });
      var fc = next.querySelector('figcaption');
      if (cap && fc) cap.textContent = fc.textContent;

      clearTimeout(settle);
      settle = setTimeout(function () { if (prev && prev !== figs[current]) prev.classList.remove('is-under'); }, 560);
    }

    function readingLine() {
      // on a phone the stage pins to the top, so read just below it
      var r = stagePage.getBoundingClientRect();
      var pinnedTop = getComputedStyle(stagePage).position === 'sticky';
      return pinnedTop ? r.bottom + (window.innerHeight - r.bottom) * 0.35 : window.innerHeight * 0.5;
    }

    function pick() {
      var box = spread.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      var line = readingLine(), best = 0;
      beats.forEach(function (b, n) { if (b.getBoundingClientRect().top < line) best = n; });
      show(parseInt(beats[best].getAttribute('data-stage'), 10));
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { ticking = false; pick(); });
    }, { passive: true });
    window.addEventListener('resize', pick);

    show(0, true);
    pick();

    function zoom(which) {
      var f = figs[current];
      var img = (which && f.querySelector('img[data-layer="' + which + '"]')) || f.querySelector('img');
      var label = f.querySelector('figcaption').textContent;
      if (which) label += which === 'before' ? ', the original' : ', the redesign';
      openLightbox(img, label, f.hasAttribute('data-tall'));
    }
    [].forEach.call(spread.querySelectorAll('[data-zoom]'), function (b) {
      b.addEventListener('click', function () { zoom(b.getAttribute('data-zoom')); });
    });
    if (!spread.hasAttribute('data-vellum')) {
      figs.forEach(function (f) { f.querySelector('img').addEventListener('click', function () { zoom(); }); });
    } else {
      vellum(spread.querySelector('.vellum-frame'));
    }
  });

  /* ---------- PRINTS: any taped print opens in the lightbox ---------- */
  [].forEach.call(document.querySelectorAll('[data-print]'), function (b) {
    b.addEventListener('click', function () {
      var img = b.querySelector('img');
      var h = b.parentNode.querySelector('h4');
      openLightbox(img, h ? h.textContent : img.alt);
    });
  });

  /* ---------- BLIND BOX: tear the tab, meet a cherub ---------- */
  var box = document.querySelector('[data-blindbox]');
  if (box) (function () {
    var CHERUBS = [
      { src: 'img/cherub-1.webp', who: 'the cherub with a hair bun and a key ring', alt: 'Pencil sketch of a cherub with its hair in a bun, sitting on a cloud beside a key ring' },
      { src: 'img/cherub-2.webp', who: 'the cherub with a heart on its forehead', alt: 'Pencil sketch of a cherub with a heart on its forehead, nestled in a fluffy cloud' },
      { src: 'img/cherub-3.webp', who: 'the cherub with a triangle on its forehead', alt: 'Pencil sketch of a cherub with a triangle on its forehead, on a fuzzy cloud' }
    ];
    var lid = box.querySelector('.bb-lid');
    var tab = box.querySelector('[data-tear]');
    var again = box.querySelector('[data-again]');
    var card = box.querySelector('.bb-card');
    var status = box.querySelector('.bb-status');
    var last = -1, open = false;

    function pickNext() {
      var i; do { i = Math.floor(Math.random() * CHERUBS.length); } while (i === last);
      last = i; return i;
    }
    function reveal() {
      if (open) return;
      open = true;
      var i = pickNext(), c = CHERUBS[i], img = card.querySelector('img');
      img.src = c.src; img.alt = c.alt;
      card.removeAttribute('aria-hidden');
      lid.style.transform = ''; tab.style.transform = '';
      box.classList.remove('is-closing');
      box.classList.add('is-open');
      status.textContent = 'You got ' + c.who + '. Sketch ' + (i + 1) + ' of ' + CHERUBS.length + ', from my sketchboard.';
      again.hidden = false;
      again.focus({ preventScroll: true });
    }
    function close() {
      if (!open) return;
      open = false;
      box.classList.add('is-closing');
      box.classList.remove('is-open');
      card.setAttribute('aria-hidden', 'true');
      status.textContent = '';
      again.hidden = true;
      tab.focus({ preventScroll: true });
      setTimeout(function () { box.classList.remove('is-closing'); }, 220);
    }

    // drag the tab: the lid peels back with the pull and tears free past 60%
    var down = false, moved = false, x0 = 0, p = 0;
    function peel(dx) {
      var reach = lid.clientWidth * 0.7;
      p = Math.max(0, Math.min(1, dx / reach));
      lid.style.transform = 'rotate(' + (-p * 14) + 'deg) translateY(' + (-p * 5) + 'px)';
      tab.style.transform = 'translateX(' + Math.max(0, Math.min(dx, reach)) + 'px)';
    }
    tab.addEventListener('pointerdown', function (e) {
      if (open || e.button !== 0) return;
      down = true; moved = false; x0 = e.clientX; p = 0;
    });
    tab.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (!moved && Math.abs(e.clientX - x0) < 6) return;
      if (!moved) { moved = true; tab.setPointerCapture(e.pointerId); lid.style.transition = 'none'; tab.style.transition = 'none'; }
      peel(e.clientX - x0);
    });
    function release() {
      if (!down) return;
      down = false;
      lid.style.transition = ''; tab.style.transition = '';
      if (!moved) return;                                   // a plain click is handled by the click event
      if (p > 0.6) { reveal(); return; }
      // not far enough: settle back
      lid.style.transition = 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1)';
      tab.style.transition = 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1)';
      lid.style.transform = ''; tab.style.transform = '';
    }
    tab.addEventListener('pointerup', release);
    tab.addEventListener('pointercancel', release);
    tab.addEventListener('click', function (e) {
      if (moved) { moved = false; e.preventDefault(); return; }   // the drag already decided
      reveal();                                                    // click, tap, Enter or Space
    });
    again.addEventListener('click', close);
  })();

  /* ---------- CRIT WALL: the cards settle once, as the wall comes into view ---------- */
  var wall = document.querySelector('[data-wall]');
  if (wall && !reduce.matches && 'IntersectionObserver' in window) {
    // reading order, left column first; gaps shrink as the group goes on (55, 45, 38, 32...)
    var order = [].slice.call(wall.querySelectorAll('.wall-col')).reduce(function (all, col) {
      return all.concat([].slice.call(col.querySelectorAll('.card')));
    }, []);
    var t = 0;
    order.forEach(function (c, n) { c.style.setProperty('--settle', Math.round(t) + 'ms'); t += 55 * Math.pow(0.85, n); });
    var startsInView = wall.getBoundingClientRect().top < window.innerHeight * 0.85;
    if (!startsInView) {
      wall.classList.add('is-waiting');
      var io = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        wall.classList.add('is-settled');
        requestAnimationFrame(function () { wall.classList.remove('is-waiting'); });
      }, { threshold: 0.15 });
      io.observe(wall);
    }
  }

  /* ---------- LEAVE A MARK: a local doodle canvas. Nothing is saved or sent. ---------- */
  var canvas = document.querySelector('[data-doodle]');
  if (canvas && canvas.getContext) (function () {
    var sheet = canvas.parentNode;
    var ctx = canvas.getContext('2d');
    var dpr = 1, W = 0, H = 0;

    function size() {
      // keep what's drawn when the sheet changes size
      var keep = null;
      if (W && H) { keep = document.createElement('canvas'); keep.width = canvas.width; keep.height = canvas.height; keep.getContext('2d').drawImage(canvas, 0, 0); }
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (keep) ctx.drawImage(keep, 0, 0, keep.width, keep.height, 0, 0, W, H);
    }
    size();
    var rt = 0;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 120); });

    function paint() {
      var v = (document.querySelector('input[name="paint"]:checked') || {}).value || '#D2281E';
      return v;
    }
    function style(width) {
      var p = paint();
      if (p === 'pencil') { ctx.strokeStyle = '#2B2A28'; ctx.globalAlpha = .85; ctx.lineWidth = Math.max(1.2, width * .22); }
      else { ctx.strokeStyle = p; ctx.globalAlpha = .82; ctx.lineWidth = width; }
    }
    function marked() { sheet.classList.add('has-marks'); }

    // brush: width follows pen pressure, or slows-to-thick for mouse and finger
    var drawing = false, last = null, mid = null, w = 10;
    function at(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }; }
    canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      drawing = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      last = mid = at(e); w = 10;
      style(e.pointerType === 'pen' && e.pressure ? 4 + e.pressure * 16 : w);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(last.x + .01, last.y); ctx.stroke(); // a dot for a tap
      marked();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      var events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      if (!events.length) events = [e];
      events.forEach(function (ev) {
        var p = at(ev);
        var dist = Math.hypot(p.x - last.x, p.y - last.y), dt = Math.max(1, p.t - last.t);
        var target = ev.pointerType === 'pen' && ev.pressure ? 4 + ev.pressure * 16 : Math.max(4, Math.min(16, 16 - (dist / dt) * 4));
        w += (target - w) * .3;
        var m = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
        style(w);
        ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.quadraticCurveTo(last.x, last.y, m.x, m.y); ctx.stroke();
        last = p; mid = m;
      });
    });
    function stop() { drawing = false; }
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);

    // keyboard and switch users: one loose brushstroke across the sheet
    document.querySelector('[data-mark]').addEventListener('click', function () {
      var x = W * (.15 + Math.random() * .2), y = H * (.3 + Math.random() * .4);
      style(8 + Math.random() * 6);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (var i = 0; i < 4; i++) {
        var nx = x + W * (.12 + Math.random() * .08), ny = H * (.2 + Math.random() * .6);
        ctx.quadraticCurveTo((x + nx) / 2, y + (Math.random() - .5) * H * .4, nx, ny);
        x = nx; y = ny;
      }
      ctx.stroke();
      marked();
    });
    document.querySelector('[data-clear]').addEventListener('click', function () {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
      sheet.classList.remove('has-marks');
    });
  })();

  /* ---------- VELLUM: drag the tracing paper over the original ---------- */
  function vellum(frame) {
    var handle = frame.querySelector('.vellum-handle');
    var edge = frame.querySelector('.vellum-edge');
    var afters = [].slice.call(frame.querySelectorAll('.layer--after'));
    var v = 50, width = frame.clientWidth, glideTimer = 0;

    function apply() {
      var x = width * v / 100;
      handle.style.transform = 'translateX(' + Math.max(24, Math.min(width - 24, x)) + 'px)'; // tape stays grabbable at the ends
      edge.style.transform = 'translateX(' + (x - 1) + 'px)';
      var clip = 'inset(0 0 0 ' + v + '%)';
      afters.forEach(function (a) { a.style.clipPath = clip; });
      frame.classList.toggle('hide-before', v < 14);
      frame.classList.toggle('hide-after', v > 86);
      var r = Math.round(v);
      handle.setAttribute('aria-valuenow', r);
      handle.setAttribute('aria-valuetext',
        r <= 0 ? 'All redesign' : r >= 100 ? 'All original' : r + ' percent original, ' + (100 - r) + ' percent redesign');
    }
    function set(next, glide) {
      v = Math.max(0, Math.min(100, next));
      clearTimeout(glideTimer);
      frame.classList.toggle('is-gliding', !!glide && !reduce.matches);
      if (glide) glideTimer = setTimeout(function () { frame.classList.remove('is-gliding'); }, 320);
      apply();
    }
    function pct(clientX) {
      var r = frame.getBoundingClientRect();
      return (clientX - r.left) / r.width * 100;
    }

    // drag: grab the tape (or anywhere on the sheet) and it follows the pointer 1:1
    var dragging = false, startX = 0, moved = false, lastX = 0, lastT = 0, vel = 0;
    frame.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      dragging = true; moved = false;
      startX = lastX = e.clientX; lastT = e.timeStamp; vel = 0;
      width = frame.clientWidth;
    });
    frame.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      if (!moved && Math.abs(e.clientX - startX) < 6) return;       // let a vertical swipe stay a scroll
      if (!moved) { moved = true; frame.setPointerCapture(e.pointerId); }
      var dt = e.timeStamp - lastT;
      if (dt > 0) vel = (e.clientX - lastX) / dt;
      lastX = e.clientX; lastT = e.timeStamp;
      set(pct(e.clientX), false);
    });
    function end(e) {
      if (!dragging) return;
      dragging = false;
      if (!moved) { set(pct(e.clientX), true); return; }            // a tap glides the edge to that spot
      if (Math.abs(vel) > 0.9) set(vel > 0 ? 100 : 0, true);         // a flick throws the sheet to the end
    }
    frame.addEventListener('pointerup', end);
    frame.addEventListener('pointercancel', function () { dragging = false; });

    handle.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 20 : 5, next = null;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = v - step;
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = v + step;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = 100;
      else if (e.key === 'PageDown') next = v - 20;
      else if (e.key === 'PageUp') next = v + 20;
      if (next === null) return;
      e.preventDefault();
      set(next, false);
    });
    // fallback focus ring for browsers without :has()
    handle.addEventListener('focus', function () { if (handle.matches(':focus-visible')) frame.classList.add('has-focus'); });
    handle.addEventListener('blur', function () { frame.classList.remove('has-focus'); });

    window.addEventListener('resize', function () { width = frame.clientWidth; apply(); });
    apply();
  }
})();
