/* SVU x AHA programme pages - tiny progressive-enhancement script (no dependencies) */
(function () {
  'use strict';

  // Mobile menu
  var btn = document.querySelector('.ah-menu-btn');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('ah-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Programme listing: level filter + search
  var grid = document.getElementById('pgrid');
  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.ah-pcard'));
    var buttons = Array.prototype.slice.call(document.querySelectorAll('.ah-seg button'));
    var input = document.getElementById('psearch');
    var count = document.getElementById('pcount');
    var empty = document.getElementById('pempty');
    var level = 'all';

    function apply() {
      var q = (input.value || '').trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (c) {
        var ok = (level === 'all' || c.getAttribute('data-level') === level) &&
                 (!q || c.getAttribute('data-name').indexOf(q) !== -1);
        c.style.display = ok ? '' : 'none';
        if (ok) { shown++; }
      });
      count.textContent = 'Showing ' + shown + ' of ' + cards.length + ' programmes';
      empty.style.display = shown ? 'none' : 'block';
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        level = b.getAttribute('data-level');
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        apply();
      });
    });
    input.addEventListener('input', apply);
    apply();

    // Header links: index.html#programmes | #bachelors | #masters | #compare
    function setLevel(lv) {
      level = lv;
      buttons.forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-level') === lv ? 'true' : 'false'); });
      apply();
    }
    function fromHash() {
      var h = window.location.hash;
      var map = { '#bachelors': 'Bachelor', '#masters': 'Master', '#programmes': 'all' };
      if (map[h]) {
        setLevel(map[h]);
        var target = document.getElementById('programmes');
        if (target) { target.scrollIntoView(); }
      }
    }
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  // Go-to-top button: appears after scrolling down, returns to the top of the page in one click
  var toTop = document.getElementById('toTop');
  if (toTop) {
    var shown = false;
    var update = function () {
      var show = (window.pageYOffset || document.documentElement.scrollTop || 0) > 400;
      if (show !== shown) { shown = show; toTop.classList.toggle('ah-show', show); }
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    toTop.addEventListener('click', function () {
      var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
      var logo = document.querySelector('.ah-logo');          // keep keyboard focus at the top, not on the hidden button
      if (logo) { logo.focus({ preventScroll: true }); }
    });
  }

  // Programme page: highlight current section in the sticky sub-nav
  var links = Array.prototype.slice.call(document.querySelectorAll('.ah-subnav a'));
  if (links.length && 'IntersectionObserver' in window) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && map[e.target.id]) {
          links.forEach(function (a) { a.classList.remove('ah-on'); });
          map[e.target.id].classList.add('ah-on');
        }
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { io.observe(el); }
    });
  }
})();
