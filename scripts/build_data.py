#!/usr/bin/env python3
"""Собирает site/data/*.js из WALS, Grambank, PHOIBLE (CLDF) и langtags и русских текстов в content/.

    python3 scripts/build_data.py --wals ПУТЬ/wals --grambank ПУТЬ/grambank --phoible ПУТЬ/phoible --langtags ПУТЬ/langtags

Проценты считаются здесь же по values.csv, вручную они нигде не записаны.
Скрипт сверяет язык каждого примера с кодировкой в базе и печатает расхождения.
"""
import argparse, collections, csv, json, math, pathlib, re, sys, unicodedata, urllib.parse

csv.field_size_limit(10**9)
ROOT = pathlib.Path(__file__).resolve().parent.parent
DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'


def rows(path):
    with open(path, encoding='utf-8', newline='') as f:
        yield from csv.DictReader(f)


def example(text):
    """'Язык: форма' -> [язык | None, форма]"""
    lang, _, rest = text.partition(':')
    if not rest:
        sys.exit(f'Пример без языка: {text}')
    return [None if lang == 'Без примера' else lang.strip(), rest.strip()]


def parse():
    sections, feats = [], []
    for name in ('wals-0', 'wals-1', 'wals-2', 'wals-3', 'grambank'):
        sec = None
        for n, line in enumerate((ROOT / f'content/{name}.txt').read_text(encoding='utf-8').splitlines(), 1):
            if not line.strip():
                continue
            if line[0] == '@':
                p = line[1:].split('|')
                sec = p[0]
                if len(p) == 3:
                    sections.append(dict(id=p[0], title=p[1], about=p[2]))
            elif line[0] == '#':
                fid, title, about = line[1:].split('|')
                feats.append(dict(id=fid.rstrip('*'), sec=sec, src='W', key=fid.endswith('*'), title=title, about=about, vals=[]))
            elif name != 'grambank':
                label, ex = line.split('|', 1)
                v = feats[-1]['vals']
                v.append(dict(v=len(v) + 1, label=label, ex=example(ex)))
            else:
                fid, title, ex = line.split('|', 2)
                f = dict(id=fid, sec=sec, src='G', key=False, title=title, about='', vals=[])
                if ex[1] == ':' and ex[0].isdigit():
                    labels = {'0': 'иначе', '1': 'впереди имени', '2': 'после имени', '3': 'оба порядка'}
                    if fid == 'GB130':
                        labels.update({'1': 'подлежащее впереди', '2': 'глагол впереди'})
                    for part in ex.split(';;'):
                        f['vals'].append(dict(v=int(part[0]), label=labels[part[0]], ex=example(part[2:])))
                else:
                    f['vals'] = [dict(v=1, label='да', ex=example(ex)), dict(v=0, label='нет', ex=None)]
                feats.append(f)
    order = [s['id'] for s in sections]
    feats.sort(key=lambda f: order.index(f['sec']))  # устойчиво: WALS раньше Grambank
    return sections, feats


def lines(name):
    for line in (ROOT / f'content/{name}.txt').read_text(encoding='utf-8').splitlines():
        if line.strip() and line[0] != '#':
            yield line


def parse_phoible():
    feats = []
    for line in lines('phoible'):
        if re.match(r'P\d+\|', line):
            fid, sec, title, about = (line + '|').split('|')[:4]
            feats.append(dict(id=fid, sec=sec, src='P', key=False, title=title, about=about, vals=[]))
        else:                                       # в правиле бывает «|», поэтому края отрезаем отдельно
            label, rest = line.split('|', 1)
            rule, ex = rest.rsplit('|', 1)
            v = feats[-1]['vals']
            v.append(dict(v=len(v) + 1, label=label, rule=[] if rule == '*' else rule.split(' '), ex=example(ex) if ex else None))
    return feats


def holds(rule, inv):
    """inv: {звук: 'C' | 'V'}; правило – список «C~шаблон»"""
    return all(any(k == t[0] and re.search(t[2:], p) for p, k in inv.items()) for t in rule)


def norm(p):
    """Единая запись звука: PHOIBLE собран из описаний с разной точностью транскрипции."""
    p = p.split('|')[-1]
    p = re.sub('[\u033a\u033b\u0349\u0348\u031e\u031d\u031f\u0320\u0308\u032f\u0361]', '', p)
    for a, b in (('ȵ', 'ɲ'), ('ȶ', 'c'), ('ȴ', 'ʎ'), ('R', 'r'), ('N', 'n'), ('lˠ', 'ɫ'), ('ˠ', ''), ('\u030a', '\u0325')):
        p = p.replace(a, b)
    p = re.sub('^k([ǀǃǁǂ])', r'\1', p)
    return re.sub('^([bdɖɟɡɢ])(?:ʰ|\u0324)', r'\1ʱ', p)


def inventories(path):
    """glottocode -> [{звук: C|V}, …]: последний в списке идёт в подсчёт, остальные нужны для сверки примеров.
    Если описаний несколько, в подсчёт идёт то, которое больше всего похоже на остальные."""
    kind = {x['ID']: x['SegmentClass'] for x in rows(path / 'parameters.csv')}
    raw = collections.defaultdict(lambda: collections.defaultdict(dict))
    for x in rows(path / 'values.csv'):
        k = kind[x['Parameter_ID']]
        if k != 'tone' and x['Marginal'].lower() != 'true':
            raw[x['Language_ID']][int(x['Inventory_ID'])][norm(x['Value'])] = 'C' if k == 'consonant' else 'V'
    out = {}
    for l, invs in raw.items():
        out[l] = []
        for i in sorted(invs):
            inv = invs[i]
            # зубной знак оставляем, только если язык различает зубной и альвеолярный
            out[l].append({(p if (q := p.replace('\u032a', '')) in inv and q != p else q): k for p, k in inv.items()})
        # описание совсем без «л» и «р» уступает тому, где они есть: чаще всего это пропуск
        alike = lambda x: (any(re.search('[lɭʎɫrɾɽɹɻʀ]', p) for p in x), sum(len(x.keys() & y.keys()) / len(x.keys() | y.keys()) for y in out[l]))
        out[l] = sorted(out[l], key=alike)          # не .sort(): во время неё список пуст. При равенстве побеждает более новое
    return out


def tone_class(name, levels):
    """Тон PHOIBLE (˥˩) -> id из site/tones.js. levels – все ровные тоны языка: важна не точная высота, а место среди них."""
    n = ['˩˨˧˦˥'.index(c) + 1 for c in re.sub('[^˩˨˧˦˥]', '', name)]
    n = [x for i, x in enumerate(n) if not i or x != n[i - 1]]
    if not n or '↓' in name:
        return None
    if len(n) == 1:
        if len(levels) > 3:
            return 'blmhx'[n[0] - 1]
        k = sorted(levels).index(n[0])
        return 'h' if n[0] >= 4 and k == len(levels) - 1 else 'l' if n[0] <= 2 and k == 0 else 'm' if n[0] == 3 or len(levels) == 3 and k == 1 else 'h' if k else 'l'
    a, z = n[0], n[-1]
    if len(n) > 2:
        if min(n) < min(a, z):
            return 'v'
        if max(n) > max(a, z):
            return 'd'
    if a < z:
        return 'R' if a >= 3 else 'L' if z <= 3 else 'r'
    return 'q' if a <= 3 else 'F' if z >= 3 else 'f'


def tone_sets(path):
    """glottocode -> тоны языка. Если описаний несколько, берётся самое новое из тех, где тоны указаны."""
    tone = {x['ID']: x['Name'] for x in rows(path / 'parameters.csv') if x['SegmentClass'] == 'tone'}
    raw = collections.defaultdict(lambda: collections.defaultdict(set))
    for x in rows(path / 'values.csv'):
        if x['Parameter_ID'] in tone and x['Marginal'].lower() != 'true':
            raw[x['Language_ID']][int(x['Inventory_ID'])].add(tone[x['Parameter_ID']])
    out = {}
    for l, invs in raw.items():
        for i in sorted(invs):
            flat = {'˩˨˧˦˥'.index(t[0]) + 1 for t in invs[i] if len(re.sub('[^˩˨˧˦˥]', '', t)) == 1 and '↓' not in t and t[0] in '˩˨˧˦˥'}
            got = {tone_class(t, flat) for t in invs[i]} - {None}
            if got:
                out[l] = ''.join(t for t in 'xhmlbrfRLFqvd' if t in got)
    return out


MODS = [('ʰ', 'с придыханием'), ('ʱ', 'с придыхательным голосом'), ('\u0324', 'с придыхательным голосом'), ('\u0330', 'со скрипучим голосом'),
        ('ʼ', 'абруптивный, резкий'), ('ʷ', 'огублённый'), ('ʲ', 'мягкий'), ('ˤ', 'со сжатым горлом'), ('ː', 'долгий'),
        ('\u0303', 'носовой'), ('\u0325', 'глухой'), ('\u032a', 'зубной, рядом с альвеолярным')]
SERIES = [('ʼ', 'Абруптивные'), ('ʰ', 'Придыхательные'), ('[ʱ\u0324]', 'С придыхательным голосом'), ('ʷ', 'Огублённые'), ('ʲ', 'Мягкие'), ('^[mnɲŋɳɱ].*[bdɡɖɟptkʈcszʒʃvfʑ]', 'Преназализованные'),
          ('ː', 'Долгие'), ('\u0325', 'Глухие сонорные'), ('\u032a', 'Зубные рядом с альвеолярными')]
VSERIES = [('[\u0324\u0330]', 'С особым голосом'), ('\u0303', 'Носовые'), ('^[^ː]$|^.ː$', 'Долгие'), ('', 'Дифтонги')]


def phonemes(inv):
    """Список звуков: ряды из content/phonemes.txt, затем производные звуки, известные хотя бы в 12 языках."""
    base, groups = {}, []
    for line in lines('phonemes'):
        if line[0] == '@':
            gid, kind, title = line[1:].split('|')
            groups.append(dict(id=gid, k=kind, title=title, ph=[]))
        else:
            s, desc, ex = line.split('|')
            base[s] = desc
            groups[-1]['ph'].append(dict(s=s, d=desc, ex=example(ex) if ex else None))
    cnt, kind = collections.Counter(), {}
    for invs in inv.values():
        cnt.update(list(invs[-1]))
        kind.update(invs[-1])
    extra = {}
    for s, n in cnt.most_common():
        if n < 12 or s in base:
            continue
        core, mods = s, []
        for m, d in MODS:
            if m in core and not (m == 'ʱ' and 'с придыхательным голосом' in mods):
                core = core.replace(m, '')
                mods.append(d)
        if kind[s] == 'C':
            t = next((t for r_, t in SERIES if re.search(r_, s)), 'Прочие согласные')
            pre = re.match('^[mnɲŋɳɱ](?=.)', core)
            if pre and core not in base:
                mods.insert(0, 'с носовым началом')
                core = core[1:]
            d = base.get(core)
            d = f"{', '.join(mods)}; основа {core}: {d}" if d and mods else 'редкий согласный'
        else:
            t = next(t for r_, t in VSERIES if re.search(r_, s))
            d = base.get(core)
            d = f"{', '.join(mods)}; основа {core}: {d}" if d and mods else 'скользящий гласный: от ' + core[0] + ' к ' + core[-1] + (', ' + ', '.join(mods) if mods else '')
        extra.setdefault((kind[s], t), []).append(dict(s=s, d=d, ex=None))
    order = [t for _, t in SERIES] + ['Прочие согласные'] + ['Долгие', 'Носовые', 'Дифтонги', 'С особым голосом']
    for (k, t), ph in sorted(extra.items(), key=lambda x: (x[0][0], order.index(x[0][1]))):
        groups.append(dict(id=f'x{len(groups)}', k=k, title=t, more=True, ph=ph))
    return groups


# Вид письма по коду ISO 15924: 1 алфавит, 2 консонантное, 3 слогоалфавит, 4 слоговое, 5 иероглифы, 6 смешанное
WRITING = {1: 'Latn Cyrl Grek Copt Geor Armn Goth Runr Glag Tfng Nkoo Adlm Mong Kore Osge Olck Lisu Hmnp Plrd Sora Wara Mroo Osma Medf Bass Nagm Rohg Yezi Pauc Tnsa',
           2: 'Arab Hebr Syrc Hatr Mand Samr Aran',
           3: 'Deva Beng Taml Telu Knda Mlym Orya Gujr Guru Sinh Thai Laoo Khmr Mymr Tibt Ethi Thaa Lana Cham Kali Saur Lepc Java Bali Tale Talu Tavt Limb Cakm Newa Tirh Sylo Mtei Bugi Sund',
           4: 'Cans Cher Vaii Yiii Kana Hira Bamu', 5: 'Hans Hant Hani', 6: 'Jpan'}
KIND = {c: k for k, l in WRITING.items() for c in l.split()}
RTL = set('Arab Aran Hebr Syrc Hatr Mand Samr Nkoo Adlm Thaa Rohg Yezi'.split())
CASED = set('Latn Cyrl Grek Copt Armn Glag Adlm Osge Cher Wara Medf'.split())


def script_values(code):
    """код письма -> значения признаков S1 (вид), S2 (направление), S3 (заглавные)"""
    return {'S1': KIND[code], 'S2': 3 if code == 'Mong' else 2 if code in RTL else 1, 'S3': 1 if code in CASED and code != 'Cher' else 2}


def parse_writing():
    feats = []
    for line in lines('writing'):
        if re.match(r'S\d\*?\|', line):
            fid, title, about = line.split('|')
            feats.append(dict(id=fid.rstrip('*'), sec='pismo', src='S', key=fid.endswith('*'), title=title, about=about, vals=[]))
        else:
            label, ex = line.split('|', 1)
            v = feats[-1]['vals']
            v.append(dict(v=len(v) + 1, label=label, ex=example(ex)))
    return feats


def parse_scripts():
    out = []
    # в файле знак носовости может быть слит с буквой, в PHOIBLE он всегда отдельный; ç там – одна буква
    snd = lambda x: unicodedata.normalize('NFD', x).replace('c\u0327', 'ç')
    for line in lines('scripts'):
        if line[0] == '@':
            p = line[1:].split('|')
            out.append(dict(id=p[0], title=p[1], code=p[2], kind=p[3], dir=p[4], cased=p[5] == '1', font=p[6], ex=example(p[7]), about=p[8], opt={}, map=[]))
        elif line[0] == '%':
            for o in line[1:].split(';'):
                k, v = o.split('=')
                # добавочные знаки записаны кодами: в редакторе они сливаются с соседями
                out[-1]['opt'][k] = [chr(int(x, 16)) for x in v.split()] if k == 'marks' else v
        else:
            for t in line.split():
                k, v = t.split('=')
                out[-1]['map'].append([[snd(x) for x in k.split(',')], v])
    return out


def parse_more():
    # картинки с Викисклада: site/pics и content/pictures.json готовит scripts/fetch_pictures.py
    info, out = json.loads((ROOT / 'content/pictures.json').read_text(encoding='utf-8')), []
    for line in lines('pictures'):
        g, title, name, about = line.split('|')
        x = info.get(name, {})
        if x.get('w'):
            out.append(dict(g=g, title=title, about=about, pic=x['file'], w=x['w'], h=x['h'], by=x['by'], lic=x['lic'], page=x['page']))
        else:      # картинка ещё не скачана: остаются описание и ссылка
            out.append(dict(g=g, title=title, about=about, page='https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(name.replace(' ', '_'))))
            print('нет картинки:', title)
    return out


def own_script(path):
    """ISO 639-3 -> код действующей письменности. Берём только записи, подтверждённые редакторами langtags."""
    out = {}
    for x in rows(path / 'source/langtags.csv'):
        if '-' not in x['Lang_Id'] and x['ISO 639-3'] and x['confirmed'] and not x['unwritten'] and x['ISO 639-3'] not in out:
            code = x['likely_subtag'].split('-')[1]
            if code[0] not in 'ZQ' and code != 'Sgnw' and x['ISO 639-3'] != 'mis':
                out[x['ISO 639-3']] = code
    return out


def influence(feats, cols):
    """признак -> {другой признак: какую долю его разброса снимает знание первого} (0–1, с поправкой на малую выборку)"""
    bit = {}
    for f in feats:
        b = collections.defaultdict(int)
        for i, c in enumerate(cols[f['id']]):
            if c != '.':
                b[c] |= 1 << i
        bit[f['id']] = list(b.values())
    known = {k: sum(v) for k, v in bit.items()}
    ent = lambda ns, n: -sum(x / n * math.log2(x / n) for x in ns if x)
    out = {k: {} for k in bit}
    ids = list(bit)
    for a, p in enumerate(ids):
        for q in ids[:a]:
            m = known[p] & known[q]
            n = m.bit_count()
            if n < 100:
                continue
            x, z = ([y for v in bit[k] if (y := v & m)] for k in (p, q))
            hx, hz = (ent([v.bit_count() for v in s], n) for s in (x, z))
            info = hx + hz - ent([(v & w).bit_count() for v in x for w in z], n) - (len(x) - 1) * (len(z) - 1) / (2 * n * math.log(2))
            # у признака, где почти все языки отвечают одинаково, объяснять нечего
            if info > 0 and hx > 0.3:
                out[q][p] = info / hx
            if info > 0 and hz > 0.3:
                out[p][q] = info / hz
    return out


def parse_order(feats, sections):
    """порядок разделов; тип -> языкообразующие признаки; раздел -> важные признаки"""
    secs, first, then = [], {}, {}
    ids = {f['id']: f['sec'] for f in feats}
    for line in lines('order'):
        if line[0] == '=':
            secs = line[1:].split()
            continue
        k, l = line.split('|')
        l = l.split()
        (first if k[:1] in ('@',) else then)[k.lstrip('@')] = l
        bad = [x for x in l if x not in ids or k[0] != '@' and ids[x] != k]
        if bad or len(set(l)) != len(l):
            sys.exit(f'order.txt, {k}: нет такого признака, чужой раздел или повтор: {bad}')
    if sorted(secs) != sorted(s['id'] for s in sections):
        sys.exit('order.txt: разделы не совпадают')
    return secs, first, then


def parse_rules(feats):
    """правила «ответ закрывает вопрос», сверенные с базами. Значение 0 в -1 – «вопрос не имеет смысла»"""
    by = {f['id']: f for f in feats}

    def lit(t):
        k, v = t.split('=')
        if k not in by:
            sys.exit(f'rules.txt: нет признака {k}')
        if v == '-':
            return [k, [-1]]
        got = set()
        for x in v.lstrip('!').split(','):
            a, _, b = x.partition('-')
            got |= set(range(int(a), int(b or a) + 1))
        have = {x['v'] for x in by[k]['vals']}
        if not got <= have:
            sys.exit(f'rules.txt: нет значения {t}')
        return [k, sorted(have - got if v[0] == '!' else got)]

    langs = lambda k, vs: {i for i, c in enumerate(by[k]['col']) if c != '.' and int(c, 36) in vs}
    out = []
    for line in lines('rules'):
        hard = ' > ' in line
        a, b = line.split(' > ' if hard else ' ~ ')
        cond = [lit(x) for x in a.split(' & ')]
        where = set.intersection(*(langs(k, v) for k, v in cond))
        for k, v in map(lit, b.split()):
            out.append([cond, [k, v], int(hard)])
            if v == [-1]:
                continue
            seen = where & langs(k, range(36))
            bad = len(seen - langs(k, v))
            if len(seen) >= 8 and bad / len(seen) > (0.1 if hard else 0.5):
                print(f'правило {a} -> {k}={v}: не так у {bad} из {len(seen)}')
    return out


def only_rules():
    """python3 scripts/build_data.py --rules: пересобрать одни правила из content/rules.txt, исходные базы не нужны"""
    path, get = ROOT / 'site/data/features.js', lambda s, n: json.loads(re.search(rf'^window\.{n}=(.*?);\n(?=//|window|$)', s, re.S | re.M)[1])
    s, langs = path.read_text(encoding='utf-8'), (ROOT / 'site/data/languages.js').read_text(encoding='utf-8')
    cols = get(langs, 'COLS')
    rules = parse_rules([{**f, 'col': cols[f['id']]} for f in get(s, 'FEATURES')])
    text = ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rules)
    a = s.index('window.RULES=[\n') + len('window.RULES=[\n')
    path.write_text(s[:a] + text + s[s.index('];\n//', a):], encoding='utf-8')
    print('правил:', len(rules))


def parse_complexity(feats):
    """признак -> [вес, {значение: сложность от 0 до 1}]"""
    by = {f['id']: {v['v'] for v in f['vals']} for f in feats}
    out = {}
    for line in lines('complexity'):
        ids, w, v = line.split('|')
        for k in ids.split():
            val = {0: 0, 1: 1} if v == '+' else {int(a): float(b) for a, b in (x.split(':') for x in v.split())}
            if k in out or k not in by or set(val) != by[k]:
                sys.exit(f'complexity.txt: {k}: повтор или не те значения, нужны {sorted(by.get(k, []))}')
            out[k] = [float(w), val]
    return out


def parse_types():
    types, fam, notfam, soft, lang = [], {}, {}, {}, {}
    for line in lines('types'):
        p = line[1:].split('|')
        if line[0] == '@':
            types.append(dict(id=p[0], title=p[1], short=p[2], about=p[3], ex=example(p[4])))
        elif line[0] in '=-~':
            {'=': fam, '-': notfam, '~': soft}[line[0]][p[0]] = p[1]
        else:
            name, t = line.split('|')
            lang[name] = t
    return types, fam, notfam, soft, lang


BOUND = ('GB042 GB043 GB044 GB070 GB072 GB079 GB080 GB082 GB083 GB084 GB086 GB089 GB090 GB091 GB092 GB093 GB094 GB103 GB104 GB107 GB108 '
         'GB113 GB114 GB115 GB147 GB148 GB149 GB151 GB152 GB155 GB275 GB286 GB312 GB431 GB432 GB433').split()
FUSED = 'GB039 GB041 GB095 GB096 GB098 GB099 GB109 GB110 GB111 GB300 GB402 GB403'.split()
VERBAL = 'GB103 GB104 GB108 GB113 GB114 GB115 GB147 GB148 GB149 GB155'.split()


def guess_type(g, w):
    """Тип по признакам: g – {признак Grambank: 0|1…}, w – значение WALS 26A. None, если данных мало."""
    b = [g[k] for k in BOUND if k in g]
    f = [g[k] for k in FUSED if k in g]
    if len(b) < 18:
        return 'i' if w == 1 else None
    share = sum(b) / len(b)
    if share < 0.28:
        return 'i'
    agent = g.get('GB091') or g.get('GB092')
    patient = g.get('GB093') or g.get('GB094')
    verbal = sum(g.get(k, 0) for k in VERBAL)
    if agent and patient and ((g.get('GB124') and verbal >= 4 and share >= 0.42) or (verbal >= 6 and share >= 0.5 and not g.get('GB070'))):
        return 'p'
    return 'f' if len(f) >= 6 and sum(f) / len(f) >= 0.34 else 'a'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--wals', required=True, type=pathlib.Path)
    ap.add_argument('--grambank', required=True, type=pathlib.Path)
    ap.add_argument('--phoible', required=True, type=pathlib.Path)
    ap.add_argument('--langtags', required=True, type=pathlib.Path)
    a = ap.parse_args()
    W, G = a.wals / 'cldf', a.grambank / 'cldf'
    sections, feats = parse()
    n = next(i for i, s in enumerate(sections) if s['id'] == 'fonol') + 1
    sections.insert(n, dict(id='pismo', title='Письменность', about='Какими знаками записать язык. Приложение сравнивает ваш набор звуков с существующими письменностями и показывает, какая подходит лучше всего.'))
    feats += parse_phoible() + parse_writing()
    order = [s['id'] for s in sections]
    feats.sort(key=lambda f: order.index(f['sec']))
    inv = inventories(a.phoible / 'cldf')
    groups = phonemes(inv)
    wids = {f['id'] for f in feats if f['src'] == 'W'}
    gids = {f['id'] for f in feats if f['src'] == 'G'}

    # значения: признак -> язык -> число
    wv, gv = collections.defaultdict(dict), collections.defaultdict(dict)
    for x in rows(W / 'values.csv'):
        if x['Parameter_ID'] in wids:
            wv[x['Parameter_ID']][x['Language_ID']] = int(x['Value'])
    for x in rows(G / 'values.csv'):
        if x['Parameter_ID'] in gids and x['Value'].isdigit():
            gv[x['Parameter_ID']][x['Language_ID']] = int(x['Value'])
    codes = collections.Counter(x['Parameter_ID'] for x in rows(W / 'codes.csv'))
    for f in feats:
        if f['src'] == 'W' and len(f['vals']) != codes[f['id']]:
            sys.exit(f"{f['id']}: в content {len(f['vals'])} значений, в WALS {codes[f['id']]}")

    # строки: язык WALS и язык Grambank сливаются, если у них один glottocode
    wl = {x['ID']: x for x in rows(W / 'languages.csv')}
    gl = {x['ID']: x for x in rows(G / 'languages.csv')}
    pl = {x['ID']: x for x in rows(a.phoible / 'cldf/languages.csv')}
    wn = collections.Counter(l for d in wv.values() for l in d)
    gn = collections.Counter(l for d in gv.values() for l in d)
    best = {}
    for l in sorted(wn, key=lambda l: -wn[l]):
        best.setdefault(wl[l]['Glottocode'], l)
    ru, where = {}, {}
    for line in (ROOT / 'content/languages.txt').read_text(encoding='utf-8').splitlines():
        if line and line[0] != '#':
            p = line.split('|')
            ru[p[0]] = (p[1] if p[1] != '-' else None, p[2] if len(p) > 2 and p[2] else None)
            if len(p) > 3:
                where[p[0]] = p[3]
            if ru[p[0]][0] and ru[p[0]][0] not in wl:
                sys.exit(f'Нет такого кода WALS: {line}')
    force = {g: w for w, g in ru.values() if w and g}   # явные пары
    table, used = [], set()
    for g in gn:
        w = force.get(g) or best.get(g)
        w = w if w in wn and w not in used else None
        if w:
            used.add(w)
        table.append((w, g))
    table += [(w, None) for w in wn if w not in used]
    table.sort(key=lambda t: (-(t[1] is not None), -wn.get(t[0], 0), t[0] or '', t[1] or ''))
    # языки PHOIBLE: к строке с тем же glottocode, иначе новая строка
    byp = {}
    for i, (w, g) in enumerate(table):
        code = g or wl[w]['Glottocode']
        if code in inv:
            byp.setdefault(code, i)
        if w and wl[w]['Glottocode'] in inv:
            byp.setdefault(wl[w]['Glottocode'], i)
    fresh = sorted(l for l in inv if l not in byp)
    byp.update({l: len(table) + n for n, l in enumerate(fresh)})
    byw = {w: i for i, (w, g) in enumerate(table) if w}
    byg = {g: i for i, (w, g) in enumerate(table) if g}
    names = [wl[w]['Name'] if w else gl[g]['Name'] for w, g in table]
    fams = [(wl[w]['Family'] if w else gl[g]['Family_name']) or '' for w, g in table]
    names += [pl[l]['Name'] for l in fresh]
    fams += [pl[l]['Family_Name'] or '' for l in fresh]
    table += [(None, None)] * len(fresh)
    index, seen = {}, set()
    for name, (w, g) in ru.items():
        i = byw.get(w, byg.get(g))
        if i is None:
            print('нет данных:', name)
            continue
        index[name] = i
        names[i] = name
        seen.add(i)
    rank = list(dict.fromkeys(index.values()))

    # коротко о языке: семья, ветвь, страны
    rus = dict(l.split('|') for l in lines('families'))
    info = {}
    for name, i in index.items():
        w, g = table[i]
        fam_en = (gl[g]['Family_name'] or '-') if g else wl[w]['Family']
        fam_ru = rus.get(fam_en) or (w and wl[w]['Genus'] == fam_en and rus['-'])
        if not fam_ru:
            sys.exit(f'families.txt: нет перевода {fam_en} ({name})')
        genus = rus.get(wl[w]['Genus'], '') if w else ''
        land = where.get(name) or (wl[w]['Country_ID'].replace('VR', 'VE') if w else '')
        info[i] = [fam_ru, '' if genus == fam_ru else genus, land]
        if not land:
            print('нет страны:', name)

    # тип языка: ручная метка, семья, затем правило по признакам
    types, fam, notfam, soft, bylang = parse_types()
    code_of = {i: l for l, i in byp.items()}
    typ = []
    for i, (w, g) in enumerate(table):
        gfam = gl[g]['Family_name'] if g else pl[code_of[i]]['Family_Name'] if i in code_of else ''
        t = guess_type({k: d[g] for k, d in gv.items() if g in d}, wv['26A'].get(w))
        for x in (gfam, fams[i]):
            if notfam.get(x) == t and t:
                t = 'a'
            if x in soft and t != 'i':
                t = soft[x]
            t = fam.get(x, t)
        if (g and 'semi1276' in gl[g]['lineage']) or (w and wl[w]['Genus'] == 'Semitic'):
            t = 'r'
        typ.append(bylang.get(names[i], t))
    for n in bylang:
        if n not in names:
            sys.exit(f'types.txt: нет языка {n}')
    for t in types:
        t['n'] = typ.count(t['id'])
        t['langs'] = [names[i] for i in rank if typ[i] == t['id']][:14]
        if typ[index[t['ex'][0]]] != t['id']:
            print('пример типа не из группы:', t['ex'])

    # письменность: через ISO 639-3, известный по glottocode или прямо из WALS
    iso = {}
    for l in (*pl.values(), *wl.values()):
        if l['Glottocode'] and l['ISO639P3code']:
            iso.setdefault(l['Glottocode'], l['ISO639P3code'])
    own = own_script(a.langtags)
    macro = {'cmn': 'zho', 'arb': 'ara', 'uzn': 'uzb', 'azj': 'aze', 'gaz': 'orm'}   # запись есть только у макроязыка
    own.update({k: own[v] for k, v in macro.items() if k not in own})
    wrote = {}
    for i, (w, g) in enumerate(table):
        code = own.get((w and wl[w]['ISO639P3code']) or iso.get(g or code_of.get(i) or ''))
        if code:
            wrote[i] = code

    warn = 0
    invs = {byp[l]: v for l, v in inv.items()}
    tones = {byp[l]: v for l, v in tone_sets(a.phoible / 'cldf').items() if l in byp}
    for f in feats:
        by = {'W': byw, 'G': byg}.get(f['src'])
        if by:
            d = wv[f['id']] if f['src'] == 'W' else gv[f['id']]
        elif f['src'] == 'S':
            d = {i: script_values(c)[f['id']] for i, c in wrote.items()}
            by = {i: i for i in d}
        else:
            d = {i: next(v['v'] for v in f['vals'] if holds(v['rule'], x[-1])) for i, x in invs.items()}
            by = {i: i for i in d}
        col = ['.'] * len(table)
        for l, v in d.items():
            col[by[l]] = DIGITS[v]
        f['n'] = len(d)
        f['col'] = ''.join(col).rstrip('.')
        cnt = collections.Counter(d.values())
        for v in f['vals']:
            v['n'] = cnt[v['v']]
            ch = DIGITS[v['v']]
            known = [names[i] for i in rank if col[i] == ch]
            other = [names[i] for i in range(len(table)) if col[i] == ch and i not in seen]
            lang = v['ex'] and v['ex'][0]
            v['langs'] = [x for x in known + other if x != lang][:5]
            if lang:
                if lang not in index:
                    sys.exit(f"{f['id']}: язык не описан в languages.txt: {lang}")
                got = col[index[lang]]
                if got != ch:
                    warn += 1
                    print(f"{f['id']}-{v['v']} {lang}: в базе {got} | есть: {', '.join(known[:14])}")
        if sum(v['n'] for v in f['vals']) != f['n']:
            sys.exit(f"{f['id']}: сумма по значениям не равна выборке")

    # звуки: язык -> строка номеров, доли и языки
    flat = [p for g in groups for p in g['ph']]
    num = {p['s']: i for i, p in enumerate(flat)}
    if len(num) != len(flat):
        sys.exit('phonemes.txt: звук повторён')
    have = {i: {num[s] for s in x[-1] if s in num} for i, x in invs.items()}
    for n, p in enumerate(flat):
        p['n'] = sum(n in h for h in have.values())
        lang = p['ex'] and p['ex'][0]
        p['langs'] = [names[i] for i in rank if n in have.get(i, ()) and names[i] != lang][:6]
        if not p['langs']:
            p['langs'] = [names[i] for i in sorted(have) if n in have[i]][:6]
        if not p['n']:
            sys.exit(f"нет в PHOIBLE: {p['s']}")
        if lang and not any(p['s'] in x for x in invs.get(index[lang], [])):
            warn += 1
            print(f"звук {p['s']}: {lang} не подтверждён | есть: {', '.join(p['langs'])}")
    # признаки PHOIBLE для сравнения звуков между собой
    seg = {}
    skip = {'ID', 'Name', 'Description', 'SegmentClass', 'tone', 'stress'}
    for x in rows(a.phoible / 'cldf/parameters.csv'):
        k = norm(x['Name']).replace('\u032a', '')
        f = ''.join((v or '0')[0] for c, v in x.items() if c not in skip)
        if k not in seg or x['Name'] == k:
            seg[k] = f
    for p in flat:
        p['f'] = seg[p['s'].replace('\u032a', '')]
    # важность: сколько признаков меняют расклад и какие сильнее всего (из других разделов)
    inf = influence(feats, {f['id']: f['col'] for f in feats})
    secs, first, then = parse_order(feats, sections)
    sections.sort(key=lambda s: secs.index(s['id']))
    sec_of = {f['id']: f['sec'] for f in feats}
    for f in feats:
        x = inf[f['id']]
        strong = sorted((k for k in x if x[k] >= 0.05), key=lambda k: -x[k])
        f['inf'] = len(strong)
        f['sum'] = sum(x.values())
        f['imp'] = f['id'] in then[f['sec']] or any(f['id'] in l for l in first.values())
    big = {f['id'] for f in feats if f['imp']}
    for f in feats:
        x = inf[f['id']]
        f['to'] = sorted((k for k in x if x[k] >= 0.1 and k in big and sec_of[k] not in (f['sec'], 'pismo')), key=lambda k: -x[k])[:3]
    feats.sort(key=lambda f: (secs.index(f['sec']), then[f['sec']].index(f['id']) if f['id'] in then[f['sec']] else 99, -f.pop('sum')))
    # письменности
    scripts = parse_scripts()
    codes_used = sorted(set(wrote.values()))
    for sc in scripts:
        own_rows = [i for i in wrote if wrote[i] == sc['code'] or (sc['code'], wrote[i]) == ('Kore', 'Hang')]
        sc['n'] = len(own_rows)
        lang = sc['ex'][0]
        if lang and wrote.get(index[lang]) != sc['code']:
            warn += 1
            print(f"письмо {sc['id']}: {lang} пишется {wrote.get(index[lang])}")
    print('Письменностей', len(scripts), 'языков с известным письмом', len(wrote), collections.Counter(wrote.values()).most_common(12))
    procs = [dict(zip(('id', 'title', 'about', 'ex'), (*l.split('|')[:3], example(l.split('|')[3])))) for l in lines('processes')]

    out = ROOT / 'site/data'
    out.mkdir(parents=True, exist_ok=True)
    rules = parse_rules(feats)
    cols = {f['id']: f.pop('col') for f in feats}
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    (out / 'features.js').write_text(
        '// Собрано scripts/build_data.py, не править вручную\nwindow.SECTIONS=[\n' + ',\n'.join(map(dump, sections)) +
        '];\nwindow.FEATURES=[\n' + ',\n'.join(map(dump, feats)) +
        f'];\n// языкообразующие признаки по типам языка, в порядке выбора\nwindow.FIRST={dump(first)};\n// [условия, следствие, строгое ли]\nwindow.RULES=[\n' + ',\n'.join(map(dump, rules)) + f'];\n// вес признака и сложность каждого значения\nwindow.HARD={dump(parse_complexity(feats))};\n', encoding='utf-8')
    (out / 'languages.js').write_text(
        '// Собрано scripts/build_data.py, не править вручную\n'
        f'window.LANGS={dump(names)};\nwindow.FAMILIES={dump(fams)};\nwindow.KNOWN={dump(rank)};\n// язык: семья, ветвь, страны\nwindow.INFO={dump(info)};\n'
        f'window.TYPE="{"".join(t or "." for t in typ)}";\n'
        'window.COLS={\n' + ',\n'.join(f'"{k}":"{v}"' for k, v in cols.items()) + '};\n', encoding='utf-8')
    (out / 'phonemes.js').write_text(
        '// Собрано scripts/build_data.py, не править вручную\nwindow.TYPES=[\n' + ',\n'.join(map(dump, types)) +
        '];\nwindow.PROCESSES=[\n' + ',\n'.join(map(dump, procs)) + '];\nwindow.PHONES=[\n' + ',\n'.join(map(dump, groups)) +
        '];\n// язык -> номера звуков, символ = 0x100 + номер\nwindow.INV={\n' +
        ',\n'.join(f'{i}:"' + ''.join(chr(0x100 + n) for n in sorted(h)) + '"' for i, h in sorted(have.items())) + f'}};\n// язык -> его тоны (site/tones.js)\nwindow.TONED={dump(tones)};\n', encoding='utf-8')
    (out / 'scripts.js').write_text(
        '// Собрано scripts/build_data.py, не править вручную\nwindow.SCRIPTS=[\n' + ',\n'.join(map(dump, scripts)) +
        f'];\n// письменности, которые показаны картинками\nwindow.SCRIPTS_MORE={dump(parse_more())};\n// письменность языка: символ = 0x100 + номер в SCODES\nwindow.SCODES={dump(codes_used)};\nwindow.SCR="' +
        ''.join(chr(0x100 + codes_used.index(wrote[i])) if i in wrote else '.' for i in range(len(table))) + '";\n', encoding='utf-8')
    print('Типы:', {t['id']: t['n'] for t in types}, 'без типа', typ.count(None), '| звуков', len(flat), 'инвентарей', len(have))
    nv = sum(len(f['vals']) for f in feats)
    print(f'Признаков {len(feats)} (WALS {len(wids)}, Grambank {len(gids)}, PHOIBLE {sum(f['src'] == 'P' for f in feats)}, письмо {sum(f['src'] == 'S' for f in feats)}), значений {nv}, языков {len(table)}, расхождений в примерах {warn}')


if __name__ == '__main__':
    only_rules() if sys.argv[1:] == ['--rules'] else main()
