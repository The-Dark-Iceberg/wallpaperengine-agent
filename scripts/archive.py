"""Create an offline project ZIP from the four generated public files only."""
from pathlib import Path
from sys import argv
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(argv[1]).resolve(strict=True)
paths = ['index.html', 'preview.html', 'poster.jpg', 'project.json']
with ZipFile(argv[2], 'x', compression=ZIP_DEFLATED, compresslevel=5) as z:
    for name in paths:
        z.write(root / name, root.name + '/' + name)
with ZipFile(argv[2]) as z:
    if z.testzip() is not None or len(z.infolist()) != len(paths):
        raise ValueError("ZIP integrity verification failed")

