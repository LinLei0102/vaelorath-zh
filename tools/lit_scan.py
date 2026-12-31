# -*- coding: utf-8 -*-
"""Extract all JS string literals from the mirrored bundles; classify candidates for translation."""
import json, os, re, sys, html

SKILL = r'C:\Users\Administrator\.workbuddy\skills\game-localization\scripts'
sys.path.insert(0, SKILL)
from jslex import scan

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'site', 'assets')
OUT = os.path.join(ROOT, 'build')
os.makedirs(OUT, exist_ok=True)

en = json.load(open(os.path.join(ROOT, 'src', 'i18n_en.json'), encoding='utf-8'))
en_values = set(en.values())
bg = json.load(open(os.path.join(ROOT, 'src', 'i18n_bg.json'), encoding='utf-8'))

def decode_js(raw, quote):
    # raw is inner text without quotes; decode common escapes
    try:
        if quote == '`':
            # template literal: keep ${...} placeholders visible
            return raw
        val = raw.encode('utf-8').decode('unicode_escape')
        return val
    except Exception:
        return raw

def looks_english(s):
    if len(s) < 3 or len(s) > 400: return False
    if '\uFFFD' in s: return False
    latin = sum(1 for c in s if ('a' <= c <= 'z') or ('A' <= c <= 'Z'))
    if latin < 3: return False
    # exclude tailwind-ish class lists
    if re.search(r'^[a-z0-9:/\-\[\]%._ ]+$', s) and ' ' not in s and '-' in s: return False
    # exclude urls / paths
    if re.match(r'^(https?://|/|\./|@|#)', s): return False
    if re.search(r'\.(js|css|png|webp|jpg|svg|json|woff2?|ts|mjs)$', s): return False
    # must contain at least one vowel and mostly ascii printable
    if not re.search(r'[aeiouAEIOU]', s): return False
    # require a space OR sentence-ish punctuation OR Title Case word sequence
    words = re.findall(r"[A-Za-z][A-Za-z'’\-]*", s)
    if len(words) >= 2 and (s[0].isupper() or s[0].isdigit() or s[0] in '+-('):
        return True
    if re.search(r'[.!?…:]\s*$', s) and len(words) >= 2: return True
    return False

records = []
all_strings = {}
for fn in sorted(os.listdir(ASSETS)):
    if not fn.endswith('.js'): continue
    src = open(os.path.join(ASSETS, fn), encoding='utf-8').read()
    try:
        strings, comments = scan(src)
    except Exception as e:
        print('scan fail', fn, e); continue
    for st in strings:
        raw = st['raw'] if isinstance(st, dict) else st[3]
        quote = st['quote'] if isinstance(st, dict) else st[2]
        val = decode_js(raw, quote)
        all_strings.setdefault(val, set()).add(fn)

print('total distinct literals', len(all_strings))

# Ternary pattern: X==="bg"?BG:EN or X==="en"?EN:BG
ternary_en = set()
for fn in sorted(os.listdir(ASSETS)):
    if not fn.endswith('.js'): continue
    src = open(os.path.join(ASSETS, fn), encoding='utf-8').read()
    for m in re.finditer(r'===\s*"bg"\s*\?\s*("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)\s*:\s*("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)', src):
        a, b = m.group(1), m.group(2)
        try:
            en_s = json.loads(b) if b.startswith('"') else b[1:-1]
        except Exception:
            continue
        ternary_en.add(en_s)

cands = []
for val, files in all_strings.items():
    if val in en_values: continue
    if val in ternary_en: continue
    if looks_english(val):
        cands.append({'s': val, 'files': sorted(files)[:3]})
cands.sort(key=lambda x: (-len(x['s']), x['s']))
json.dump(cands, open(os.path.join(OUT, 'lit_candidates.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('ternary en strings', len(ternary_en), 'other candidates', len(cands))
json.dump(sorted(ternary_en), open(os.path.join(OUT, 'ternary_en.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for c in cands[:40]:
    print(repr(c['s'])[:120], c['files'][:1])
