"""Build the static, filterable tool index from the pages shipped in dist."""
import html
from info_layout import assets, footer, header, sidebar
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
    meta = re.search(r'<meta name="description" content="([^"]*)"', document)
    caption = html.unescape(meta[1]).split(' Free, no sign-up', 1)[0].strip() if meta else ''
    groups.setdefault(category, []).append((title, route, caption))

for route in ('/about/', '/contact/', '/privacy/', '/windows/', '/all-tools/'):
    add_route(route)
ET.indent(sitemap)
sitemap.write(dist / 'sitemap.xml', encoding='utf-8', xml_declaration=True)

entries = []
options = []
for category, tools in sorted(groups.items(), key=lambda item: (item[0] != "images", item[0])):
    label = {'pdf': 'PDF', 'images': 'Photos'}.get(category, category.title())
    options.append(f'<option value="{category}">{label}</option>')
    links = ''.join(
        f'<li><a href="{route}" data-caption="{html.escape(caption)}">{html.escape(title)}</a></li>'
        for title, route, caption in sorted(tools, key=lambda item: item[0].casefold())
    )
    entries.append(f'<section data-category="{category}"><h2>{label}</h2><ul>{links}</ul></section>')

total = sum(map(len, groups.values()))
items = sorted((title, route) for tools in groups.values() for title, route, _ in tools)
schema = json.dumps({
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    'name': 'All tools | ihatetool', 'url': origin + '/all-tools/',
    'description': f'Browse {total} browser tools for images, PDFs, text, files and data.',
    'isPartOf': {'@id': origin + '/#website'},
    'publisher': {'@id': origin + '/#organization'},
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
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.clarity.ms; img-src 'self' data: https://*.google-analytics.com https://*.clarity.ms; object-src 'none'; base-uri 'none'; form-action 'none'">
<link rel="canonical" href="{origin}/all-tools/">
<link rel="icon" href="/icon.svg">
{assets()}
<link rel="stylesheet" href="/all-tools/directory.css">
<script src="/all-tools/directory.js" defer></script>
<meta name="description" content="Browse {total} ihatetool tools for images, PDFs, files, data and more. Filter by category or search by tool name.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ihatetool">
<meta property="og:title" content="All tools | ihatetool">
<meta property="og:description" content="Browse {total} ihatetool tools for images, PDFs, files, data and more. Filter by category or search by tool name.">
<meta property="og:url" content="{origin}/all-tools/">
<meta property="og:image" content="{origin}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="ihatetool, a toolbox for everyday files and data">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="All tools | ihatetool">
<meta name="twitter:description" content="Browse {total} ihatetool tools for images, PDFs, files, data and more. Filter by category or search by tool name.">
<meta name="twitter:image" content="{origin}/og.png">
<script type="application/ld+json">{schema}</script>
<title>All tools | ihatetool</title>
<link rel="stylesheet" href="/language.css"><script src="/language-codes.js" defer></script><script src="/language.js" defer></script></head>
<body class="info-page directory-page">
<a class="info-skip" href="#main">Skip to content</a>
{sidebar('/all-tools/')}
<div class="info-shell">
{header()}
<main id="main">
<h1>All tools</h1>
<div class="filters" hidden>
<label>Search by name<input type="search" id="query" placeholder="e.g. Merge PDF"></label>
<label>Category<select id="category"><option value="">All categories</option>{''.join(options)}</select></label>
</div>
<p id="results" role="status">{total} tools</p>
<div id="catalog">{''.join(entries)}</div>
<p><a href="/sitemap.xml">XML sitemap</a></p>
{footer()}
</main>
</div>
</body>
</html>
''')
print(f'Indexed {total} tools in {len(groups)} categories.')
