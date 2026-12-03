"""Verify the mirrored app's route payloads and local asset dependencies."""
import json
import re
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

root = Path(__file__).resolve().parent.parent / 'dist'
sitemap = ET.parse(root / 'sitemap.xml')
urls = [urlsplit(node.text) for node in sitemap.getroot().findall('.//{*}loc')]
origin = urls[0].netloc
routes = {url.path for url in urls} | {'/favorites/', '/recent/', '/settings/'}
issues = set()
standalone = {'/all-tools/', '/about/', '/privacy/', '/contact/', '/windows/'}

class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key not in {'src', 'href', 'action'} or not value:
                continue
            url = urlsplit(value)
            if url.hostname and (url.hostname == ('jelly' + 'kit.site') or url.hostname.endswith('.' + 'jelly' + 'kit.site')):
                issues.add(f'Original site dependency: {value}')
            if url.netloc != origin and (not value.startswith('/') or url.netloc):
                continue
            if not url.path:
                continue
            target = root / unquote(url.path.lstrip('/'))
            if not (target.is_file() or (target / 'index.html').is_file()):
                issues.add(f'Missing link target: {url.path}')

text_row = re.compile(rb'(?:^|\n)[0-9a-f]+:T([0-9a-f]+),')
inline_payload = re.compile(rb'<script>self\.__next_f\.push\((\[1,.*?)\)</script>')

def check_flight(data, path):
    cursor = 0
    while match := text_row.search(data, cursor):
        cursor = match.end() + int(match[1], 16)
        if cursor > len(data) or (cursor < len(data) and not re.match(rb'[0-9a-f]+:', data[cursor:])):
            issues.add(f'Invalid navigation payload byte length: {path}')
            break

for route in sorted(routes):
    directory = root / route.lstrip('/')
    for name in (('index.html',) if route in standalone else ('index.html', 'index.txt')):
        path = directory / name
        if not path.is_file() or path.stat().st_size < 100:
            issues.add(f'Missing page payload: {route}{name}')
    if (directory / 'index.txt').is_file():
        check_flight((directory / 'index.txt').read_bytes(), route + 'index.txt')
    if (directory / 'index.html').is_file():
        document = (directory / 'index.html').read_bytes()
        Links().feed(document.decode())
        payload = ''.join(json.loads(item)[1] for item in inline_payload.findall(document))
        if not payload and route not in standalone:
            issues.add(f'Missing inline navigation payload: {route}')
        check_flight(payload.encode(), route + 'index.html')

tool_routes = {f'/tools/{file.parent.name}/' for file in (root / 'tools').glob('*/index.html')}
sitemap_tools = {route for route in routes if route.startswith('/tools/')}
directory_tools = set(re.findall(r'href="(/tools/[^"]+/)"', (root / 'all-tools/index.html').read_text()))
if not tool_routes or tool_routes != sitemap_tools or tool_routes != directory_tools:
    issues.add('Tool routes, sitemap, and All Tools directory differ')

chunk_pattern = re.compile(r'(?:static/)?(chunks/[\w.~%/-]+\.(?:js|css))')
for script in (root / '_next/static/chunks').glob('*.js'):
    for chunk in chunk_pattern.findall(script.read_text()):
        if not (root / '_next/static' / unquote(chunk)).is_file():
            issues.add(f'Missing dynamic chunk: {chunk} referenced by {script.name}')

for resource in ('sw.js', 'logo.png', 'og.png', 'vendor/pdfjs/pdf.worker.min.mjs'):
    if not (root / resource).is_file():
        issues.add(f'Missing runtime file: {resource}')

if issues:
    raise SystemExit('\n'.join(sorted(issues)))
print(f'Passed: {len(routes)} routes, including {sum(r.startswith("/tools/") for r in routes)} tools, and their local dependencies.')
