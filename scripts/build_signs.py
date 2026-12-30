#!/usr/bin/env python3
"""Собирает site/data/signs.js и site/fonts/*.css: письменности, которых нет в Google Fonts или у которых нет чтения.

    python3 scripts/build_signs.py ПАПКА   (нужны fonttools и brotli)

В папке лежат копии репозиториев и пакетов, пути к шрифтам – в FONTS, лицензии – в site/fonts/LICENSES.txt.
Шрифт вкладывается в css целиком (data:), чтобы страница работала и с диска, и в приложении, и на claude.ai.
"""
import base64, glob, io, json, pathlib, re, sys
from fontTools import subset
import logging
from fontTools.ttLib import TTFont

ROOT, SRC = pathlib.Path(__file__).resolve().parent.parent, pathlib.Path(sys.argv[1])
logging.disable(logging.CRITICAL)
MAX = 240
D = 'deb/usr/share/fonts/truetype/ancient-scripts/'
FONTS = dict(tangut='gfonts/ofl/notoseriftangut/NotoSerifTangut-Regular.ttf', khitan='gfonts/ofl/notoserifkhitansmallscript/NotoSerifKhitanSmallScript-Regular.ttf',
             cyprominoan='gfonts/ofl/notosanscyprominoan/NotoSansCyproMinoan-Regular.ttf', nushu='gfonts/ofl/notosansnushu/NotoSansNushu-Regular.ttf',
             mro='gfonts/ofl/notosansmro/NotoSansMro-Regular.ttf', signwriting='gfonts/ofl/notosanssignwriting/NotoSansSignWriting-Regular.ttf',
             hentaigana='gfonts/ofl/notoserifhentaigana/NotoSerifHentaigana[wght].ttf', cwjurchen='cw/package/fonts/CWJurchen.ttf', cwseal='cw/package/fonts/CWSeal.ttf',
             cwlegacy='cw/package/fonts/CWLegacyS.ttf', jiagu='cw/package/fonts/CWJiaGu.otf', cretan=D + 'Cretan_hint.ttf', aegean=D + 'Aegean_hint.ttf', maya=D + 'Maya_hint.ttf',
             byblos='g_justinmeader_byblos-syllabary-font/reference/ByblosSyllabary-Regular.ttf', indus='indus/font/IndusScript-Regular.ttf',
             tengwar='Alcarin-Tengwar/st/AlcarinTengwar-Regular.ttf', voynich='g_kreativekorp_voynich-unicode/Voynich/VoynichUnicode.ttf', fairfax='open-relay/FairfaxHD/FairfaxHD.ttf',
             krai='gfonts/ofl/kanchenjunga/Kanchenjunga-Regular.ttf', berf='gfonts/ofl/kedebideri/Kedebideri-Regular.ttf',
             onao='built/NotoSerifOlOnal-Regular.ttf', gukh='built/NotoSansGurungKhema-Regular.ttf')
# письменности с чтением из content/scripts.txt, которым нужен свой шрифт: id -> (шрифт, блок)
READ = dict(krai=('krai', 0x16D40, 0x16D79), berf=('berf', 0x16EA0, 0x16ED3), onao=('onao', 0x1E5D0, 0x1E5FF), gukh=('gukh', 0x16100, 0x16139),
            gara=('cwlegacy', 0x10D40, 0x10D8F), tutg=('cwlegacy', 0x11380, 0x113E2), tols=('cwlegacy', 0x11DB0, 0x11DE9), tayo=('cwlegacy', 0x1E6C0, 0x1E6FF))
JIAGU = dict(zip('人大女子目口耳手止心日月山水火土木禾田雨犬羊牛馬豕虎鹿象魚鳥龜龍虫貝刀弓矢戈車舟門戶宀行衣玉王鼎酉米絲一二三四五六七八九十上下中天文',
                 'человек;большой;женщина;ребёнок;глаз;рот;ухо;рука;стопа;сердце;солнце;луна;гора;вода;огонь;земля;дерево;злак;поле;дождь;собака;овца;бык;лошадь;свинья;тигр;олень;слон;рыба;птица;черепаха;дракон;змея;раковина;нож;лук;стрела;клевец;колесница;лодка;ворота;дверь;дом;дорога;одежда;нефрит;царь;котёл;сосуд;рис;шёлк;один;два;три;четыре;пять;шесть;семь;восемь;девять;десять;верх;низ;середина;небо;узор'.split(';')))
# Чтение по официальному имени буквы: LETTER SH -> ʃ. Только для вымышленных письменностей, где имя и есть звук.
IPA = {**{c: c.lower() for c in 'ABDEFHIKLMNOPQRSTUVWXZ'}, 'G': 'ɡ', 'J': 'dʒ', 'Y': 'j', 'C': 'ts', 'AA': 'aː', 'EE': 'eː', 'II': 'iː', 'OO': 'oː', 'UU': 'uː', 'SH': 'ʃ', 'CH': 'tʃ', 'TH': 'θ', 'DH': 'ð', 'ZH': 'ʒ',
       'KH': 'x', 'GH': 'ɣ', 'NG': 'ŋ', 'ENG': 'ŋ', 'NY': 'ɲ', 'TS': 'ts', 'DZ': 'dz', 'AE': 'æ', 'OE': 'ø', 'UE': 'y', 'AI': 'ai', 'AU': 'au', 'KW': 'kʷ', 'GW': 'ɡʷ', 'LH': 'ɬ'}
HAND = dict(
    teng='t=0 p=1 k=2 kʷ=3 d=4 b=5 ɡ=6 ɡʷ=7 θ=8 f=9 x=A xʷ=B ð=C v=D ɣ=E n=10 m=11 ŋ=12 ŋʷ=13 ɾ=14 w=15 j=16 r=20 l=22 ɬ=23 s=24 z=26 h=28 a=2E+40 e=2E+46 i=2E+44 o=2E+4A u=2E+4C aː=2C+40 eː=2C+46 iː=2C+44 oː=2C+4A uː=2C+4C',
    cirt='p=0 b=1 f=2 v=3 m=5 t=7 d=8 θ=9 ð=A n=B tʃ=C dʒ=D ʃ=E ʒ=F k=11 ɡ=12 x=13 ɣ=14 ŋ=15 kʷ=16 ɡʷ=17 r=1C l=1E ɬ=1F s=21 ʔ=22 z=23 i=27 u=2A uː=2B w=2C y=2D e=2F eː=30 a=31 aː=32 o=33 oː=34 ø=36 h=39 ə=3C j=28',
    klin='ɑ=0 b=1 tʃ=2 ɖ=3 ɛ=4 ɣ=5 x=6 ɪ=7 dʒ=8 l=9 m=A n=B ŋ=C o=D pʰ=E qʰ=F qχ=10 r=11 ʂ=12 tʰ=13 tɬ=14 u=15 v=16 w=17 j=18 ʔ=19',
    aure='a=0 b=1 k=2 d=3 e=4 f=5 ɡ=6 h=7 i=8 dʒ=9 l=B m=C n=D o=E p=F q=10 r=11 s=12 t=13 u=14 v=15 w=16 ks=17 j=18 z=19',
    sgal='a=0 b=1 ts=2 d=3 e=4 f=5 ɡ=6 h=7 i=8 dʒ=9 k=A l=B m=C n=D o=E p=F q=10 r=11 s=12 t=13 u=14 v=15 w=16 x=17 j=18 z=19')

names = {}
for l in open(SRC / 'ut/unicodetools/data/ucd/dev/UnicodeData.txt', encoding='utf-8'):
    a, b = l.split(';')[:2]
    names[int(a, 16)] = b
for f in sorted(glob.glob(str(SRC / 'g_kreativekorp_openrelay-tools/unicodedata/*.txt'))):
    if 'csur' in f or '1998' in f or '2013' in f or 'presentation' in f:
        continue
    for l in open(f, encoding='utf-8', errors='replace'):
        m = re.match(r'([0-9A-F]{4,6});([A-Z][^;]+);', l)
        if m:
            names[int(m[1], 16)] = m[2]

NOT = re.compile(r'DIGIT|NUMBER|SPACE|STOP|COMMA|COLON|MARK|PUNCT|DASH|DANDA|COMBINING|CONJOINING|ACCENT|SEPARATOR|JOINER|QUOT|HYPHEN|PARENTH|BRACKET|FRACTION|LOGO|CARTOUCHE|AMPERSAND|TONE|STRESS|SYMBOL FOR|EMPIRE|MUMMIF|START OF|END OF|LIGATURE|MODIFIER|ELLIPSIS| FINAL|PAUSE|LONG GLYPH')
KIND = r'(?:LETTER|SYLLABLE|IDEOGRAPH|VOWEL SIGN|VOWEL|CONSONANT LETTER|CONSONANT|CHARACTER|SIGN|SEUSS)'


def hint(n, sid):
    h = re.sub(rf'^.*?\b(?:CAPITAL |SMALL )?{KIND} ', '', n)
    h = re.sub(r'^OPHIDIAN |^PHAISTOS DISC SIGN ', '', h)
    h = re.sub(r'^(?:[A-Z’-]+ )??(?:CAPITAL |SMALL )?LETTER ', '', h)
    return '' if len(h) > 24 or '<' in h or re.search(r'-[0-9A-F]{4,5}$', h) or re.fullmatch(r'[-A-Z]*[0-9A-F]*\d[-0-9A-F]*', h) or sid in ('visp', 'phai', 'ophi', 'mono', 'glaa') else h.lower()


def make(name, path, chars):
    """Вырезать знаки и сохранить шрифт внутри css"""
    o = subset.Options(flavor='woff2', layout_features=['*'], notdef_outline=True, hinting=False, name_IDs=[0, 1, 2, 13, 14], drop_tables=['DSIG', 'FFTM', 'BDF '])
    if name == 'kits':      # без сборки в квадраты: они налезают на соседние строки
        o.layout_features = []
    font = subset.load_font(str(path), o)
    s = subset.Subsetter(o)
    s.populate(text=chars + '\u25cc ')
    s.subset(font)
    b = io.BytesIO()
    font.flavor = 'woff2'
    font.save(b)
    (ROOT / f'site/fonts/Z-{name}.css').write_text(f"@font-face{{font-family:'Z {name}';src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()}) format('woff2');font-display:swap}}\n")
    return len(b.getvalue())


out, size = [], 0
for old in (ROOT / 'site/fonts').glob('Z-*.css'):
    old.unlink()
for line in (ROOT / 'content/signs.txt').read_text(encoding='utf-8').splitlines():
    if not line or line[0] == '#':
        continue
    sid, title, grp, way, key, rng, about = line.split('|')
    path = SRC / FONTS[key]
    cmap = TTFont(path, lazy=True).getBestCmap()
    lo, hi = (0xE000, 0xF8FF) if rng == '*' else (int(x, 16) for x in rng.split('-'))
    if sid == 'jiagu':
        signs = [[c, JIAGU[c]] for c in JIAGU if ord(c) in cmap]
    else:
        pool = [c for c in range(lo, hi + 1) if c in cmap and not NOT.search(names.get(c, ''))]
        if any(' SMALL ' in names.get(c, '') for c in pool):
            pool = [c for c in pool if ' CAPITAL ' not in names.get(c, '')]
        if len(pool) > MAX and sid in ('maya', 'seal', 'jurc'):          # длинный каталог: берём знаки равномерно
            pool = [pool[i * len(pool) // MAX] for i in range(MAX)]
        told = rng != '*' and key in ('fairfax', 'voynich', 'tengwar') or lo < 0xE000 or 0x10000 <= lo < 0xF0000
        signs = [[chr(c), hint(names[c], sid) if told and c in names else ''] for c in pool[:MAX]]
    read = []
    if sid in HAND:
        at = lambda h: ''.join(chr(lo + int(x, 16)) for x in h.split('+'))
        read = [[[k], at(v)] for k, v in (p.split('=') for p in HAND[sid].split())]
        have = {v for _, v in read}
        signs = [[v, k[0]] for k, v in read] + [s for s in signs if s[0] not in have]
    elif grp == 'f':
        seen = set()
        for c, h in signs:
            s = IPA.get(re.sub(r'^LONG (.)$', r'\1\1', re.sub(r'^SHORT ', '', h.upper())))
            if s and s not in seen:
                seen.add(s)
                read.append([[s], c])
    bad = [v for _, v in read if any(ord(c) not in cmap for c in v)]
    if bad or len(signs) < 7:
        sys.exit(f'{sid}: нет знаков {bad} {len(signs)}')
    size += make(sid, path, ''.join(s[0] for s in signs))
    out.append(dict(id='z-' + sid, title=title, g=grp, code='', kind='x', dir=way, cased=False, font='Z ' + sid, ex=[None, ''], about='Искусственное письмо из реестра UCSUR.' if about == '@' else about,
                    opt={'s1': '5'} if sid in ('tang', 'jurc', 'seal', 'jiagu', 'maya', 'pikt', 'sipo') else {}, map=read, signs=signs))
    print(sid, len(signs), len(read), ' '.join(s[1] for s in signs[:9]), sep=' | ')
for sid, (key, lo, hi) in READ.items():
    path = SRC / FONTS[key]
    cmap = TTFont(path, lazy=True).getBestCmap()
    size += make(sid, path, ''.join(chr(c) for c in range(lo, hi + 1) if c in cmap))
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
(ROOT / 'site/data/signs.js').write_text('// Собрано scripts/build_signs.py, не править вручную\n// знаки без общепринятого чтения и вымышленные письма: map – известные звуки, signs – [знак, подпись]\nwindow.SIGNS=[\n' + ',\n'.join(map(dump, out)) + '];\n', encoding='utf-8')
print(f'письменностей {len(out)}, шрифты {size / 1e6:.2f} МБ')
