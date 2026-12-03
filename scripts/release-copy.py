"""Normalize exported copy and rewrite length-prefixed navigation payloads safely."""
import html
import json
import re
from pathlib import Path

dist = Path(__file__).resolve().parents[1] / 'dist'
origin = 'https://ihatetool.site'
old_origin = 'https://' + 'jelly' + 'kit-replica-m472om.fairagate32.chatgpt.site'
inline = re.compile(rb'<script>self\.__next_f\.push\((\[1,.*?)\)</script>')
text_row = re.compile(rb'(?:^|\n)([0-9a-f]+:T)([0-9a-f]+),')
standalone = {'about', 'privacy', 'contact', 'windows', 'all-tools'}
common = {
    old_origin: origin,
    'aman@amanblaze.in': 'aman@ihatetool.site',
    '546 free online tools for PDFs, images, video, design, code, data and more. No sign-up, no upload: everything runs in your browser.': 'Pick from 546 utilities for documents, images, text, media and code. File and text tools process your input on this device.',
    'Images. PDFs. Data. Code. Files. ': 'Work with images, documents, text, data and code. ',
    'All processed directly inside your browser': 'Local tools process files on this device',
    ', your files never leave this device.': '.',
    'Nothing leaves your device.': 'Local file processing.',
    'See the result update instantly.': 'Review the result before saving it.',
    'Adjust the options: the preview updates instantly.': 'Change the options and inspect the preview.',
    'Choose the options you need, results update as you type.': 'Set the options and check the displayed result.',
    'Copy the result or download it as a file.': 'Use the copy or export controls to keep the output.',
    'Copy it, or download it where available.': 'Save or copy the output if the tool offers that option.',
    'Download the result. Nothing is uploaded at any point.': 'Export the finished file to your device.',
    'Is it really free? Are there limits?': 'What size input can I use?',
    'Yes, it’s free, with no account and no daily limits. The only limit is your device’s memory for very large inputs.': 'Limits vary by tool, browser and available memory. Try a smaller file or batch if your device runs out of space.',
    'Does it work on iPhone, Android, Mac and Windows?': 'Which devices can run this tool?',
    'Yes. It works in any modern browser, Chrome, Safari, Edge or Firefox, with nothing to install.': 'Use a current browser. Available formats and large-file performance can vary across devices.',
    'Also useful for: ': 'Search terms: ',
    'Frequently asked questions': 'Common questions',
    'Free, with no sign-up or watermark': 'No account required',
    'Files never leave your device': 'Local file processing',
    'Previously loaded assets can be reused offline': 'Some assets can be reused offline',
    'Previously loaded tool assets can be reused offline.': 'See the privacy page for details on local storage.',
    ('jelly' + 'kit'): 'ihatetool',
    ('Jelly' + 'Kit'): 'ihatetool',
    ('Jelly' + 'kit'): 'ihatetool',
    ('JELLY' + 'KIT'): 'IHATETOOL',
    ' \u2014 ': '. ',
    '\u2014': '-',
    '&mdash;': '-',
    r'\u2014': '-',
}

def change(data, replacements):
    # Match each original just once so a rewritten phrase cannot be rewritten again.
    mapping = {old.encode(): new.encode() for old, new in replacements.items()}
    pattern = re.compile(b'|'.join(re.escape(key) for key in sorted(mapping, key=len, reverse=True)))
    changed = pattern.sub(lambda m: mapping[m[0]], data)
    changed = changed.replace(b'<link rel="preload" href="/replica-analytics.js" as="script"/>', b'')
    return re.sub(rb'\["\$","\$L[0-9a-f]+",null,\{"src":"/replica-analytics\.js","data-website-id":"[^"]+","strategy":"afterInteractive"\}\]', b'null', changed)

def rewrite_flight(data, fn):
    pieces = []
    cursor = 0
    while match := text_row.search(data, cursor):
        end = match.end() + int(match[2], 16)
        assert end == len(data) or re.match(rb'[a-f0-9]+:', data[end:]), data[end:end + 40]
        payload = fn(data[match.end():end])
        pieces += [fn(data[cursor:match.start(2)]), format(len(payload), 'x').encode() + b',' + payload]
        cursor = end
    return b''.join([*pieces, fn(data[cursor:])])

def hydrate(match, fn):
    kind, contents = json.loads(match[1])
    updated = rewrite_flight(contents.encode(), fn).decode()
    value = json.dumps([kind, updated], ensure_ascii=True, separators=(',', ':'))
    value = value.replace('<', r'\u003c').replace('>', r'\u003e').replace('&', r'\u0026')
    return b'<script>self.__next_f.push(' + value.encode() + b')</script>'

def tool_copy(document):
    title, = re.findall(r'<h1[^>]*>([^<]+)</h1>', document)[:1]
    title = html.unescape(title)
    tools_section = document[document.index('<section data-cat='):]
    result = {}
    heading = re.search(r'<h2[^>]*>([^<]+)</h2>', tools_section)
    if heading and heading[1].startswith('How to '):
        result[html.unescape(heading[1])] = 'Using ' + title
    for content in re.findall(r'<p class="mt-3 text-\[15px\] leading-snug font-semibold">([^<]+)</p>', tools_section)[:3]:
        value = html.unescape(content)
        if value.startswith(f'Open {title} and '):
            if 'file' in value or 'image' in value or 'drop' in value:
                result[value] = 'Add a supported file using the file picker.'
            elif 'input' in value or 'paste' in value:
                result[value] = 'Enter or paste the content you want to process.'
            else:
                result[value] = 'Set up the input and choose the settings you need.'
    for value in re.findall(r'<dt[^>]*>([^<]+)</dt>', tools_section):
        plain = html.unescape(value)
        if plain.startswith('How do I ') and plain.endswith(' for free?'):
            result[plain] = f'How do I get started with {title}?'
    for value in re.findall(r'<dd[^>]*>([^<]+)</dd>', tools_section):
        plain = html.unescape(value)
        if plain.startswith(f'Open {title} on ihatetool ('):
            result[plain] = f'Use the {title} controls above. The guide lists the accepted input and available output.'
    return result

for path in dist.rglob('index.html'):
    data = path.read_bytes()
    replacements = dict(common)
    if path.parent.parent.name == 'tools':
        replacements.update(tool_copy(data.decode()))
    mapped = {**replacements, **{html.escape(k, quote=False): html.escape(v, quote=False) for k,v in replacements.items()}}
    fn = lambda value: change(value, mapped)
    match = inline.search(data)
    if match:
        updated = fn(data[:match.start()]) + hydrate(match, fn) + fn(data[match.end():])
        path.write_bytes(updated)
        nav = path.with_suffix('.txt')
        nav.write_bytes(rewrite_flight(nav.read_bytes(), fn))
    elif path.parent.name not in standalone:
        raise ValueError(f'Missing navigation data: {path}')

for path in [*dist.glob('_next/static/chunks/*.js'), dist/'sw.js', dist/'sitemap.xml', dist/'robots.txt', dist/'llms.txt', dist/'manifest.webmanifest']:
    data = path.read_bytes()
    updated = change(data, common)
    if updated != data:
        path.write_bytes(updated)

(dist / 'replica-analytics.js').unlink(missing_ok=True)
