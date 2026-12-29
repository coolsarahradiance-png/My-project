#!/usr/bin/env python3
"""Собирает site/data/*.js из WALS и Grambank (CLDF) и русских текстов в content/.

    python3 scripts/build_data.py --wals ПУТЬ/wals --grambank ПУТЬ/grambank

Проценты считаются здесь же по values.csv, вручную они нигде не записаны.
Скрипт сверяет язык каждого примера с кодировкой в базе и печатает расхождения.
"""
import argparse, collections, csv, json, pathlib, re, sys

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
    for name in ('wals-1', 'wals-2', 'wals-3', 'grambank'):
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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--wals', required=True, type=pathlib.Path)
    ap.add_argument('--grambank', required=True, type=pathlib.Path)
    a = ap.parse_args()
    W, G = a.wals / 'cldf', a.grambank / 'cldf'
    sections, feats = parse()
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
    wn = collections.Counter(l for d in wv.values() for l in d)
    gn = collections.Counter(l for d in gv.values() for l in d)
    best = {}
    for l in sorted(wn, key=lambda l: -wn[l]):
        best.setdefault(wl[l]['Glottocode'], l)
    ru = {}
    for line in (ROOT / 'content/languages.txt').read_text(encoding='utf-8').splitlines():
        if line and line[0] != '#':
            p = line.split('|')
            ru[p[0]] = (p[1] if p[1] != '-' else None, p[2] if len(p) > 2 else None)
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
    byw = {w: i for i, (w, g) in enumerate(table) if w}
    byg = {g: i for i, (w, g) in enumerate(table) if g}
    names = [wl[w]['Name'] if w else gl[g]['Name'] for w, g in table]
    fams = [(wl[w]['Family'] if w else gl[g]['Family_name']) or '' for w, g in table]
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

    warn = 0
    for f in feats:
        d = wv[f['id']] if f['src'] == 'W' else gv[f['id']]
        col = ['.'] * len(table)
        for l, v in d.items():
            col[(byw if f['src'] == 'W' else byg)[l]] = DIGITS[v]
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

    out = ROOT / 'site/data'
    out.mkdir(parents=True, exist_ok=True)
    cols = {f['id']: f.pop('col') for f in feats}
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    (out / 'features.js').write_text(
        '// Собрано scripts/build_data.py, не править вручную\nwindow.SECTIONS=[\n' + ',\n'.join(map(dump, sections)) +
        '];\nwindow.FEATURES=[\n' + ',\n'.join(map(dump, feats)) + '];\n', encoding='utf-8')
    (out / 'languages.js').write_text(
        '// Собрано scripts/build_data.py, не править вручную\n'
        f'window.LANGS={dump(names)};\nwindow.FAMILIES={dump(fams)};\nwindow.KNOWN={dump(rank)};\n'
        'window.COLS={\n' + ',\n'.join(f'"{k}":"{v}"' for k, v in cols.items()) + '};\n', encoding='utf-8')
    nv = sum(len(f['vals']) for f in feats)
    print(f'Признаков {len(feats)} (WALS {len(wids)}, Grambank {len(gids)}), значений {nv}, языков {len(table)}, расхождений в примерах {warn}')


if __name__ == '__main__':
    main()
