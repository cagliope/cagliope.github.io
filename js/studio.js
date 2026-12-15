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

    // start the draw-in once the drawing is actually on screen (on phones it sits below the name)
    function inView() {
      return new Promise(function (ok) {
        if (!('IntersectionObserver' in window)) return ok();
        var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); ok(); } }, { threshold: .35 });
        io.observe(sheet);
      });
    }
    Promise.all([decode('img/portrait-line.webp'), decode('img/portrait-color.webp'), inView()]).then(function () {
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
    // on a phone, slide the can out of the text while you read down; scrolling up brings it back
    var lastY = window.scrollY, narrow = window.matchMedia('(max-width: 760px)');
    window.addEventListener('scroll', function () {
      var y = window.scrollY, down = y > lastY + 4, up = y < lastY - 4;
      if (down || up) lastY = y;
      if (!narrow.matches || dock.classList.contains('is-open')) { dock.classList.remove('is-tucked'); return; }
      if (down && y > window.innerHeight * 0.6) dock.classList.add('is-tucked');
      else if (up) dock.classList.remove('is-tucked');
    }, { passive: true });
    dock.addEventListener('focusin', function () { dock.classList.remove('is-tucked'); });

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

  /* ---------- HERO STICKERS: peel the drawing back to find the photo ----------
     Drag the bottom-right corner: the sticker folds back along the crease between the corner and
     your finger (the perpendicular bisector), and the backing shows on the flap. Past ~45% it comes
     off; less and it snaps back. A tap, or the button, peels it (or sticks it back) in one go. */
  var peelRoot = document.querySelector('[data-peel]');
  if (peelRoot) (function () {
    var area = peelRoot.querySelector('.peel-area');
    var draw = peelRoot.querySelector('.sticker-draw');
    var photo = peelRoot.querySelector('.sticker-photo');
    var flap = peelRoot.querySelector('.sticker-flap');
    var grip = peelRoot.querySelector('.peel-grip');
    var btn = peelRoot.querySelector('[data-peel-toggle]');
    var label = btn.querySelector('.canvas-turn-label');
    var peeled = false, tween = 0, W = 0, H = 0, P = null;

    function poly(pts) { return 'polygon(' + pts.map(function (p) { return p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px'; }).join(',') + ')'; }
    // clip a polygon to the half-plane where side(x) <= 0 (Sutherland–Hodgman, one edge)
    function clip(pts, side) {
      var out = [];
      for (var i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length], sa = side(a), sb = side(b);
        if (sa <= 0) out.push(a);
        if ((sa <= 0) !== (sb <= 0)) { var t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      }
      return out;
    }
    function render(p) {
      P = p;
      var C = [W, H], dx = C[0] - p[0], dy = C[1] - p[1], len = Math.hypot(dx, dy);
      if (len < 1) { draw.style.clipPath = ''; flap.style.clipPath = 'polygon(0 0,0 0,0 0)'; return; }
      var n = [dx / len, dy / len], M = [(C[0] + p[0]) / 2, (C[1] + p[1]) / 2];
      var side = function (x) { return (x[0] - M[0]) * n[0] + (x[1] - M[1]) * n[1]; };
      var rect = [[0, 0], [W, 0], [W, H], [0, H]];
      var keep = clip(rect, side);
      var gone = clip(rect, function (x) { return -side(x); });
      var folded = gone.map(function (x) { var d = 2 * side(x); return [x[0] - d * n[0], x[1] - d * n[1]]; });
      draw.style.clipPath = keep.length > 2 ? poly(keep) : 'polygon(0 0,0 0,0 0)';
      flap.style.clipPath = folded.length > 2 ? poly(folded) : 'polygon(0 0,0 0,0 0)';
    }
    function measure() { W = draw.offsetWidth; H = draw.offsetHeight; }
    function local(e) {
      // undo the sticker's tilt so the crease follows the finger exactly
      var r = area.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(peelRoot).transform);
      var ang = Math.atan2(m.b, m.a), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var x = e.clientX - cx, y = e.clientY - cy, c = Math.cos(-ang), s = Math.sin(-ang);
      return [x * c - y * s + W / 2, x * s + y * c + H / 2];
    }
    var OFF = function () { return [-W * .9, -H * .9]; };   // far enough that the whole sticker has folded away
    function animateTo(to, ms, ease, done) {
      cancelAnimationFrame(tween);
      var from = P || [W, H], t0 = performance.now();
      if (reduce.matches) { render(to); if (done) done(); return; }
      (function step(now) {
        var k = Math.min(1, (now - t0) / ms), e = ease(k);
        render([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]);
        if (k < 1) tween = requestAnimationFrame(step); else if (done) done();
      })(t0);
    }
    var easeOut = function (k) { return 1 - Math.pow(1 - k, 3); };
    var easeInOut = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

    function setPeeled(on) {
      peeled = on;
      peelRoot.classList.toggle('is-peeled', on);
      btn.setAttribute('aria-pressed', String(on));
      label.textContent = on ? 'Stick it back' : 'Peel the sticker';
      photo.setAttribute('aria-hidden', String(!on));
      draw.setAttribute('aria-hidden', String(on));
      if (intro) { intro.classList.toggle('is-on', on); intro.inert = !on; }   // the intro card rides along with the peel
    }
    var intro = document.querySelector('[data-intro]');
    var introClose = document.querySelector('[data-intro-close]');
    if (introClose) introClose.addEventListener('click', function () { if (peeled) { stickBack(); btn.focus(); } });
    function peelOff() {
      measure(); peelRoot.classList.add('is-peeling'); setPeeled(true);
      animateTo(OFF(), 650, easeInOut, function () { peelRoot.classList.remove('is-peeling'); });
    }
    function stickBack() {
      measure(); peelRoot.classList.add('is-peeling'); setPeeled(false);
      if (!P) P = OFF();
      animateTo([W, H], 520, easeOut, function () { peelRoot.classList.remove('is-peeling'); render([W, H]); });
    }
    function toggle() { if (peeled) stickBack(); else peelOff(); }

    // drag from the corner
    var dragging = false, moved = false;
    grip.addEventListener('pointerdown', function (e) {
      if (peeled || e.button !== 0) return;
      measure(); dragging = true; moved = false;
      cancelAnimationFrame(tween);
      try { grip.setPointerCapture(e.pointerId); } catch (err) {}
      peelRoot.classList.add('is-peeling');
      e.preventDefault();
    });
    grip.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      moved = true;
      var p = local(e);
      render([Math.min(W, p[0]), Math.min(H, p[1])]);   // the corner can only travel inwards
    });
    function release() {
      if (!dragging) return;
      dragging = false;
      if (!moved) { peelOff(); return; }                  // a tap on the corner peels it
      var progress = P ? Math.hypot(W - P[0], H - P[1]) / Math.hypot(W, H) : 0;
      if (progress > .45) peelOff();
      else animateTo([W, H], 260, easeOut, function () { peelRoot.classList.remove('is-peeling'); });
    }
    grip.addEventListener('pointerup', release);
    grip.addEventListener('pointercancel', release);

    // a plain tap anywhere on the stickers toggles too; the button does the same for keyboards
    area.addEventListener('click', function (e) { if (e.target !== grip) toggle(); });
    btn.addEventListener('click', toggle);
    window.addEventListener('resize', function () { if (!dragging) { measure(); render(peeled ? OFF() : [W, H]); } });
    measure(); render([W, H]);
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
    // Series 1. Like a real blind box, the Secret Chase is the rare pull.
    var CHERUBS = [
      { src: 'img/cherub-original.webp', who: 'Original', weight: 1, alt: 'Original cherub: white cloud, black wings and a gold halo, with a single tear' },
      { src: 'img/cherub-sunrise.webp', who: 'Sunrise', weight: 1, alt: 'Sunrise cherub: peach cloud and white wings, mid yawn' },
      { src: 'img/cherub-rainyday.webp', who: 'Rainy Day', weight: 1, alt: 'Rainy Day cherub: pale blue cloud dotted with raindrops, blue wings, teary eyed' },
      { src: 'img/cherub-midnight.webp', who: 'Midnight', weight: 1, alt: 'Midnight cherub: navy cloud with gold stars, a sleep mask and a crescent moon by the halo' },
      { src: 'img/cherub-strawberrymilk.webp', who: 'Strawberry Milk', weight: 1, alt: 'Strawberry Milk cherub: pink cloud, white wings and a pink bow' },
      { src: 'img/cherub-storm.webp', who: 'Storm', weight: 1, alt: 'Storm cherub: grey thundercloud with a gold lightning bolt, dark wings and a scowl' },
      { src: 'img/cherub-secretchase.webp', who: 'Secret Chase', weight: .4, rare: true, alt: 'Secret Chase cherub: iridescent bubble cloud with gold wings and a gold halo' }
    ];
    // fetch the figures once the box is near, so the reveal never waits on a download
    var warmed = false;
    function warm() { if (warmed) return; warmed = true; CHERUBS.forEach(function (c) { var im = new Image(); im.src = c.src; }); }
    if ('IntersectionObserver' in window) {
      var near = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { warm(); near.disconnect(); } }, { rootMargin: '600px 0px' });
      near.observe(box);
    } else warm();
    var lid = box.querySelector('.bb-lid');
    var tab = box.querySelector('[data-tear]');
    var again = box.querySelector('[data-again]');
    var card = box.querySelector('.bb-card');
    var status = box.querySelector('.bb-status');
    var last = -1, open = false;

    function pickNext() {   // weighted draw, never the same figure twice in a row
      var total = 0, i;
      CHERUBS.forEach(function (c, n) { if (n !== last) total += c.weight; });
      var r = Math.random() * total;
      for (i = 0; i < CHERUBS.length; i++) { if (i === last) continue; r -= CHERUBS[i].weight; if (r <= 0) break; }
      if (i >= CHERUBS.length) i = last === 0 ? 1 : 0;
      last = i; return i;
    }

    // the magic poof: soft cloud puffs bloom out of the opening and sparkles fly off, as the figure appears
    var stage = box.querySelector('.bb-stage');
    var SPARKLE = '<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-9 1.8-1.8 9 0 1.8 1.8 0 9-1.8 1.8-9 0-1.8-1.8Z"/></svg>';
    var TINTS = ['#FFFFFF', '#F4E8FF', '#FFE6F0', '#E6EEFF'], GLINTS = ['#F2B705', '#FFD84D', '#F4A6C6', '#9DB8FF', '#FFFFFF'];
    function poof(rare) {
      if (reduce.matches || !Element.prototype.animate) return;
      var fx = document.createElement('div');
      fx.className = 'bb-poof'; fx.setAttribute('aria-hidden', 'true');
      stage.appendChild(fx);
      var anims = [], n, a, d, el;
      for (n = 0; n < 11; n++) {   // puffs: bloom outward, swell, fade
        el = document.createElement('span'); el.className = 'bb-puff';
        var size = 42 + Math.random() * 36; el.style.width = el.style.height = size + 'px';
        el.style.background = TINTS[n % TINTS.length];
        fx.appendChild(el);
        a = (n / 11) * Math.PI * 2 + Math.random() * .5; d = 36 + Math.random() * 44;
        anims.push(el.animate([
          { transform: 'translate(-50%, -50%) scale(.25)', opacity: 0 },
          { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d * .55).toFixed(1) + 'px), calc(-50% + ' + (Math.sin(a) * d * .45 - 10).toFixed(1) + 'px)) scale(1)', opacity: .95, offset: .3 },
          { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d).toFixed(1) + 'px), calc(-50% + ' + (Math.sin(a) * d * .8 - 26).toFixed(1) + 'px)) scale(1.35)', opacity: 0 }
        ], { duration: 720 + Math.random() * 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' }));
      }
      var count = rare ? 18 : 12;
      for (n = 0; n < count; n++) {   // sparkles: shoot out, spin, wink out
        el = document.createElement('span'); el.className = 'bb-sparkle'; el.innerHTML = SPARKLE;
        el.style.color = rare ? (n % 2 ? '#F2B705' : '#FFE680') : GLINTS[n % GLINTS.length];
        var s = 10 + Math.random() * 12; el.style.width = el.style.height = s + 'px';
        fx.appendChild(el);
        a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.6; d = 80 + Math.random() * 90;
        anims.push(el.animate([
          { transform: 'translate(-50%, -50%) scale(0) rotate(0deg)', opacity: 1 },
          { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d * .7).toFixed(1) + 'px), calc(-50% + ' + (Math.sin(a) * d * .7).toFixed(1) + 'px)) scale(1) rotate(120deg)', opacity: 1, offset: .55 },
          { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d).toFixed(1) + 'px), calc(-50% + ' + (Math.sin(a) * d + 14).toFixed(1) + 'px)) scale(.2) rotate(200deg)', opacity: 0 }
        ], { duration: 820 + Math.random() * 260, delay: 60 + Math.random() * 90, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' }));
      }
      Promise.all(anims.map(function (x) { return x.finished; })).then(function () { fx.remove(); }, function () { fx.remove(); });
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
      box.classList.toggle('is-rare', !!c.rare);
      poof(c.rare);
      status.textContent = c.rare
        ? 'You found the Secret Chase! The rare one in Series 1.'
        : 'You got ' + c.who + ', ' + (i + 1) + ' of ' + CHERUBS.length + ' in Series 1.';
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

/* PALETTE HUB
   - paint carries you there: a brushstroke in the color sweeps across while the page jumps underneath
   - used paint: colors you've spent time in get a swirl, and the palette note counts them
   - the small palette: follows you through the projects, marks where you are */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ids = ['second-nature', 'cats-limited', 'flourish', 'animazed', 'visual'];
  var KEY = 'cg-used-paint';
  var used = [];
  try { used = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { used = []; }
  if (!Array.isArray(used)) used = [];
  used = used.filter(function (id) { return ids.indexOf(id) > -1; });

  /* ---- used paint ---- */
  var NS = 'http://www.w3.org/2000/svg';
  document.querySelectorAll('.swatch .blob').forEach(function (svg) {
    var p = document.createElementNS(NS, 'path');
    p.setAttribute('class', 'blob-used');
    p.setAttribute('d', 'M34 52 C 38 30, 74 26, 84 46 C 92 64, 66 78, 50 66 C 40 58, 50 44, 64 50');
    svg.appendChild(p);
  });
  var tried = document.querySelector('[data-tried]');
  function paintUsed() {
    ids.forEach(function (id) {
      var on = used.indexOf(id) > -1;
      var sw = document.querySelector('.swatch a[href="#' + id + '"]');
      if (sw) sw.parentNode.classList.toggle('is-used', on);
      var dab = document.querySelector('.mini-dab[href="#' + id + '"]');
      if (dab) dab.classList.toggle('is-used', on);
    });
    if (!tried) return;
    tried.textContent = used.length === 0 ? 'Pick a color to start.'
      : used.length === ids.length ? 'All five colors tried.'
      : used.length + ' of 5 colors tried.';
  }
  function use(id) {
    if (ids.indexOf(id) < 0 || used.indexOf(id) > -1) return;
    used.push(id);
    try { localStorage.setItem(KEY, JSON.stringify(used)); } catch (e) { /* private mode: still marks for this visit */ }
    paintUsed();
  }
  paintUsed();

  /* ---- the small palette ---- */
  var mini = document.querySelector('[data-mini]');
  if (mini && 'IntersectionObserver' in window) {
    var dabs = Array.prototype.slice.call(mini.querySelectorAll('.mini-dab'));
    var tip = document.createElement('span');
    tip.className = 'mini-tip'; tip.setAttribute('aria-hidden', 'true');
    mini.appendChild(tip);
    dabs.forEach(function (d) {
      function show() { tip.textContent = d.textContent.trim(); tip.classList.add('is-on'); }
      function hide() { tip.classList.remove('is-on'); }
      d.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(); });
      d.addEventListener('pointerleave', hide);
      d.addEventListener('focus', function () { if (d.matches(':focus-visible')) show(); });
      d.addEventListener('blur', hide);
    });

    mini.hidden = false;
    mini.inert = true;
    var dwell = 0;
    function setCurrent(id) {
      var inProject = ids.indexOf(id) > -1;
      mini.classList.toggle('is-on', inProject);
      mini.inert = !inProject;
      dabs.forEach(function (d) {
        if (d.getAttribute('href') === '#' + id) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
      clearTimeout(dwell);
      if (inProject) dwell = setTimeout(function () { use(id); }, 1500);   // a color counts once you've spent a moment in it
    }
    // whichever section crosses the middle of the screen is "current"
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setCurrent(en.target.id); });
    }, { rootMargin: '-48% 0px -50% 0px' });   // a thin band at mid-screen (a zero-height line never reports)
    document.querySelectorAll('.hero, #work, #' + ids.join(', #') + ', #cv, #contact').forEach(function (s) { io.observe(s); });
  }

  /* ---- paint carries you there ---- */
  var SWEEP = '<svg viewBox="0 0 180 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<path class="sweep-body" d="M20 0 H160 L172 4 166 10 178 16 170 24 180 32 168 40 176 50 166 58 179 66 170 74 177 84 167 92 174 100 H20 L8 94 16 86 2 78 12 68 4 58 14 48 0 38 10 28 3 18 13 8 Z"/>' +
    // bristle marks: uneven, wavering, different weights, like a loaded flat brush dragged once
    '<g class="sweep-streaks">' +
      '<path d="M30 11 Q 90 8, 150 13" style="stroke-width:3"/>' +
      '<path d="M42 41 Q 100 38, 168 44" style="stroke-width:2;opacity:.8"/>' +
      '<path d="M34 72 Q 96 69, 164 75" style="stroke-width:3"/>' +
      '<path d="M60 86 Q 110 84, 140 88" style="stroke-width:1.5"/>' +
    '</g>' +
    '<g class="sweep-shade">' +
      '<path d="M22 27 Q 70 31, 120 26 T 170 29" style="stroke-width:14"/>' +
      '<path d="M18 58 Q 80 62, 150 56" style="stroke-width:8"/>' +
      '<path d="M24 93 Q 84 90, 160 94" style="stroke-width:10"/>' +
    '</g></svg>';
  var busy = false;

  function jump(hash) {
    var target = document.querySelector(hash);
    if (!target) return;
    var html = document.documentElement, prev = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    target.scrollIntoView({ block: 'start' });
    html.style.scrollBehavior = prev;
    if (location.hash !== hash) history.pushState(null, '', hash);
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }

  /* ---- the 3D palette: tilts toward the pointer, turns to the chosen color, settles once ---- */
  var palette = document.querySelector('.palette');
  var tilt = palette && palette.querySelector('.palette-tilt');
  var spin = palette && palette.querySelector('.palette-spin');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  function boardShown() { return spin && getComputedStyle(spin).position === 'absolute'; }   // the full board (not the phone grid)

  if (tilt) {
    palette.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || reduce.matches || !finePointer.matches || !boardShown()) return;
      var r = palette.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
      // the side under the pointer dips away, as if the board were pressed there
      tilt.style.setProperty('--ry', (nx * 10).toFixed(2) + 'deg');
      tilt.style.setProperty('--rx', (-ny * 8).toFixed(2) + 'deg');
    });
    palette.addEventListener('pointerleave', function () {
      tilt.style.removeProperty('--rx');
      tilt.style.removeProperty('--ry');
    });
  }

  // turn the board on its thumb hole so the chosen color swings toward the middle of the palette
  function spinTo(a) {
    if (!spin || !a.closest('.swatch') || !boardShown()) return null;
    var r = palette.getBoundingClientRect(), b = a.querySelector('.blob').getBoundingClientRect();
    var hx = r.left + r.width * .23, hy = r.top + r.height * .377;
    var from = Math.atan2(b.top + b.height / 2 - hy, b.left + b.width / 2 - hx);
    var to = Math.atan2(r.top + r.height / 2 - hy, r.left + r.width / 2 - hx);
    var deg = (to - from) * 180 / Math.PI;
    deg = Math.max(-28, Math.min(28, deg));
    if (Math.abs(deg) < 6) deg = deg < 0 ? -6 : 6;   // always a visible turn
    return spin.animate([{ transform: 'none' }, { transform: 'rotate(' + deg.toFixed(1) + 'deg) scale(1.03)' }],
      { duration: 540, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'forwards' });
  }

  // set down on the table: the board drops in and rocks to rest, once, the first time it scrolls into view
  if (palette && 'IntersectionObserver' in window) {
    var settled = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      settled.disconnect();
      if (reduce.matches || !Element.prototype.animate) return;
      palette.animate([
        { transform: 'translateY(-26px) rotate(-3deg)', easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
        { transform: 'translateY(3px) rotate(1deg)', offset: .55, easing: 'ease-in-out' },
        { transform: 'translateY(0) rotate(-.4deg)', offset: .8, easing: 'ease-in-out' },
        { transform: 'none' }
      ], { duration: 820 });
    }, { threshold: .3 });
    settled.observe(palette);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-sweep]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var hash = a.getAttribute('href');
    if (!hash || hash.charAt(0) !== '#' || !document.querySelector(hash)) return;
    e.preventDefault();
    if (reduce.matches || busy || !Element.prototype.animate) { jump(hash); return; }

    var cs = getComputedStyle(a);
    var color = a.getAttribute('data-sweep') || cs.getPropertyValue('--next').trim() || cs.getPropertyValue('--paint').trim() || '#D6B482';
    var el = document.createElement('div');
    el.className = 'paint-sweep';
    el.style.setProperty('--paint', color);
    el.innerHTML = SWEEP;
    document.body.appendChild(el);
    busy = true;
    var ease = 'cubic-bezier(0.77, 0, 0.175, 1)';
    var spun = spinTo(a);
    function done() { el.remove(); busy = false; if (spun) spun.cancel(); }
    el.animate([{ transform: 'translateX(-180vw)' }, { transform: 'translateX(-40vw)' }], { duration: 380, delay: spun ? 170 : 0, easing: ease, fill: 'both' })
      .finished.then(function () {
        jump(hash);
        return el.animate([{ transform: 'translateX(-40vw)' }, { transform: 'translateX(100vw)' }], { duration: 440, delay: 60, easing: ease, fill: 'forwards' }).finished;
      })
      .then(done, done);
  });
})();

/* LOGO MENU: the section links start out showing; tap the glowing CG logo to tuck them away or slide them back out.
   Tucked away, a pencil note says "menu" so it can always be found again. */
(function () {
  var head = document.querySelector('.masthead');
  var btn = document.querySelector('[data-menu-toggle]');
  var nav = document.getElementById('site-nav');
  if (!head || !btn || !nav) return;
  head.classList.add('has-menu', 'is-open');   // open on arrival, with no slide
  btn.setAttribute('aria-expanded', 'true');
  function set(open) {
    head.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    nav.inert = !open;
  }
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { set(false); btn.focus(); }
  });
})();

/* DEEP LINKS: images above a section load after the browser jumps to #hash and push the target down.
   Once the page has loaded, line the target up again. */
window.addEventListener('load', function () {
  var id = decodeURIComponent(location.hash.slice(1));
  var el = id && document.getElementById(id);
  if (el) el.scrollIntoView({ block: 'start', behavior: 'auto' });
});
