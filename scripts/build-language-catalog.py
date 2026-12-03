"""Extract public interface strings for the bundled translation dictionaries."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re

root = Path(__file__).resolve().parents[1]
phrases = set()
ignored = {'script', 'style', 'noscript', 'code', 'pre', 'textarea', 'svg'}

class PublicCopy(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if not self.skip and tag not in ignored:
            for name in ('aria-label', 'title', 'placeholder', 'alt'):
                self.handle_data(values.get(name) or '')
            if tag == 'meta' and (values.get('name') in ('description', 'twitter:description', 'twitter:title')
                    or values.get('property') in ('og:title', 'og:description')):
                self.handle_data(values.get('content') or '')
        if tag in ignored:
            self.skip.append(tag)

    def handle_endtag(self, tag):
        if self.skip and self.skip[-1] == tag:
            self.skip.pop()

    def handle_data(self, value):
        value = value.strip()
        if not self.skip and len(value) <= 1500 and any(char.isalpha() for char in value):
            phrases.add(value)

for page in (root / 'dist').rglob('*.html'):
    PublicCopy().feed(page.read_text())
# Stable labels rendered when a tool first opens.
phrases.update('Copy|Download|Export|Save|Open|Open file|Add files|Clear|Reset|Remove|Close|Merge|Split|Format|Beautify|Minify|Convert|Cancel|Preview|Details|Related|Input|Output|Search tools|Local|Language|Apply'.split('|'))
# Discover authored label strings in the client tool bundles, without recording tool data.
for bundle in (root / 'dist/_next/static/chunks').glob('*.js'):
    for value in re.findall(r'(?:children|title|label|placeholder):("(?:[^"\\]|\\.){1,300}")', bundle.read_text()):
        try:
            phrase = json.loads(value).strip()
        except ValueError:
            continue
        if phrase and any(char.isalpha() for char in phrase):
            phrases.add(phrase)

catalog = json.dumps(sorted(phrases), ensure_ascii=False, separators=(',', ':')) + '\n'
print(catalog, end='')
