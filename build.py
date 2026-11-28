#!/usr/bin/env python3
"""Raia Footer v4.0.3 · build.py · License: CC0 1.0 Universal

Builds the static pages from index.template.html:
  index.html                 (root, shows the Privacy panel)
  privacy/ terms/ sitemap/ cookies/ tools/ ai-bots/ games/   (one index.html each)

Run from the project folder:  python3 build.py
"""
import json
import pathlib
import re
from html import escape

ROOT = pathlib.Path(__file__).resolve().parent
SITE = 'https://hajir.is-a.dev/raia-footer/'
TEMPLATE = (ROOT / 'index.template.html').read_text(encoding='utf-8')

# route: (section id, English label, meta description)
ROUTES = {
    'privacy': ('privacy', 'Privacy', 'How Raia Footer handles your information.'),
    'terms': ('terms', 'Terms of Use', 'The rules for using Haiere pages, tools, and content.'),
    'sitemap': ('sitemap', 'Sitemap', 'A directory of Haiere pages and how they connect.'),
    'cookies': ('cookies', 'Cookies', 'The cookies and storage this site uses, and why.'),
    'tools': ('tools', 'Tools', 'Digital tools from the Haiere ecosystem that run in your browser.'),
    'ai-bots': ('ai-bot', 'AI and Bots', 'AI assistants from the Haiere ecosystem.'),
    'games': ('games', 'Games', 'Light games you can play right in the browser.'),
}

DATA_FILES = ['tools.js', 'ai-bots.js', 'games.js', 'footer-links.js']
DATA_PATTERN = re.compile(r"window\.RAIA_DATA(?:\['([^']+)'\]|\.(\w+))\s*=\s*(\[.*?\]);", re.S)
CTA = {'tools': 'Open tool', 'ai-bots': 'Start chat', 'games': 'Play'}


def load_data():
    """Reads the data/*.js modules so the no-JS fallback matches what script.js renders."""
    data = {}
    for name in DATA_FILES:
        text = (ROOT / 'data' / name).read_text(encoding='utf-8')
        for m in DATA_PATTERN.finditer(text):
            js = m.group(3)
            js = re.sub(r'([{,]\s*)([A-Za-z_]+)\s*:', r'\1"\2":', js)
            js = js.replace("'", '"')
            js = re.sub(r',(\s*[\]}])', r'\1', js)
            data[m.group(1) or m.group(2)] = json.loads(js)
    return data


DATA = load_data()


def card_html(item, key):
    e = lambda v: escape(v, quote=True)
    parts = [
        '<div class="item-card">',
        '<div class="item-icon"><svg class="icon" aria-hidden="true"><use href="#i-icon-%s"></use></svg></div>' % e(item['icon']),
        '<h3 class="item-name"><a class="item-link" href="%s" target="_blank" rel="noopener noreferrer">%s</a></h3>'
        % (e(item['url']), e(item['name'])),
        '<p class="item-desc">%s</p>' % e(item['description']['en']),
        '<span class="item-cta"><span>%s</span> <svg class="icon" aria-hidden="true"><use href="#i-external"></use></svg></span>'
        % e(CTA[key]),
    ]
    if item.get('repo'):
        parts.append('<a class="item-sub" href="%s" target="_blank" rel="noopener noreferrer">GitHub</a>' % e(item['repo']))
    parts.append('</div>')
    return ''.join(parts)


def footer_link_html(item):
    return '<a class="footer-link" href="%s" target="_blank" rel="noopener noreferrer" title="%s">%s</a>' % (
        escape(item['url'], quote=True), escape(item['description']['en'], quote=True), escape(item['name']))


def fill_lists(html):
    def fill(m):
        key = m.group(3)
        items = DATA.get(key, [])
        if key == 'footer-links':
            inner = ''.join(footer_link_html(i) for i in items)
        else:
            inner = ''.join(card_html(i, key) for i in items)
        return m.group(1) + inner + '</' + m.group(2) + '>'
    return re.sub(r'(<(div|nav) [^>]*data-list="([\w-]+)"[^>]*>)</(?:div|nav)>', fill, html)


def set_meta(html, attr, key, value):
    pattern = re.compile(r'(<meta %s="%s" content=")[^"]*(")' % (attr, re.escape(key)))
    return pattern.sub(lambda m: m.group(1) + escape(value, quote=True) + m.group(2), html, count=1)


def set_panels(html, active_section):
    def fix(m):
        tag = re.sub(r'\s+hidden(?=[\s>])', '', m.group(0))
        if m.group(1) != active_section:
            tag = tag[:-1] + ' hidden>'
        return tag
    return re.sub(r'<section id="([\w-]+)" class="panel"[^>]*>', fix, html)


def page_html(route, depth):
    section, label, description = ROUTES[route]
    prefix = '../' * depth
    html = TEMPLATE.replace('__R__', prefix)
    html = fill_lists(html)
    html = set_panels(html, section)
    html = html.replace('</head>', '    <script>window.RAIA_ROUTE = "%s";</script>\n</head>' % route, 1)

    if depth == 0:
        return html

    url = SITE + route + '/'
    title = '%s | Raia Footer v4.0.3' % label
    html = re.sub(r'<title>.*?</title>', lambda m: '<title>%s</title>' % escape(title), html, count=1, flags=re.S)
    html = set_meta(html, 'name', 'description', description)
    html = set_meta(html, 'name', 'twitter:description', description)
    html = set_meta(html, 'property', 'og:description', description)
    html = set_meta(html, 'property', 'og:url', url)
    html = set_meta(html, 'property', 'og:title', title)
    html = set_meta(html, 'name', 'twitter:title', title)
    html = re.sub(r'(<link rel="canonical" href=")[^"]*(")', lambda m: m.group(1) + url + m.group(2), html, count=1)
    html = html.replace('"url": "%s"' % SITE, '"url": "%s"' % url)
    html = html.replace('"name": "Legal Info, Tools & Page List | Raia Footer v4.0.3"',
                        '"name": "%s"' % escape(title, quote=True), 1)

    crumb = ('<nav class="breadcrumb" aria-label="Breadcrumb"><ol>'
             '<li><a href="%s">Raia Footer</a></li>'
             '<li aria-current="page">%s</li></ol></nav>') % (prefix, escape(label))
    html = html.replace('<main id="mainContent" tabindex="-1">',
                        '<main id="mainContent" tabindex="-1">\n' + crumb, 1)
    return html


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding='utf-8')


if __name__ == '__main__':
    write(ROOT / 'index.html', page_html('privacy', 0))
    for name in ROUTES:
        write(ROOT / name / 'index.html', page_html(name, 1))
    print('Built %d pages.' % (len(ROUTES) + 1))
