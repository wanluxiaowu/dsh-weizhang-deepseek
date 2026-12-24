"""Package only plugin distribution files, the demo and synthetic screenshot."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / 'WeiZhang-Codex'
DIST = ROOT / 'dist'
VERSION = json.loads((PLUGIN / 'package.json').read_text('utf8'))['version']
if not re.fullmatch(r'\d+\.\d+\.\d+', VERSION):
    raise ValueError('Expected a numeric release version')
FILES = ['build.mjs', 'client.js', 'cordis.patch.yml', 'icon.svg', 'index.js',
         'package.json', 'README.md', 'tests.mjs', 'locale/en.json', 'locale/zh.json',
         'src/client.jsx', 'src/core.js', 'src/host.js', 'src/rates.js', 'src/style.css', 'src/ui.jsx']
files = {f'{PLUGIN.name}/{name}': PLUGIN / name for name in FILES}
files['微账-Codex-离线预览.html'] = DIST / '微账-Codex-离线预览.html'
files['docs/dock.png'] = ROOT / 'docs/dock.png'
for path in files.values():
    if not path.is_file() or not path.resolve().is_relative_to(ROOT) or path.is_symlink():
        raise ValueError(f'Check file or run npm run build first: {path.name}')
archive = DIST / f'dsh-weizhang-codex-{VERSION}.zip'
with ZipFile(archive, 'w', ZIP_DEFLATED) as z:
    for name, path in files.items():
        z.write(path, name)
with ZipFile(archive) as z:
    if z.testzip() or any(z.read(k) != v.read_bytes() for k, v in files.items()):
        raise RuntimeError('Archive verification failed')
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(DIST / 'SHA256SUMS.txt').write_bytes(f'{digest}  {archive.name}\n'.encode())
print(archive.name, digest)
