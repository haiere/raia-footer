/* ==========================================================================
   Raia Footer v4.0.3 · script.js
   Path routing (/privacy/, /terms/, /sitemap/, /cookies/, /tools/,
   /ai-bots/, /games/), data-driven lists, theme, mobile menu, copy buttons,
   progress bar, back to top, and a light scroll reveal (IntersectionObserver).
   License: CC0 1.0 Universal
   ========================================================================== */

(function () {
    'use strict';

    var ROUTES = ['privacy', 'terms', 'sitemap', 'cookies', 'tools', 'ai-bots', 'games'];
    var DEFAULT_ROUTE = 'privacy';
    var LEGACY_HASH = { 'ai-bot': 'ai-bots' };
    var THEME_KEY = 'haiere_theme';
    var REVEAL_SELECTOR = '.item-card, .sitemap-card, .project-card, .friendly-list li, .callout, .about-card, .changelog, .table-wrap';
    var SVG_NS = 'http://www.w3.org/2000/svg';

    var LABELS = {
        en: { tools: 'Open tool', 'ai-bots': 'Start chat', games: 'Play' },
        id: { tools: 'Buka alat', 'ai-bots': 'Mulai chat', games: 'Main' }
    };

    var MSG = {
        en: {
            copied: 'Copied to clipboard.',
            copyFail: 'Could not copy. Please select the text and copy it yourself.',
            themeLight: 'Light theme on.',
            themeDark: 'Dark theme on.',
            menuOpen: 'Open menu',
            menuClose: 'Close menu'
        },
        id: {
            copied: 'Berhasil disalin.',
            copyFail: 'Gagal menyalin. Pilih teksnya lalu salin secara manual.',
            themeLight: 'Tema terang aktif.',
            themeDark: 'Tema gelap aktif.',
            menuOpen: 'Buka menu',
            menuClose: 'Tutup menu'
        }
    };

    var reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    var els = {};
    var toastTimer = null;
    var copyTimers = [];
    var ticking = false;

    /* ---------- helpers ---------- */

    function $(sel, root) { return (root || document).querySelector(sel); }

    function $$(sel, root) {
        return Array.prototype.slice.call((root || document).querySelectorAll(sel));
    }

    function reduced() {
        return !!(reducedQuery && reducedQuery.matches);
    }

    function lang() {
        return (window.HaiereI18n && window.HaiereI18n.getLang()) === 'id' ? 'id' : 'en';
    }

    function msg(key) {
        var set = MSG[lang()] || MSG.en;
        return set[key] || MSG.en[key] || key;
    }

    function safeGet(key) {
        try { return window.localStorage.getItem(key); } catch (e) { return null; }
    }

    function safeSet(key, value) {
        try { window.localStorage.setItem(key, value); } catch (e) { /* storage unavailable */ }
    }

    function el(tag, cls, text) {
        var node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    function svgIcon(symbolId) {
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'icon');
        svg.setAttribute('aria-hidden', 'true');
        var use = document.createElementNS(SVG_NS, 'use');
        use.setAttribute('href', '#' + symbolId);
        svg.appendChild(use);
        return svg;
    }

    function extLink(url, text, cls) {
        var a = el('a', cls, text);
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        return a;
    }

    function pick(obj) {
        return (obj && (obj[lang()] || obj.en)) || '';
    }

    /* ---------- routing ---------- */

    function getRoute() {
        if (ROUTES.indexOf(window.RAIA_ROUTE) !== -1) return window.RAIA_ROUTE;
        var seg = window.location.pathname.replace(/\/+$/, '').split('/').pop();
        return ROUTES.indexOf(seg) !== -1 ? seg : DEFAULT_ROUTE;
    }

    /* Old links such as /#tools are sent to the matching clean path */
    function redirectLegacyHash() {
        var raw = (window.location.hash || '').replace(/^#\/?/, '');
        var route = LEGACY_HASH[raw] || raw;
        if (ROUTES.indexOf(route) === -1 || route === getRoute()) return false;
        var tab = document.querySelector('a[data-route="' + route + '"]');
        if (!tab) return false;
        window.location.replace(tab.href);
        return true;
    }

    function updateNavState(route) {
        $$('[data-route]').forEach(function (node) {
            var on = node.getAttribute('data-route') === route;
            node.classList.toggle('is-active', on);
            if (on) {
                node.setAttribute('aria-current', 'page');
            } else {
                node.removeAttribute('aria-current');
            }
        });
    }

    /* ---------- data lists ---------- */

    function buildCard(item, key, current) {
        var card = el('div', 'item-card');

        var iconWrap = el('div', 'item-icon');
        iconWrap.appendChild(svgIcon('i-icon-' + item.icon));
        card.appendChild(iconWrap);

        var title = el('h3', 'item-name');
        title.appendChild(extLink(item.url, item.name, 'item-link'));
        card.appendChild(title);

        card.appendChild(el('p', 'item-desc', pick(item.description)));

        var cta = el('span', 'item-cta');
        cta.appendChild(el('span', null, (LABELS[current] && LABELS[current][key]) || LABELS.en[key] || ''));
        cta.appendChild(document.createTextNode(' '));
        cta.appendChild(svgIcon('i-external'));
        card.appendChild(cta);

        if (item.repo) {
            card.appendChild(extLink(item.repo, 'GitHub', 'item-sub'));
        }
        return card;
    }

    function buildFooterLink(item) {
        var link = extLink(item.url, item.name, 'footer-link');
        link.title = pick(item.description);
        return link;
    }

    function renderLists() {
        var data = window.RAIA_DATA || {};
        var current = lang();
        $$('[data-list]').forEach(function (box) {
            var key = box.getAttribute('data-list');
            var items = data[key];
            if (!items || !items.length) return;
            box.textContent = '';
            items.forEach(function (item) {
                box.appendChild(key === 'footer-links'
                    ? buildFooterLink(item)
                    : buildCard(item, key, current));
            });
        });
    }

    /* ---------- scroll reveal (opacity and transform only) ---------- */

    function finishReveal(node) {
        node.classList.remove('reveal', 'is-in');
        node.style.transitionDelay = '';
    }

    function revealNode(node) {
        node.classList.add('is-in');
        var done = function () {
            node.removeEventListener('transitionend', done);
            finishReveal(node);
        };
        node.addEventListener('transitionend', done);
        window.setTimeout(done, 1000);
    }

    function initReveal() {
        if (reduced() || !('IntersectionObserver' in window)) return;

        var panel = $('.panel:not([hidden])');
        if (!panel) return;

        var items = $$(REVEAL_SELECTOR, panel);
        if (!items.length) return;

        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                observer.unobserve(entry.target);
                revealNode(entry.target);
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

        items.forEach(function (node, index) {
            node.classList.add('reveal');
            node.style.transitionDelay = (Math.min(index % 6, 4) * 60) + 'ms';
            observer.observe(node);
        });
    }

    /* ---------- toast ---------- */

    function toast(text) {
        if (!els.toast) return;
        els.toast.textContent = text;
        els.toast.classList.add('is-visible');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            els.toast.classList.remove('is-visible');
        }, 2400);
    }

    /* ---------- theme ---------- */

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
    }

    function currentTheme() {
        return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    }

    function initTheme() {
        applyTheme(safeGet(THEME_KEY) === 'light' ? 'light' : 'dark');
    }

    function toggleTheme() {
        var next = currentTheme() === 'light' ? 'dark' : 'light';
        applyTheme(next);
        safeSet(THEME_KEY, next);
        toast(next === 'light' ? msg('themeLight') : msg('themeDark'));
    }

    /* ---------- mobile menu ---------- */

    function isMenuOpen() {
        return els.burger && els.burger.getAttribute('aria-expanded') === 'true';
    }

    function setMenu(open, returnFocus) {
        if (!els.burger || !els.menu) return;
        els.menu.hidden = !open;
        els.burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        els.burger.setAttribute('aria-label', open ? msg('menuClose') : msg('menuOpen'));
        if (!open && returnFocus) {
            els.burger.focus({ preventScroll: true });
        }
    }

    function initMenu() {
        if (!els.burger || !els.menu) return;

        els.burger.addEventListener('click', function () {
            setMenu(!isMenuOpen(), false);
        });

        els.menu.addEventListener('click', function (event) {
            if (event.target.closest('a')) setMenu(false, false);
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && isMenuOpen()) setMenu(false, true);
        });

        var desktop = window.matchMedia('(min-width: 900px)');
        var closeOnDesktop = function (mq) {
            if (mq.matches && isMenuOpen()) setMenu(false, false);
        };
        if (desktop.addEventListener) {
            desktop.addEventListener('change', closeOnDesktop);
        } else if (desktop.addListener) {
            desktop.addListener(closeOnDesktop);
        }

        document.addEventListener('i18n:change', function () {
            if (els.burger) {
                els.burger.setAttribute('aria-label', isMenuOpen() ? msg('menuClose') : msg('menuOpen'));
            }
        });
    }

    /* ---------- copy buttons ---------- */

    function copyToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
            var area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.opacity = '0';
            area.style.top = '0';
            document.body.appendChild(area);
            area.select();
            var ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            document.body.removeChild(area);
            if (ok) { resolve(); } else { reject(new Error('copy failed')); }
        });
    }

    function initCopy() {
        $$('.copy-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var box = btn.closest('.copy-container');
                var textEl = box ? box.querySelector('.copy-text') : null;
                if (!textEl) return;

                var text = (textEl.textContent || '').replace(/\s+/g, ' ').trim();
                copyToClipboard(text).then(function () {
                    btn.classList.add('is-copied');
                    copyTimers.push(window.setTimeout(function () {
                        btn.classList.remove('is-copied');
                    }, 1600));
                    toast(msg('copied'));
                }).catch(function () {
                    toast(msg('copyFail'));
                });
            });
        });
    }

    /* ---------- keyboard between tabs ---------- */

    function handleKeyTabs(event) {
        var tabs = $$('.tab');
        var index = tabs.indexOf(document.activeElement);
        if (index === -1) return;

        var next = -1;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;

        if (next !== -1) {
            event.preventDefault();
            tabs[next].focus();
            tabs[next].click();
        }
    }

    /* ---------- header, progress, back to top, print ---------- */

    function updateOnScroll() {
        var y = window.pageYOffset || document.documentElement.scrollTop;

        if (els.backToTop) {
            els.backToTop.hidden = y < 400;
        }

        if (els.progress) {
            var max = document.documentElement.scrollHeight - window.innerHeight;
            var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
            els.progress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
            els.progress.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        }

        ticking = false;
    }

    function requestScrollUpdate() {
        if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(updateOnScroll);
        }
    }

    function initScroll() {
        window.addEventListener('scroll', requestScrollUpdate, { passive: true });
        window.addEventListener('resize', requestScrollUpdate);
        updateOnScroll();
    }

    function initBackToTop() {
        if (!els.backToTop) return;
        els.backToTop.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
            if (els.main) els.main.focus({ preventScroll: true });
        });
    }

    function initPrint() {
        if (!els.printBtn) return;
        els.printBtn.addEventListener('click', function () { window.print(); });
    }

    function setYear() {
        var year = document.getElementById('currentYear');
        if (year) year.textContent = String(new Date().getFullYear());
    }

    /* ---------- init ---------- */

    function cacheElements() {
        els.header = $('#mainHeader');
        els.main = $('#mainContent');
        els.burger = $('#hamburgerBtn');
        els.menu = $('#mobileMenu');
        els.themeBtn = $('#themeToggle');
        els.printBtn = $('#printBtn');
        els.backToTop = $('#backToTop');
        els.progress = $('#progressBar');
        els.toast = $('#toast');
        els.tabs = $('#tabs');
    }

    function init() {
        if (redirectLegacyHash()) return;

        cacheElements();
        initTheme();

        if (els.themeBtn) els.themeBtn.addEventListener('click', toggleTheme);
        if (els.tabs) els.tabs.addEventListener('keydown', handleKeyTabs);

        updateNavState(getRoute());
        renderLists();
        document.addEventListener('i18n:change', renderLists);

        initMenu();
        initCopy();
        initPrint();
        setYear();
        initBackToTop();
        initScroll();
        initReveal();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
