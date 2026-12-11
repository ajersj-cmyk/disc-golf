#!/usr/bin/env python3
"""Stamp a build number into every module import, the CSS link and asset URLs (cache busting).
GitHub Pages caches files for 10 min and ES-module imports are cached separately, so a phone can
otherwise run a mix of old and new modules. Usage: python3 tools/stamp_build.py 4"""
import re, sys, glob, pathlib
b = sys.argv[1]
root = pathlib.Path(__file__).resolve().parent.parent
for f in glob.glob(str(root / 'src' / '*.js')):
    s = open(f).read()
    s = re.sub(r"(from '\./[\w-]+\.js)(\?v=\w+)?'", rf"\1?v={b}'", s)
    s = re.sub(r"const BUILD = '\w+';", f"const BUILD = '{b}';", s)
    open(f, 'w').write(s)
f = root / 'index.html'; s = open(f).read()
s = re.sub(r'(src="src/game\.js)(\?v=\w+)?"', rf'\1?v={b}"', s)
s = re.sub(r'(href="css/style\.css)(\?v=\w+)?"', rf'\1?v={b}"', s)
open(f, 'w').write(s)
print('stamped build', b)
