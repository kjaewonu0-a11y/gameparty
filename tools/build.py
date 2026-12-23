#!/usr/bin/env python3
"""게임 파티! 단일 HTML 빌드: 3D 라이브러리·이모지 이미지·폰트를 인라인으로 넣어 오프라인 동작.
   python3 tools/build.py            → dist/index.html (검사용 코드 제거)
   python3 tools/build.py --test     → dist/test.html  (검사용 코드 포함)"""
import base64, io, os, re, subprocess, sys, json, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
EMO = os.path.join(ROOT, 'dl/emoji/package/assets')
FONT = os.path.join(ROOT, 'assets/Jua-Regular.ttf')
TEST = '--test' in sys.argv
OUT = os.path.join(ROOT, 'dist', 'test.html' if TEST else 'index.html')
ORDER = ['engine.js', 'dice3d.js', 'yut3d.js', 'yacht.js', 'hwatu.js', 'yut.js', 'board.js', 'rummy.js', 'ludo.js', 'diamond.js', 'domino.js', 'alkkagi.js', 'liar.js', 'isle.js', 'mole.js', 'bridge.js', 'mysterycases.js', 'mystery.js', 'mjcore.js', 'mahjong.js', 'dxm.js', 'data.js', 'story.js', 'net.js', 'app.js']
EXTRA = ['2753', '1f60e', '1fa99', '1f3c6', '1f62d', '1f642', '1f911', '1f4b8', '1f6aa', '1f44b', '1f52e', '1f504', '1f4f3']

js = '\n'.join(open(os.path.join(SRC, f), encoding='utf-8').read() for f in ORDER)
if not TEST:  # 검사용 코드 빼기
    js, n = re.subn(r'/\*<test>\*/.*?/\*</test>\*/', '', js, flags=re.S)
    print(f'test blocks removed: {n}')
css = open(os.path.join(SRC, 'style.css'), encoding='utf-8').read()
html = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
lib = open(os.path.join(SRC, 'lib3d.min.js'), encoding='utf-8').read()
lib = '/*! three.js r187 (MIT, three.js authors) · cannon-es 0.20.0 (MIT, cannon.js authors) */\n' + lib

# 1) 이모지 수집 (우리 소스에서만)
names = set(os.listdir(EMO))
codes = set(re.findall(r"'([0-9a-f]{4,5}(?:-[0-9a-f]{4,5})*)'", js)) | set(EXTRA)
# 소스가 직접 넣는 그림(예: 세계 일주 2의 Twemoji 국기 `Object.assign(IMG, {...})`)은 다시 넣지 않음
for m in re.finditer(r'Object\.assign\(IMG, (\{.*?\})\);', js, re.S):
    codes -= set(json.loads(m.group(1)))
img, missing = {}, []
for c in sorted(codes):
    cands = [c + '.webp', c.replace('-fe0f', '') + '.webp', c + '-fe0f.webp']
    f = next((x for x in cands if x in names), None)
    if not f:
        if re.fullmatch(r'[0-9]+', c) or not re.search(r'[0-9]', c):
            continue
        missing.append(c); continue
    im = Image.open(os.path.join(EMO, f)).convert('RGBA').resize((128, 128), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=82, method=6)
    img[c] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
print(f'emoji: {len(img)} embedded, missing: {missing}')

# 2) 폰트 서브셋 (앱에 쓰인 글자만)
chars = set(js + css + html) | set(''.join(chr(i) for i in range(32, 127)))
chars |= set('가나다라마바사아자차카타파하·…★☆●○↻↺▲▼▶✓−≫↑')
with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8') as t:
    t.write(''.join(sorted(ch for ch in chars if ord(ch) >= 32)))
woff = '/tmp/gp-jua-sub.woff2'
subprocess.run(['pyftsubset', FONT, f'--text-file={t.name}', '--flavor=woff2', f'--output-file={woff}', '--layout-features=*'], check=True)
font_b64 = base64.b64encode(open(woff, 'rb').read()).decode()
print(f'font subset: {os.path.getsize(woff)//1024} KB')

icon = img.get('1f3b2', '')
# 3) 화투 그림 (Louie Mantia 하나후다 · dotty-dev 색 보정판, CC BY-SA 4.0) — assets/hwatu/*.webp
HWD = os.path.join(ROOT, 'assets/hwatu')
hwimg = {f[:-5]: 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(HWD, f), 'rb').read()).decode() for f in sorted(os.listdir(HWD)) if f.endswith('.webp')}
print(f'hwatu art: {len(hwimg)} cards')
# 4) 마작패 그림 (FluffyStuff riichi-mahjong-tiles, CC0) — assets/mahjong/*.webp
MJD = os.path.join(ROOT, 'assets/mahjong')
mjimg = {f[:-5]: 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(MJD, f), 'rb').read()).decode() for f in sorted(os.listdir(MJD)) if f.endswith('.webp')}
print(f'mahjong tiles: {len(mjimg)}')
assets = 'const IMG=' + json.dumps(img, separators=(',', ':')) + ';\nconst HW_IMG=' + json.dumps(hwimg, separators=(',', ':')) + ';\nconst MJ_IMG=' + json.dumps(mjimg, separators=(',', ':')) + ';\n'
out = html.replace('/*STYLE*/', css).replace('/*FONT*/', font_b64).replace('/*ICON*/', icon)
out = out.replace('/*LIB3D*/', lib.replace('</script', '<\\/script')).replace('/*SCRIPT*/', assets + js)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(out)
print(f'wrote {OUT} ({os.path.getsize(OUT)//1024} KB)')
if missing:
    sys.exit(2)
