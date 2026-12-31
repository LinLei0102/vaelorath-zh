# -*- coding: utf-8 -*-
"""Extract the built-in en/bg i18n dictionaries from the minified Vite bundle."""
import json, re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'site', 'assets', 'index-CGF6PwxS.js')
OUT = os.path.join(ROOT, 'src')
os.makedirs(OUT, exist_ok=True)

s = open(JS, encoding='utf-8').read()
dec = json.JSONDecoder()

def find_dict(marker):
    positions = [m.start() for m in re.finditer(re.escape(marker), s)]
    results = []
    for p in positions:
        # scan backwards for candidate '{'
        for q in range(p, max(0, p - 20000), -1):
            if s[q] == '{':
                try:
                    obj, end = dec.raw_decode(s, q)
                except Exception:
                    continue
                if isinstance(obj, dict) and marker.strip('"') in obj and len(obj) > 50:
                    results.append((q, end, obj))
                    break
    return results

for lang, marker in (('bg', '"landing.headline":"Избери'), ('en', '"landing.headline":"Choose')):
    res = find_dict(marker)
    print(lang, 'found', [(a, b, len(o)) for a, b, o in res])
    if res:
        q, end, obj = res[0]
        # inspect what follows the closing brace
        print('  after:', repr(s[end:end+120]))
        print('  before:', repr(s[q-120:q]))
        json.dump(obj, open(os.path.join(OUT, f'i18n_{lang}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
