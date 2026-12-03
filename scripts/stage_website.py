"""Package the website export and derive the Android tool index from its HTML."""
import html
import json
import re
import shutil
import sys
from pathlib import Path


def main(source, dest):
    pages = sorted((source / "tools").glob("*/index.html"))
    if not (source / "_next/static").is_dir() or len(pages) < 546:
        raise SystemExit("Use the complete ihatetool website dist/ export (at least 546 tools).")

    tools = []
    for page in pages:
        markup = page.read_text(encoding="utf-8")
        heading = re.search(r"<h1\b[^>]*>(.*?)</h1>", markup, re.S)
        title = re.search(r"<title>([^<]+)</title>", markup)
        if heading:
            raw = re.sub(r"<[^>]+>", "", heading[1])
        elif title:
            raw = title[1].split(" | ")[0]
        else:
            raw = page.parent.name.replace("-", " ").title()
        tools.append({"name": html.unescape(raw).strip(), "slug": page.parent.name})

    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(source, dest / "site", ignore=shutil.ignore_patterns("_headers", "downloads"))
    (dest / "tools.json").write_text(json.dumps(tools, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))
