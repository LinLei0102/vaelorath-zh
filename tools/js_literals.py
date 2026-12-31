# -*- coding: utf-8 -*-
"""Dump all raw JS string literals (with offsets) from mirrored bundles for downstream decoding."""
import json, os, sys

SKILL = r'C:\Users\Administrator\.workbuddy\skills\game-localization\scripts'
sys.path.insert(0, SKILL)
from jslex import scan

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'site', 'assets')
OUT = os.path.join(ROOT, 'build')

out = []
for fn in sorted(os.listdir(ASSETS)):
    if not fn.endswith('.js'): continue
    src = open(os.path.join(ASSETS, fn), encoding='utf-8').read()
    strings, _ = scan(src)
    for s in strings:
        if isinstance(s, dict):
            out.append({'f': fn, 'st': s['start'], 'en': s['end'], 'q': s['quote'], 'raw': s['raw']})
        else:
            out.append({'f': fn, 'st': s[0], 'en': s[1], 'q': s[2], 'raw': s[3]})
json.dump(out, open(os.path.join(OUT, 'literals.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('literals', len(out))
