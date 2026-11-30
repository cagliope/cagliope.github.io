/* Cloud 9 Cherubs slideshow: native scroll-snap, plus arrows, keys and thumbnails */
(function () {
  var root = document.querySelector('[data-series]');
  if (!root) return;
  var track = root.querySelector('.series-track');
  var slides = [].slice.call(track.children);
  var thumbs = [].slice.call(root.querySelectorAll('[data-go]'));
  var arrows = [].slice.call(root.querySelectorAll('[data-step-by]'));
  var count = root.querySelector('.series-count');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var current = 0;

  function mark(i) {
    current = i;
    count.textContent = (i + 1) + ' of ' + slides.length;
    thumbs.forEach(function (t, n) { t.setAttribute('aria-current', String(n === i)); });
    slides.forEach(function (s, n) { s.inert = n !== i; });
    arrows[0].disabled = i === 0;
    arrows[1].disabled = i === slides.length - 1;
  }
  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: reduce.matches ? 'auto' : 'smooth' });
    mark(i);
  }
  arrows.forEach(function (b) { b.addEventListener('click', function () { go(current + Number(b.getAttribute('data-step-by'))); }); });
  thumbs.forEach(function (t) { t.addEventListener('click', function () { go(Number(t.getAttribute('data-go'))); }); });
  track.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    go(current + (e.key === 'ArrowRight' ? 1 : -1));
  });
  var settle = 0;
  track.addEventListener('scroll', function () {   // swipes: update once the scroll rests
    clearTimeout(settle);
    settle = setTimeout(function () { var i = Math.round(track.scrollLeft / track.clientWidth); if (i !== current) mark(i); }, 120);
  }, { passive: true });
  window.addEventListener('resize', function () { track.scrollLeft = current * track.clientWidth; });
  mark(0);
})();
