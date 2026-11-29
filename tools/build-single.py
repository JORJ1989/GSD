#!/usr/bin/env python3
"""Builds dist/gsd.html: the whole app in one HTML file (every stylesheet and script inlined), for viewing in a chat
or opening from anywhere without the folder. Uses only the Python standard library."""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist', 'gsd.html')
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
def read(rel): return open(os.path.join(ROOT, rel), encoding='utf-8').read()
def css(m): return '<style>\n' + read(m.group(1)).replace('</style', '<\\/style') + '\n</style>'
def js(m):
    src = m.group(1); code = read(src).replace('</script', '<\\/script').replace('<!--', '<\\!--')
    return '<script data-src="' + src + '">\n' + code + '\n</script>'
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)
html = re.sub(r'<script src="([^"]+)"></script>', js, html)
# scripts the app loads on demand (DP.loadScript) are inlined too and marked as loaded
lazy = []
for dirpath, _, files in os.walk(os.path.join(ROOT, 'js', 'data')):
    for f in sorted(files):
        if f.endswith('.js'):
            rel = os.path.relpath(os.path.join(dirpath, f), ROOT).replace(os.sep, '/')
            if 'src="' + rel + '"' in open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read(): continue
            lazy.append('<script data-dp-src="' + rel + '">\n' + read(rel).replace('</script', '<\\/script') + '\n</script>')
if lazy: i = html.rfind('</body>'); html = html[:i] + '\n'.join(lazy) + '\n' + html[i:]
left = re.findall(r'<script src="([^"]+)"|<link rel="stylesheet" href="([^"]+)"', html)
if left: sys.exit('Not inlined: ' + ', '.join(a or b for a, b in left))
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print('Built', out, round(len(html.encode('utf-8')) / 1048576, 2), 'MB')
