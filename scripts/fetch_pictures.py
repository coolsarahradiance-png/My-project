#!/usr/bin/env python3
"""Качает картинки из content/pictures.txt с Викисклада в site/pics и пишет их авторов и лицензии.

    python3 scripts/fetch_pictures.py        (нужны curl и Pillow)

Запросы идут по одному, с паузами: Викисклад просит не спешить. Уже скачанное не перекачивается.
"""
import html, io, json, pathlib, re, subprocess, sys, time, urllib.parse
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PICS, INFO = ROOT / 'site/pics', ROOT / 'content/pictures.json'
FREE = re.compile(r'^(CC0|CC BY|CC-BY|Public domain|PD|Copyrighted free use|Attribution|GFDL|FAL|OFL|No restrictions)', re.I)


def ask(url):
    """(содержимое, 0) или (None, сколько секунд просят подождать)"""
    r = subprocess.run(['curl', '-sSL', '-m', '40', '-A', 'conlang-app-build/1.0', '-D', '/dev/stderr', url], capture_output=True)
    head = r.stderr.decode('latin1')
    if re.findall(r'HTTP/\S+ (\d+)', head)[-1:] == ['200']:
        return r.stdout, 0
    wait = re.findall(r'(?i)retry-after: (\d+)', head)
    return None, int(wait[-1]) + 1 if wait else 10


def curl(url):
    for _ in range(6):
        body, wait = ask(url)
        if body:
            return body
        time.sleep(wait)
    sys.exit(f'не отвечает: {url[:120]}')


def lookup(names, width):
    """имя файла -> сведения; адрес уменьшенной копии – для ширины width"""
    out = {}
    for k in range(0, len(names), 40):
        d = json.loads(curl('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(
            format='json', formatversion=2, action='query', titles='|'.join('File:' + x for x in names[k:k + 40]), prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=width,
            iiextmetadatafilter='LicenseShortName|Artist|LicenseUrl'))))
        back = {n['to']: n['from'] for n in d['query'].get('normalized', [])}
        for p in d['query']['pages']:
            name = back.get(p['title'], p['title'])[5:]
            if 'imageinfo' in p:
                out[name] = p['imageinfo'][0]
            else:
                print('нет файла:', name)
    return out


rows = [l.split('|') for l in (ROOT / 'content/pictures.txt').read_text(encoding='utf-8').splitlines() if l and l[0] != '#']
info = json.loads(INFO.read_text(encoding='utf-8')) if INFO.exists() else {}
need = [r[2] for r in rows if r[2] not in info]
for name, i in lookup(need, 960).items():
    m = {a: re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', b['value']))).strip() for a, b in i.get('extmetadata', {}).items()}
    info[name] = dict(lic=m.get('LicenseShortName', ''), licurl=m.get('LicenseUrl', ''), by=m.get('Artist', '')[:90], page=i['descriptionurl'], thumb=i.get('thumburl') or i['url'])
# Оригиналы сервер отдаёт редко, поэтому у картинок уже 960 точек берём уменьшенную копию
for width in (500, 330):
    small = [n for n, x in info.items() if 'upload.' in x['thumb'] and 'w' not in x]
    for name, i in (lookup(small, width) if small else {}).items():
        info[name]['thumb'] = i.get('thumburl') or i['url']
PICS.mkdir(exist_ok=True)
INFO.write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding='utf-8')
todo, free_at = [], {}
for n, (_, title, name, _) in enumerate(rows):
    x = info.get(name)
    if not x:
        continue
    if not FREE.match(x['lic']):
        print('лицензия не подходит:', title, '|', x['lic'])
        continue
    x.setdefault('file', re.sub(r'\W+', '-', name.rsplit('.', 1)[0].encode('ascii', 'ignore').decode()).strip('-').lower()[:40] or f'pic-{n}')
    if not (PICS / (x['file'] + '.webp')).exists():
        todo.append(x)
while todo:
    # Если адрес просит подождать, пока берём картинки с другого адреса
    x = next((x for x in todo if free_at.get(x['thumb'].split('/')[2], 0) <= time.time()), None)
    if not x:
        print('осталось', len(todo), 'ждём', int(max(free_at.values()) - time.time()), 'с', flush=True)
        time.sleep(max(1, max(free_at.values()) - time.time()))
        continue
    body, wait = ask(x['thumb'])
    if not body:
        free_at[x['thumb'].split('/')[2]] = time.time() + wait
        todo.append(todo.pop(todo.index(x)))
        continue
    im = Image.open(io.BytesIO(body)).convert('RGBA')
    white = Image.new('RGBA', im.size, 'white')
    white.alpha_composite(im)
    im = white.convert('RGB')
    im.thumbnail((900, 900))
    im.save(PICS / (x['file'] + '.webp'), 'WEBP', quality=72, method=6)
    x['w'], x['h'] = im.size
    todo.remove(x)
    INFO.write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding='utf-8')
    time.sleep(1)
print('картинок', len(list(PICS.glob('*.webp'))), sum(f.stat().st_size for f in PICS.glob('*.webp')) // 1000, 'КБ')
