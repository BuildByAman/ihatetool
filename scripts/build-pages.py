"""Generate the original editorial pages and shared metadata."""
from html import escape
from pathlib import Path
import json

dist = Path(__file__).resolve().parents[1] / 'dist'
origin = 'https://ihatetool.site'
email = 'aman@ihatetool.site'
pages = {
    'about': (
        'About ihatetool',
        'What ihatetool is, who maintains it, and how the browser and Windows editions work.',
        '''
<p>ihatetool is a collection of small utilities for getting everyday computer work done. Use it to prepare a file, inspect an image, clean up text, or check data before moving on to the rest of your work.</p>
<h2>Pick a tool</h2>
<p>Start with the <a href="/all-tools/">tool directory</a>. Search by name or narrow the list by category. Open the tool, give it a file or some text, and save the result where that tool supports export.</p>
<h2>Processing and storage</h2>
<p>File and text processing takes place in the browser or the Windows app. A tool that fetches a URL makes a network request when you use that feature. Favorites, settings and recent activity are stored on the device.</p>
<h2>Windows</h2>
<p>The <a href="/windows/">Windows edition</a> comes with the tool files already bundled. It uses Microsoft Edge WebView2 to display the interface.</p>
<h2>Maintainer</h2>
<p>Aman Gautam maintains ihatetool. <a href="/contact/">Send feedback or report a problem</a>.</p>''',
    ),
    'privacy': (
        'Privacy',
        'Learn how ihatetool handles tool inputs, local storage, network requests and Windows app data.',
        '''
<p>This page covers ihatetool.site and the ihatetool Windows app. Updated December 3, 2026.</p>
<h2>Files and text</h2>
<p>Files selected for local processing and text entered in local tools are handled in your browser or desktop app. The site has no account or file-upload service for those tools.</p>
<h2>Network requests</h2>
<p>Opening the website sends ordinary page and asset requests to its hosting provider. The provider may process request details, such as your IP address, to deliver and protect the service. Optional Google Analytics and Microsoft Clarity are disabled until configured and allowed by you. If enabled, they run on the website’s information pages only. Tool workspaces, input files and text entered into tools are excluded. If you ask a tool to fetch a URL or send an API request, the destination receives that request and any details you supply. Donation and social links open third-party services under their own policies.</p>
<h2>Interface translation</h2>
<p>English, Simplified Chinese and Japanese interface text is bundled with the website. Switching languages loads the selected dictionary from this site. Tool inputs and files are never sent to a translation service.</p>
<h2>Data on this device</h2>
<p>Preferences, favorites and recent activity can be saved in browser storage. If you enable keeping copies of recent files, those copies remain on this device. Use <a href="/settings/">Settings</a> to change retention or clear app data. Your browser can also delete site storage. The Windows edition uses its own WebView2 profile. For Microsoft Store installs, Windows manages removal of the app and its package-local data.</p>
<h2>Analytics preferences</h2>
<button type="button" data-analytics-settings hidden>Change analytics preference</button>
<p>If analytics is active, you can change your choice here.</p>
<h2>Questions</h2>
<p>Email <a href="mailto:aman@ihatetool.site">aman@ihatetool.site</a> with privacy questions. Keep personal files and credentials out of support messages.</p>''',
    ),
    'contact': (
        'Contact',
        'Reach Aman Gautam about a tool, a bug, a privacy question or a feature request.',
        '''
<p>Contact Aman Gautam by email at <a href="mailto:aman@ihatetool.site">aman@ihatetool.site</a> or on <a href="https://x.com/BuildByAman/" rel="noopener noreferrer">@BuildByAman</a>.</p>
<h2>Report a bug</h2>
<p>Include the tool URL, what you expected, what happened, and your browser or Windows version. A short example with invented data can make the issue easier to reproduce without sharing private information.</p>
<h2>Suggest a tool</h2>
<p>Describe the task, the kind of input you start with, and the result you need. Include the file format if it matters.</p>
<h2>Support the project</h2>
<p><a href="https://buymeacoffee.com/amangautam" rel="noopener noreferrer">Buy Me a Coffee</a></p>''',
    ),
    'windows': (
        'ihatetool for Windows',
        'Install ihatetool from Microsoft Store and remove it from Windows Settings.',
        '''
<p>ihatetool bundles its tools and uses Microsoft Edge WebView2 to display the app.</p>
<p>The Microsoft Store listing is pending.</p>
<h2>Install from Microsoft Store</h2>
<p>Once the listing is available, open it in Microsoft Store and select <strong>Get</strong> or <strong>Install</strong>. Microsoft Store displays the installation progress and offers <strong>Open</strong> when the app is ready.</p>
<h2>Uninstall from Windows</h2>
<p>Close ihatetool. In Windows 11, open <strong>Settings &gt; Apps &gt; Installed apps</strong>, find ihatetool, and select <strong>Uninstall</strong>. Confirm using the Windows prompt. On Windows 10, use <strong>Settings &gt; Apps &gt; Apps &amp; features</strong>.</p>''',
    ),
}
navigation = '<a href="/">Home</a><a href="/all-tools/">All tools</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/contact/">Contact</a><a href="/windows/">Windows</a>'

def render(title, description, body, url):
    active = url.removesuffix('/')
    links = navigation.replace(f'href="/{active.split("/")[-1]}/"', f'href="/{active.split("/")[-1]}/" aria-current="page"')
    schema = json.dumps({
        '@context': 'https://schema.org', '@type': 'WebPage',
        'name': title, 'description': description, 'url': url,
        'isPartOf': {'@id': origin + '/#website'},
    }, ensure_ascii=False).replace('<', r'\u003c')
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{escape(description)}">
<meta property="og:title" content="{escape(title)} | ihatetool">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{origin}/og.png">
<meta name="referrer" content="no-referrer">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ihatetool">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="ihatetool, a toolbox for everyday files and data">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{escape(title)}">
<meta name="twitter:description" content="{escape(description)}">
<meta name="twitter:image" content="{origin}/og.png">
<link rel="canonical" href="{url}">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="alternate icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/analytics.css">
<script src="/analytics-config.js" defer></script>
<script src="/analytics.js" defer></script>
<link rel="stylesheet" href="/info.css">
<script src="/info-theme.js" defer></script>
<script type="application/ld+json">{schema}</script>
<title>{escape(title)} | ihatetool</title>
<link rel="stylesheet" href="/language.css"><script src="/language-codes.js" defer></script><script src="/language.js" defer></script></head>
<body class="info-page">
<a class="info-skip" href="#main">Skip to content</a>
<aside class="info-rail"><a class="wordmark" href="/"><img src="/logo.png" alt="">ihatetool</a><nav aria-label="Site">{links}</nav></aside>
<div class="info-shell">
  <header class="info-header">
    <a class="wordmark" href="/"><img src="/logo.png" alt="">ihatetool</a>
    <div class="info-breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span>{escape(title)}</span></div>
    <details class="info-mobile-nav"><summary>Browse</summary><nav aria-label="Site">{links}</nav></details>
  </header>
  <main id="main"><article class="info-article"><h1>{escape(title)}</h1>{body}</article></main>
</div>
</body>
</html>
'''

for slug, (title, description, body) in pages.items():
    folder = dist / slug
    folder.mkdir(exist_ok=True)
    (folder / 'index.html').write_text(render(title, description, body, f'{origin}/{slug}/'))
    (folder / 'index.txt').unlink(missing_ok=True)
(dist / '404.html').write_text(render('Page not found', 'Find a tool or return to the home page.', '<p>This address does not lead to an ihatetool page. <a href="/all-tools/">Browse tools</a> or <a href="/">return home</a>.</p>', f'{origin}/404.html'))
