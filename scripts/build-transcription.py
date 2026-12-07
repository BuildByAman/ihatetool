"""Generate the standalone transcription page using the shared site shell."""
from pathlib import Path
from info_layout import assets, footer, header, sidebar

dist = Path(__file__).resolve().parents[1] / 'dist'
route = '/tools/audio-transcription/'
description = 'Convert speech in an audio file to editable text using Whisper in your browser.'
title = 'Audio Transcription | ihatetool'
url = 'https://ihatetool.site' + route
(dist / route.strip('/') / 'index.html').write_text(f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/icon.svg">
<meta property="og:site_name" content="ihatetool">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="https://ihatetool.site/og.png">
<meta name="twitter:card" content="summary_large_image">
{assets()}
<link rel="stylesheet" href="/language.css">
<link rel="stylesheet" href="/tools/audio-transcription/transcription.css">
<script src="/language-codes.js" defer></script>
<script src="/language.js" defer></script>
<script src="/tools/audio-transcription/transcription.js" type="module"></script>
</head>
<body class="info-page">
<a class="info-skip" href="#main">Skip to content</a>
{sidebar(route)}
<div class="info-shell">
{header()}
<main id="main">
<article class="transcription-page">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/#audio-tools">Audio</a></nav>
  <h1>Audio Transcription</h1>
  <p>{description} The first run downloads the speech model and runtime. Your audio stays on this device.</p>
  <section data-cat="media" class="transcription-panel" aria-label="Transcribe audio">
    <label for="recording">Audio file</label>
    <input id="recording" type="file" accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac,.webm">
    <div class="transcription-actions">
      <button id="transcribe" type="button" disabled>Transcribe</button>
      <button id="stop" type="button" hidden>Cancel</button>
    </div>
    <p id="transcription-status" role="status" aria-live="polite"></p>
  </section>
  <section class="transcription-panel">
    <label for="transcript">Transcript</label>
    <textarea id="transcript" rows="10" placeholder="Your transcript will appear here."></textarea>
    <button id="save-transcript" type="button" disabled>Download TXT</button>
  </section>
</article>
{footer()}
</main>
</div>
</body>
</html>
""")
