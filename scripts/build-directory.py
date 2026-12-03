"""Build the static, filterable tool index from the pages shipped in dist."""
import html
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

dist = Path(__file__).resolve().parents[1] / 'dist'
namespace = 'http://www.sitemaps.org/schemas/sitemap/0.9'
ET.register_namespace('', namespace)
tag = lambda name: f'{{{namespace}}}{name}'
sitemap = ET.parse(dist / 'sitemap.xml')
root = sitemap.getroot()
origin = root.find(f'{tag("url")}/{tag("loc")}').text.rstrip('/')
groups = {}
listed = {element.text for element in root.iter(tag('loc'))}

def add_route(route):
    url = origin + route
    if url not in listed:
        ET.SubElement(ET.SubElement(root, tag('url')), tag('loc')).text = url
        listed.add(url)

for page in sorted((dist / 'tools').glob('*/index.html')):
    document = page.read_text()
    title = html.unescape(re.search(r'<h1[^>]*>([^<]+)</h1>', document)[1])
    category = re.search(r'<section data-cat="([^"]+)"', document)[1]
    route = f'/tools/{page.parent.name}/'
    add_route(route)
    groups.setdefault(category, []).append((title, route))

for route in ('/about/', '/contact/', '/privacy/', '/windows/', '/all-tools/'):
    add_route(route)
ET.indent(sitemap)
sitemap.write(dist / 'sitemap.xml', encoding='utf-8', xml_declaration=True)

entries = []
options = []
for category, tools in sorted(groups.items()):
    label = 'PDF' if category == 'pdf' else category.title()
    options.append(f'<option value="{category}">{label}</option>')
    links = ''.join(
        f'<li><a href="{route}">{html.escape(title)}</a></li>'
        for title, route in sorted(tools, key=lambda item: item[0].casefold())
    )
    entries.append(f'<section data-category="{category}"><h2>{label}</h2><ul>{links}</ul></section>')

total = sum(map(len, groups.values()))
items = sorted((title, route) for tools in groups.values() for title, route in tools)
schema = json.dumps({
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    'name': 'All tools | ihatetool', 'url': origin + '/all-tools/',
    'description': f'Browse {total} browser tools for images, PDFs, text, files and data.',
    'isPartOf': {'@id': origin + '/#website'},
    'mainEntity': {
        '@type': 'ItemList', 'numberOfItems': total,
        'itemListElement': [
            {'@type': 'ListItem', 'position': index, 'name': title, 'url': origin + route}
            for index, (title, route) in enumerate(items, 1)
        ],
    },
}, ensure_ascii=False).replace('<', r'\u003c')
directory = dist / 'all-tools'
directory.mkdir(exist_ok=True)
(directory / 'index.html').write_text(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">
<link rel="canonical" href="{origin}/all-tools/">
<link rel="icon" href="/icon.svg">
<link rel="stylesheet" href="/info.css">
<link rel="stylesheet" href="/all-tools/directory.css">
<script src="/info-theme.js" defer></script>
<script src="/all-tools/directory.js" defer></script>
<meta name="description" content="Browse {total} ihatetool tools for images, PDFs, files, data and more. Filter by category or search by tool name.">
<meta property="og:title" content="All tools | ihatetool">
<meta property="og:url" content="{origin}/all-tools/">
<meta property="og:image" content="{origin}/og.png">
<script type="application/ld+json">{schema}</script>
<title>All tools | ihatetool</title>
<link rel="stylesheet" href="/language.css"><script src="/language-codes.js" defer></script><script src="/language.js" defer></script></head>
<body class="info-page directory-page">
<a class="info-skip" href="#main">Skip to content</a>
<aside class="info-rail"><a class="wordmark" href="/"><img src="/logo.png" alt="">ihatetool</a><nav aria-label="Site"><a href="/">Home</a><a href="/all-tools/" aria-current="page">All tools</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/contact/">Contact</a><a href="/windows/">Windows</a></nav></aside>
<div class="info-shell">
<header class="info-header">
  <a class="wordmark" href="/"><img src="/logo.png" alt="">ihatetool</a>
  <div class="info-breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span>All tools</span></div>
  <details class="info-mobile-nav"><summary>Browse</summary><nav aria-label="Site"><a href="/">Home</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/contact/">Contact</a><a href="/windows/">Windows</a></nav></details>
</header>
<main id="main">
<h1>All tools</h1>
<div class="filters" hidden>
<label>Search by name<input type="search" id="query" placeholder="e.g. Merge PDF"></label>
<label>Category<select id="category"><option value="">All categories</option>{''.join(options)}</select></label>
</div>
<p id="results" role="status">{total} tools</p>
<div id="catalog">{''.join(entries)}</div>
<p><a href="/sitemap.xml">XML sitemap</a></p>
</main>
</div>
</body>
</html>
''')
print(f'Indexed {total} tools in {len(groups)} categories.')
