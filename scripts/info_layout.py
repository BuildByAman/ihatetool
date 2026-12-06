"""Reuse the exported workspace navigation on static editorial pages."""
import re
from pathlib import Path

dist = Path(__file__).resolve().parents[1] / 'dist'
home = (dist / 'index.html').read_text()
stylesheet = re.search(r'<link rel="stylesheet" href="(/_next/static/[^"]+\.css)"', home)[1]
rail = re.search(r'<aside aria-label="Main navigation".*?</aside>', home, re.S)[0]
rail = re.sub(r'<svg width="26".*?</svg>', '<img src="/logo.png" width="26" height="26" alt="">', rail, count=1)
rail = re.sub(r'<a href="/all-tools/"[^>]*class="rail-index"[^>]*>.*?</a>', '', rail, count=1)
rail = rail.replace('aria-current="page" ', '', 1)
rail = rail.replace('px-2 border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]', 'px-2 border-transparent', 1)

def sidebar(path):
    return re.sub(r'(<a\b[^>]*)( href="' + re.escape(path) + r'")', r'\1 aria-current="page"\2', rail, count=1) if path != '/' else rail

def header():
    return '<header class="info-header"><a class="wordmark" href="/"><img src="/logo.png" width="26" height="26" alt="">ihatetool</a><button type="button" class="info-browse" aria-expanded="false">Browse</button></header>'

def assets():
    return f'<link rel="stylesheet" href="{stylesheet}"><link rel="stylesheet" href="/info.css"><script src="/info-theme.js" defer></script><script src="/info-navigation.js" defer></script>'

def footer():
    return """<footer class="site-footer site-footer-compact">
<div class="site-footer-intro"><a class="site-footer-brand" href="/">ihatetool</a><p>Local file processing.</p></div>
<nav class="site-footer-links" aria-label="Support"><div><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/contact/">Contact</a><a class="store-label" href="https://apps.microsoft.com/detail/9P3RWFQ5TPCV"><span class="store-mark" aria-hidden="true"></span>Microsoft Store</a></div></nav>
</footer>"""
