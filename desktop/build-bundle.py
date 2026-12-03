"""Embed the browser build without copying desktop downloads into themselves."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

desktop = Path(__file__).resolve().parent
web_build = desktop.parent / 'dist'
with ZipFile(desktop / 'bundle.zip', 'w', ZIP_DEFLATED, compresslevel=6) as bundle:
    for file in sorted(web_build.rglob('*')):
        name = file.relative_to(web_build)
        if file.is_file() and name.parts[0] not in {'downloads', '_headers'}:
            bundle.write(file, name.as_posix())
