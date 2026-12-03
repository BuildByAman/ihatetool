"""Embed the browser build without copying desktop downloads into themselves."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

desktop = Path(__file__).resolve().parent
web_build = desktop.parent / 'dist'
workspace_css = (desktop / 'workspace.css').read_bytes()
if not (web_build / 'index.html').is_file():
    raise SystemExit('Missing website snapshot in dist/.')
with ZipFile(desktop / 'bundle.zip', 'w', ZIP_DEFLATED, compresslevel=6) as bundle:
    for file in sorted(web_build.rglob('*')):
        name = file.relative_to(web_build)
        if file.is_file() and name.parts[0] not in {'downloads', '_headers'}:
            if name.as_posix() == 'language.css':
                bundle.writestr('language.css', file.read_bytes() + b'\n' + workspace_css)
            else:
                bundle.write(file, name.as_posix())
