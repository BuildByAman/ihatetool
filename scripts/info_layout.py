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
