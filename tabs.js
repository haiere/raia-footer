/* Raia Footer v4.1.1 · tabs.js · License: CC0 1.0 Universal
   Makes the tab bar loop when it is swiped or scrolled by hand. No automatic movement.
   Tabs are cloned once (hidden from screen readers) so the bar wraps at the copy edge. */
(function () {
    'use strict';
    var ul = document.getElementById('tabs');
    if (!ul) return;

    var originals = Array.prototype.slice.call(ul.children);
    if (!originals.length) return;
    originals.forEach(function (li) {
        var c = li.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        Array.prototype.forEach.call(c.querySelectorAll('a'), function (a) { a.setAttribute('tabindex', '-1'); });
        ul.appendChild(c);
    });
    ul.classList.add('is-looping');

    var clones = Array.prototype.slice.call(ul.children).slice(originals.length);
    var half = 0;

    function measure() { half = clones[0].offsetLeft - originals[0].offsetLeft; }
    function wrap() {
        if (!half) return;
        if (ul.scrollLeft >= half) { ul.scrollLeft -= half; }
        else if (ul.scrollLeft <= 0) { ul.scrollLeft += half; }
    }

    ul.addEventListener('scroll', wrap, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    measure();
})();
