"""Собирает courses/zafilail.json из словаря (.xlsx) и учебного плана (.docx).

    python3 tools/import_zafilail.py словарь.xlsx план.docx

Значения берутся из словаря, порядок корней — из плана, формы строятся по правилам
грамматики. Черновики и спорные места в уроки не попадают, см. PENDING.
"""
import json
import re
import sys
from pathlib import Path

import docx
import openpyxl
from docx.table import Table
from docx.text.paragraph import Paragraph

CLS = [('a', 'существительное'), ('i', 'прилагательное'), ('u', 'глагол')]
# Очевидные опечатки исходной таблицы: правится только написание, не смысл.
TYPOS = {
    'животное, существо ез доступа к салатха': 'животное, существо без доступа к салатха',
    'точильныйкамень': 'точильный камень', 'изученнный': 'изученный',
    'сушеное': 'сушёный', 'относящееся к салатха': 'относящийся к салатха',
    'съедобное': 'съедобный', 'черный': 'чёрный', 'далекий, нежный': 'далёкий, нежный',
    'счетное': 'счётный', 'приземленный': 'приземлённый', 'долг(обязательство)': 'долг (обязательство)',
}


def clean(v):
    if v is False:  # Excel превратил слово «ложь» в логическое значение
        return 'ложь'
    s = re.sub(r'\s+', ' ', str(v)).strip()
    s = TYPOS.get(s, s)
    return re.sub(r'(?<=[а-яё])\((?=понятие|символ|порядок)', ' (', s)


def form(root, v):
    return v.join(root.split('-')) + v


def short(t):
    """Первое значение без пояснений в скобках: «человек/люди» → «человек»."""
    return re.split(r'[,/]', re.sub(r'\([^)]*\)', '', t))[0].strip()


def read_dictionary(path):
    out = {}
    for row in openpyxl.load_workbook(path, data_only=True)['Словарь'].iter_rows(min_row=2, values_only=True):
        if row[0]:
            out.setdefault(row[0].strip(), []).append([clean(c) for c in row[1:4]])
    return out


def read_plan(path):
    weeks, n = {}, None
    d = docx.Document(path)
    for el in d.element.body.iterchildren():
        if el.tag.endswith('}p'):
            m = re.match(r'Неделя (\d+)\. (.*)', Paragraph(el, d).text)
            if m:
                n = int(m[1])
                weeks[n] = {'title': m[2], 'roots': []}
        elif el.tag.endswith('}tbl') and n:
            rows = [[c.text.strip() for c in r.cells] for r in Table(el, d).rows]
            if rows[0][0] == 'Корень':
                weeks[n]['roots'] += [r[0] for r in rows[1:]]
    return weeks


# --- Формы для тренировки: (образец перевода, класс корня, как построить) ---

def one(c):  # односогласная приставка копирует гласную класса
    return lambda root, v: (c + v + form(root, v), c + v + form(root, v)[:-1])


def evid(p):  # эвиденциал не влияет на гармонию
    return lambda root, v: (p + form(root, v), None)


def two(c1, c2, first):  # период: встроенная гласная + гласная класса
    def make(root, v):
        cons = [c1, c2, *root.split('-')]
        full = ''.join(c + (first if i % 2 == 0 else v) for i, c in enumerate(cons))
        return full[:-1], full  # пять согласных: в речи последняя гласная опускается
    return make


def noun(make):  # от глагола образуется имя: гласная класса a
    return lambda root, _: make(root, 'a')


def suf(c):  # ×V-CV продолжает последнюю гласную
    return lambda root, v: (form(root, v) + v + c + v, None)


def aff(w, t, kind='приставка'):
    return {'w': w, 't': t, 'cls': kind, 'aff': True}


def word(w, t, note=None):
    return {'w': w, 't': t, **({'note': note} if note else {})}


def ask(s, t, altT=(), altS=()):
    return {'s': s, 't': t, **({'altT': list(altT)} if altT else {}), **({'altS': list(altS)} if altS else {})}


SEE = ask('sawala θuluju laɹala', 'Человек видит воду', ['Воду видит человек'])
YOU = ask('fa θuluju sa', 'Я вижу тебя', ['Тебя вижу я', 'Я тебя вижу'])
GO = ask('rawala ruwulu laɹala', 'Человек идёт по пути', ['По пути идёт человек'])
WHO = ask('sawala θuluju ʃaraða?', 'Кто видит воду?', ['Воду видит кто?'])
DOES = ask('sawala θuluju laɹala ha?', 'Видит ли человек воду?', ['Человек видит воду?'])
WHOGO = ask('rawala ruwulu ʃaraða?', 'Кто идёт по пути?')
DOESGO = ask('rawala ruwulu laɹala ha?', 'Идёт ли человек по пути?', ['Человек идёт по пути?'])
WILL = ask('rawala θuruwulu laɹala', 'Человек пойдёт по пути', altS=['rawala θuruwul laɹala'])


# Фразы, составленные по грамматике и утверждённые автором языка.
PHRASES = {
    3: [ask('falaza fuluzu laɹala', 'Человек ест еду', ['Еду ест человек']),
        ask('sawala suwulu fa', 'Ты пьёшь воду', ['Воду пьёшь ты']),
        ask('haɹaza θuluju sa', 'Я вижу луну', ['Луну вижу я']),
        ask('zaɹaθa θuluju za', 'Мы видим звезду', ['Звезду видим мы']),
        ask('haʒala θuluju ða', 'Они видят огонь', ['Огонь видят они']),
        ask('hiʒili sawala suwulu sa', 'Я пью горячую воду', ['Горячую воду пью я']),
        ask('ziwiθi haɹaza θuluju laɹala', 'Человек видит белую луну', ['Белую луну видит человек']),
        ask('ziɹiθi zaɹaθa θuluju za', 'Мы видим яркую звезду', ['Яркую звезду видим мы']),
        ask('phiθiri falaza fuluzu ða', 'Они едят горячую еду', ['Горячую еду едят они'], ['hiʒili falaza fuluzu ða'])],
    4: [ask('haɹaða θuluju ʃaraða?', 'Кто видит пещеру?', ['Пещеру видит кто?']),
        ask('zaθakxa θuluju fa?', 'Что ты видишь?', ['Что видишь ты?']),
        ask('falaza fuluzu fa ha?', 'Ты ешь еду?', ['Еду ешь ты?'])],
    5: [ask('sawala husuwulu sa', 'Я не пью воду', ['Воду не пью я'], ['sawala husuwul sa']),
        ask('ʃawara ɭ˔ufuzuʒu laɹala', 'Человек взял камень', ['Камень взял человек'], ['ʃawara ɭ˔ufuzuʒ laɹala']),
        ask('jaɹaθa θuθuluju wa', 'Вы увидите дом', ['Дом увидите вы'], ['jaɹaθa θuθuluj wa']),
        ask('riθiphi ʃawara fuzuʒu fa', 'Ты берёшь холодный камень', ['Холодный камень берёшь ты'])],
    6: [ask('lahaɹaða falaza fuluzu laɹala', 'В пещере человек ест еду', ['Человек ест еду в пещере'])],
    7: [ask('thiziʃi jaɹaθa θuluju sa', 'Я вижу большой дом', ['Большой дом вижу я']),
        ask('ðiziθi rawala wuzulu laɹala', 'Человек ищет новый путь', ['Новый путь ищет человек']),
        ask('θiʃi laɹala luruthu sa', 'Я понимаю этого человека', ['Этого человека понимаю я']),
        ask('saʃa zaɹaθa θuluju za', 'Мы видим много звёзд', ['Много звёзд видим мы'])],
    8: [ask('θaʒafa hawaʃa θuluju sa', 'Сегодня я вижу небо', ['Я вижу небо сегодня', 'Я сегодня вижу небо', 'Сегодня небо вижу я']),
        ask('ðalawa jaɹaθa ɭ˔uθuluju za', 'Вчера мы видели дом', ['Мы видели дом вчера', 'Мы вчера видели дом', 'Вчера дом видели мы'], ['ðalawa jaɹaθa ɭ˔uθuluj za']),
        ask('walaða haʒala θuθuluju ða', 'Завтра они увидят огонь', ['Они увидят огонь завтра', 'Они завтра увидят огонь', 'Завтра огонь увидят они'], ['walaða haʒala θuθuluj ða'])],
    9: [ask('sawala txusuwulu θa', 'Он снова пьёт воду', ['Она снова пьёт воду', 'Оно снова пьёт воду', 'Снова он пьёт воду'], ['sawala txusuwul θa']),
        ask('falaza txufuluzu wa', 'Вы снова едите еду', ['Снова вы едите еду'], ['falaza txufuluz wa'])],
    10: [ask('haʒala ɹaθuluju sa', 'Я сам вижу огонь', ['Я сама вижу огонь', 'Я вижу огонь сам', 'Я вижу огонь сама']),
         ask('sawala ɹuwuzulu ða', 'Говорят, они ищут воду', ['Говорят, что они ищут воду']),
         ask('haɹaða ɹiluzuwu laɹala', 'Судя по всему, человек находит пещеру', ['Человек, судя по всему, находит пещеру'])],
    11: [ask('sawalaaza θulujuusu laɹalaaza', 'Человек видит воду', ['Воду видит человек']) | {'note': 'книжная речь'}],
    13: [ask('thiziʃiili jaɹaθa θuluju za', 'Мы видим дом побольше', ['Мы видим больший дом', 'Мы видим более большой дом']),
         ask('ðahaɹaða thiziʃiili jaɹaθa θuluju sa', 'Я вижу дом больше пещеры', ['Я вижу дом больше, чем пещера', 'Я вижу дом, больший чем пещера'])],
    14: [ask('falaza fuluzuuthu ða', 'Они ещё едят еду', ['Они ещё едят']),
         ask('jaɹaθa luzuwuuðu za', 'Мы только что нашли дом', ['Только что мы нашли дом']),
         ask('sawala suwuluuhu laɹala', 'Человек уже выпил воду', ['Воду уже выпил человек', 'Человек выпил уже воду']),
         ask('falaza fuluzuuhu ða', 'Они уже съели еду', ['Еду уже съели они'])],
    15: [ask('sawala fuluhu sa zaθa ðuʒulu sa', 'Я хочу воды, потому что хочу пить', ['Я хочу воду, потому что хочу пить', 'Я хочу воды, потому что я хочу пить', 'Я хочу воды, потому что жажду']),
         ask('luruthu sa θasa sawala fuluhu fa', 'Я понимаю, что ты хочешь воды', ['Я понимаю, что ты хочешь воду'])],
}


def g(h, p, *ex):
    return {'h': h, 'p': p, **({'ex': [list(e) for e in ex]} if ex else {})}


PENDING = 'Ждёт решения'
WEEK = {
    1: dict(guide=[
        g('Гласная задаёт часть речи', 'Корень — ровно три согласных. Гласная между ними выбирает класс: a — существительное, i — прилагательное, u — глагол.',
          ['sawala', 'вода'], ['siwili', 'жидкий'], ['suwulu', 'течь']),
        g('Короткая фраза', 'Сначала глагол, потом тот, кто действует. Прилагательное стоит перед существительным.', ['suwulu sawala', 'Вода течёт'], ['hiʒili sawala', 'Горячая вода']),
        g('Звуки', 'Парами: θ глухой и ð звонкий, ʃ глухой и ʒ звонкий, s и z. ph, th, kh — одна согласная каждая.'),
        g('Ударение', 'Восходящий тон на первом слоге, а в длинных словах ещё и на четвёртом. С приставкой ударение сдвигается на второй и пятый.')]),
    2: dict(guide=[
        g('Гармония', 'В слове без приставок все гласные одинаковы: их задаёт класс.', ['laɹala', 'человек'], ['zaɹaθa', 'звезда']),
        g('ɹ — «перевёрнутая r»', 'Это звонкий звук, не «х». Проверка: положи руку на горло, оно должно дрожать. Начни с «гхх» с включённым голосом и сужай щель.'),
        g('Щелчки px, tx, kx', 'Сначала отдельно, потом в слогах с a, i, u, потом в словах.'),
        g('ɭ˔', 'Глухой ретрофлексный звук. Приготовь язык как для «ш», загни кончик назад и дуй воздух по бокам языка.')]),
    3: dict(guide=[
        g('Порядок слов', 'Объект, глагол, субъект. Падежей нет: роль слова видна только по месту.', ['sawala θuluju laɹala', 'Человек видит воду'], ['fa θuluju sa', 'Я вижу тебя']),
        g('Местоимения', 'Во множественном числе согласная озвончается: sa — za, θa — ða. Пара fa — wa приблизительна.'),
        g('Признак перед предметом', 'Прилагательное стоит перед своим существительным.', ['hiʒili sawala suwulu sa', 'Я пью горячую воду'])],
        name='Кто кого',
        words=[word('sa', 'я'), word('za', 'мы'), word('fa', 'ты'), word('wa', 'вы'), word('θa', 'он, она, оно', 'Как ответ на вопрос θa значит «да».'), word('ða', 'они')],
        sentences=[SEE, YOU, GO]),
    4: dict(guide=[
        g('Вопросительное слово', 'Встаёт на место того, о чём спрашивают. Порядок слов не меняется.', ['sawala θuluju ʃaraða?', 'Кто видит воду?']),
        g('Общий вопрос', 'В конце ставится частица ha.', ['sawala θuluju laɹala ha?', 'Видит ли человек воду?']),
        g('Да и нет', 'θa — да, ʃi — нет. Те же слова значат «он, она, оно» и «или»: различает место в предложении.')],
        name='Вопросы',
        words=[word('ʃaraða', 'кто'), word('zaθakxa', 'что'), word('ha', 'вопросительная частица', 'Стоит в самом конце вопроса.'), word('ʃi', 'нет, или', 'Отдельно — «нет», между словами — «или».')],
        sentences=[WHO, DOES, WHOGO, DOESGO, SEE, *PHRASES[4]]),
    5: dict(guide=[
        g('Приставка и гласная', 'Односогласная приставка берёт гласную класса, и та заполняет всё слово.', ['huθuluju', 'не видит'], ['ɭ˔uθuluju', 'видел'], ['θuθuluju', 'увидит']),
        g('В речи', 'Последняя гласная может опускаться. Приложение принимает оба варианта.')],
        name='Не, было, будет',
        words=[aff('h-', 'не'), aff('ɭ˔-', 'прошедшее время'), aff('θ-', 'будущее время')],
        drill=[('не {}', 2, one('h')), ('{}: прошедшее', 2, one('ɭ˔')), ('{}: будущее', 2, one('θ'))], sentences=[WILL, GO, *PHRASES[5]]),
    6: dict(guide=[
        g('Где, куда, откуда', 'Приставки места ставятся на существительное.', ['lasawala', 'в воде']),
        g('Вопросы', 'Каждое вопросительное слово — корень с тремя формами.', ['lawaða, liwiði, luwuðu', 'где, находящийся где, быть где']),
        g('ɹ- только на существительных', 'Направление «к» отмечают на том, к чему идут. На глаголе ɹu- всегда значит «говорят, что».', ['ɹajaɹaθa ruwulu za', 'Мы идём к дому'])],
        name='Где и куда',
        words=[aff('l-', 'в, на, у'), aff('ð-', 'от, из'), aff('ɹ-', 'к, в сторону'), word('lawaða', 'где'), word('θawaɹa', 'когда'), word('raθaha', 'почему'), word('saʃala', 'как')],
        drill=[('в, на, у + {}', 0, one('l')), ('от, из + {}', 0, one('ð')), ('к + {}', 0, one('ɹ'))], sentences=PHRASES[6]),
    7: dict(guide=[
        g('Служебные слова', 'Стоят отдельно и не меняются.'),
        g('Ни один', 'ʃizi уже отрицает, поэтому h- на глаголе не нужна.', ['wuhulu ʃizi laɹala', 'Ни один человек не спит']),
        g('ði', 'Показывает связь без союза.')],
        name='Этот, тот, все',
        words=[word('θiʃi', 'этот'), word('ʃiθi', 'тот'), word('ziθi', 'такой'), word('saza', 'все, каждый'), word('ziʃi', 'некоторые'), word('ʃizi', 'ни один'), word('saʃa', 'много'), word('ʃisi', 'мало')],
        more=('Союзы', [word('θi', 'и'), word('zi', 'но, однако, а'), word('ði', 'показатель бессоюзной связи')])),
    8: dict(guide=[g('Время суток и года', 'Новой грамматики нет. Слова времени пригодятся в начале предложения: там стоят обстоятельства. Приставка им не нужна.', ['θaʒafa hawaʃa θuluju sa', 'Сегодня я вижу небо']),
        g('Никогда', 'θaʃara тоже отрицает само, без h-.', ['θaʃara wuhulu θa', 'Он никогда не спит'])]),
    9: dict(guide=[
        g('Сильно и снова', 'Правило то же: приставка копирует гласную класса.', ['pxusuwulu', 'течь сильно'], ['txusuwulu', 'течь снова']),
        g('ɭ˔- и θ- на именах', 'На существительных и прилагательных они значат «старший, бывший» и «младший, будущий».'),
        g('Цвета', 'Четыре цвета получили свои корни. Чёрный и белый — уже знакомые корни тьмы и света.', ['θawaza', 'чёрный, тьма'], ['zawaθa', 'белый, свет'])],
        name='Сильно и снова', words=[aff('px-', 'очень, сильно'), aff('tx-', 'снова, повторно')],
        drill=[('сильно {}', 2, one('px')), ('снова {}', 2, one('tx'))],
        more=('Цвета', [word('zaphara', 'маджента', 'Почти созвучно с ʒaphara.'), word('ʃaphawa', 'циан'), word('saphaθa', 'жёлтый'), word('ʒaphara', 'фиолетовый', 'Почти созвучно с zaphara.')])),
    10: dict(guide=[
        g('Откуда ты это знаешь', 'Эвиденциальная приставка называет источник. Её гласная постоянна и на слово не влияет.', ['ɹaθuluju', 'видел сам'])],
        name='Откуда я знаю', words=[aff('ɹa-', 'я видел сам'), aff('ɹi-', 'я вывел логически'), aff('ɹu-', 'говорят, что')],
        drill=[('{}: я видел сам', 2, evid('ɹa')), ('{}: я так заключаю', 2, evid('ɹi')), ('{}: так говорят', 2, evid('ɹu'))]),
    11: dict(guide=[
        g('Книжная речь', 'В письме каждое слово получает суффикс своего класса. × — лёгкое гортанное смыкание, на письме видна удвоенная гласная.', ['sawalaaza', 'вода'], ['suwuluusu', 'течь'], ['siwiliiθi', 'жидкий']),
        g('Ударение', 'На первой гласной корня и первой гласной суффикса.')],
        name='Суффиксы класса', words=[aff('-×V-zV', 'маркер имени', 'суффикс'), aff('-×V-sV', 'маркер действия', 'суффикс'), aff('-×V-θV', 'маркер качества', 'суффикс')],
        drill=[('{}, книжная форма', 0, suf('z')), ('{}, книжная форма', 1, suf('θ')), ('{}, книжная форма', 2, suf('s'))],
        sentences=[ask('rawalaaza ruwuluusu laɹalaaza', 'Человек идёт по пути', ['По пути идёт человек']) | {'note': 'книжная речь'}]),
    12: dict(guide=[
        g('Разделитель', '-ʒV отделяет друг от друга объект, глагол и субъект.', ['sawalaaʒa', 'вода + граница группы']),
        g('Переходность', '-kxV показывает, что действие направлено на объект.', ['sawalaakxa', 'вода как цель действия'])],
        name='Границы групп', words=[aff('-×V-ʒV', 'разделитель групп', 'суффикс'), aff('-×V-kxV', 'действие направлено на объект', 'суффикс')],
        drill=[('{} + граница группы', 0, suf('ʒ')), ('{} как цель действия', 0, suf('kx'))]),
    13: dict(guide=[
        g('Более и менее', 'Суффиксы сравнения ставятся на прилагательное.', ['siwiliili', 'более жидкий'], ['siwiliiɹi', 'менее жидкий']),
        g('Больше, чем что', 'То, с чем сравнивают, берёт приставку ð- «от» и стоит перед прилагательным: «от пещеры больший дом».', ['ðahaɹaða thiziʃiili jaɹaθa', 'дом больше пещеры']),
        g('Чей', '-rV показывает принадлежность. Владелец стоит перед тем, чем владеет, как и прилагательное.', ['sawalaara', 'принадлежащий воде'], ['laɹalaara jaɹaθa', 'дом человека']),
        g('Мой, твой', 'Местоимения берут тот же суффикс.', ['saara jaɹaθa', 'мой дом'], ['faara salaθa', 'твоё имя'])],
        name='Более и менее', words=[aff('-×V-lV', 'более, чем', 'суффикс'), aff('-×V-ɹV', 'менее, чем', 'суффикс'), aff('-×V-rV', 'принадлежность', 'суффикс')],
        drill=[('более {}', 1, suf('l')), ('менее {}', 1, suf('ɹ')), ('принадлежность: {}', 0, suf('r'))]),
    14: dict(guide=[g('Ещё, уже, только что', 'Суффикс ставится на глагол и продолжает его гласную. -hV значит, что действие уже завершено.', ['suwuluuthu', 'ещё пьёт'], ['suwuluuhu', 'уже выпил'], ['suwuluuðu', 'только что пил'])],
             name='Ещё и уже', words=[aff('-×V-thV', 'ещё, продолжается', 'суффикс'), aff('-×V-hV', 'уже, завершено', 'суффикс'), aff('-×V-ðV', 'только что', 'суффикс')],
             drill=[('ещё + {}', 2, suf('th')), ('уже + {}', 2, suf('h')), ('только что + {}', 2, suf('ð'))]),
    15: dict(guide=[
        g('Сначала главное', 'Придаточное стоит после главного, а союз открывает придаточное.', ['sawala θuluju laɹala zaθa rawala ruwulu laɹala', 'Человек видит воду, потому что человек идёт по пути']),
        g('Только и именно', 'ʃaʃa и zaza стоят сразу после слова, которое выделяют.', ['sawala ʃaʃa suwulu sa', 'Я пью только воду'], ['sawala suwulu sa ʃaʃa', 'Только я пью воду'])],
        name='Союзы и частицы',
        words=[word('θasa', 'что (союз)'), word('ʃifi', 'чтобы'), word('zaθa', 'потому что'), word('ʃaθa', 'хотя'), word('sisi', 'если'), word('zaza', 'именно, как раз'), word('ʃaʃa', 'только, лишь')],
        sentences=[ask('sawala θuluju laɹala zaθa rawala ruwulu laɹala', 'Человек видит воду, потому что человек идёт по пути',
                       ['Воду видит человек, потому что по пути идёт человек', 'Человек видит воду, потому что по пути идёт человек'])]),
    16: dict(guide=[
        g('Счёт шестёрками', 'Свои корни есть только у чисел от 0 до 6. Шесть — это ещё и «цикл».', ['tharakxa', 'шесть, цикл']),
        g('Составные числа', 'Сначала единицы, потом шестёрки, потом тридцатишестёрки. Разряды связывает суффикс -×V-fV.', ['zaɹawaafa sahafa', '8: две единицы и одна шестёрка'], ['ʃafahaafa zaɹawa', '12: ноль единиц и две шестёрки']),
        g('Сколько чего', 'Число стоит перед существительным, как «много» и «мало». Само существительное не меняется.', ['zaɹawa ʃawara', 'два камня']),
        g('Семь', 'Одна единица и одна шестёрка.', ['sahafaafa sahafa', '7'])],
        name='Числа от 0 до 6',
        words=[word('ʃafaha', 'ноль', 'Дословно «отсутствие».'), word('sahafa', 'один'), word('zaɹawa', 'два', 'Чуть меньше половины цикла.'), word('fawala', 'три', 'Половина цикла.'), word('ðarafa', 'четыре', 'Чуть больше половины цикла.'), word('hawara', 'пять', 'Почти цикл.'), word('tharakxa', 'шесть', 'И «цикл».')],
        numbers=[7, 8, 9, 10, 11, 12, 14, 15, 18, 20, 24, 35]),
    17: dict(guide=[
        g('Приветствие', 'Оно признаёт присутствие собеседника и то, что он свой. Дословно «тебя вижу я», с приставкой очевидца ɹa-.', ['fa ɹaθuluju sa', 'здравствуй']),
        g('Долг', '«Спасибо» и «извини» построены на одном корне ð-r-θ. Благодарность: долг признан. Извинение: долг ещё не погашен.', ['fa ðuruθu sa', 'спасибо'], ['ðuruθuuthu', 'извини']),
        g('Просьба', 'Условная приставка на глаголе и частица ha в конце.', ['falaza θafufawus fa ha?', 'Не мог бы ты дать еды?'])],
        name='Вежливость',
        words=[word('fa ɹaθuluju sa', 'здравствуй', 'Дословно «тебя вижу я».'), word('fa ðuruθu sa', 'спасибо', 'Дословно «тебе в долгу я».'),
               {**word('ðuruθuuthu', 'извини', 'Дословно «ещё должен».'), 'alt': ['ðuruθuuth', 'ðuruθuth']}],
        sentences=[ask('falaza θafufawus fa ha?', 'Не мог бы ты дать еды?', ['Ты не мог бы дать еды?'], ['falaza θafufawusa fa ha?'])]),
    18: dict(guide=[g('Повторение', 'Новой грамматики нет. Вернись к правилам недель 9–15, если что-то забылось.')]),
    19: dict(guide=[
        g('Период гласных', 'Двусогласная приставка несёт свою гласную. Дальше она чередуется с гласной класса до конца слова.', ['θafusawul', 'θa-fu-sa-wu-l: если бы тёк']),
        g('Элизия', 'Согласных пять, поэтому в речи последняя гласная опускается. В письме и песне она остаётся.'),
        g('Самоназвание', 'ʒ-f + l-ɹ-l. Это исключение: у обычных существительных гласная класса a.', ['ʒafilaɹil', 'наш человек'])],
        name='Если бы, свой, чужой', practice='j-ɹ-θ θ-s-r kh-w-θ f-l-z r-w-l',
        words=[aff('θ-f (a)', 'если бы, условно'), aff('ʒ-f (a)', 'свой, сделать своим'), aff('f-ʒ (a)', 'чужой, поработить'), word('ʒafilaɹil', 'наш человек (самоназвание)')],
        drill=[('если бы: {}', 2, two('θ', 'f', 'a')), ('свой + {}', 0, two('ʒ', 'f', 'a')), ('чужой + {}', 0, two('f', 'ʒ', 'a'))]),
    20: dict(guide=[g('Чем и заставить', 'Период строится так же: встроенная гласная, затем гласная класса.', ['ʃirusiwul', 'течь с помощью чего-то'], ['fawusawul', 'заставить течь']),
                    g('Во фразе', 'ʃ-r можно поставить и на сам инструмент. С f-w тот, кого заставляют, занимает место объекта.', ['θasara fawuraθuw phazasa', 'Мастер заставляет ученика работать'])],
             name='С помощью и заставить', words=[aff('ʃ-r (i)', 'с помощью, через'), aff('f-w (a)', 'заставить сделать')],
             drill=[('{} с помощью чего-то', 2, two('ʃ', 'r', 'i')), ('заставить: {}', 2, two('f', 'w', 'a'))]),
    21: dict(guide=[g('Подвергаться, мочь, нельзя', 'У запрета встроенная гласная u, поэтому глагол звучит на одной гласной.', ['θisusiwul', 'пассив от «течь»'], ['sihusiwul', 'мочь течь'], ['kxuhusuwul', 'нельзя течь'])],
             name='Мочь и нельзя', words=[aff('θ-s (i)', 'подвергаться действию'), aff('s-h (i)', 'мочь, быть способным'), aff('kx-h (u)', 'нельзя, невозможно')],
             drill=[('пассив: {}', 2, two('θ', 's', 'i')), ('мочь: {}', 2, two('s', 'h', 'i')), ('нельзя: {}', 2, two('kx', 'h', 'u'))]),
    22: dict(guide=[g('Перестановка меняет смысл', 'Поменяй две согласные местами, и приставка станет противоположной. Гласная остаётся.', ['z-θ (a)', 'благоприятный'], ['θ-z (a)', 'неблагоприятный'])],
             name='Чистый и осквернённый',
             words=[aff('z-θ (a)', 'благоприятный'), aff('θ-z (a)', 'неблагоприятный'), aff('ʃ-ð (i)', 'ритуально чистый'), aff('ð-ʃ (i)', 'осквернённый'), aff('kh-ʃ (u)', 'явный'), aff('ʃ-kh (u)', 'скрытый')],
             drill=[('благоприятный + {}', 0, two('z', 'θ', 'a')), ('неблагоприятный + {}', 0, two('θ', 'z', 'a')), ('чистый + {}', 0, two('ʃ', 'ð', 'i')), ('осквернённый + {}', 0, two('ð', 'ʃ', 'i'))],
             more=('Живой и безжизненный', [aff('tx-r (a)', 'благословенный'), aff('r-tx (a)', 'проклятый'), aff('ph-ʒ (i)', 'целостный'), aff('ʒ-ph (i)', 'ущербный'), aff('kx-w (u)', 'живой (салатха)'), aff('w-kx (u)', 'безжизненный')],
                   [('благословенный + {}', 0, two('tx', 'r', 'a')), ('проклятый + {}', 0, two('r', 'tx', 'a')), ('живой + {}', 0, two('kx', 'w', 'u')), ('безжизненный + {}', 0, two('w', 'kx', 'u'))])),
    23: dict(guide=[g('Верх и низ', 'Та же перестановка, теперь для пространства. Слово с такой приставкой называет место и стоит в начале фразы.')], name='Стороны', practice='j-ɹ-θ kh-ʃ-r h-ɹ-ð ʃ-l-h ʃ-w-r',
             words=[aff('w-r (a)', 'верх'), aff('r-w (a)', 'низ'), aff('z-ʃ (i)', 'право'), aff('ʃ-z (i)', 'лево'), aff('ph-l (u)', 'перед'), aff('l-ph (u)', 'зад')],
             drill=[('верх + {}', 0, two('w', 'r', 'a')), ('низ + {}', 0, two('r', 'w', 'a')), ('право + {}', 0, two('z', 'ʃ', 'i')), ('лево + {}', 0, two('ʃ', 'z', 'i'))]),
    24: dict(guide=[g('Новые слова из корня', 'Словообразовательные приставки. Гласная у каждой своя.'),
                    g('Какая гласная', 'Её выбирает готовое слово, а не исходный корень. Деятель, инструмент и место — существительные, значит a. Действие получает u, признак — i.')],
             name='Кто, чем, где', practice='f-l-z ð-r-kh ph-θ-kx w-ʒ-kx ph-ʒ-kx', words=[aff('kh-s (i)', 'деятель: тот, кто делает X'), aff('s-kh (i)', 'инструмент: то, чем делают X'), aff('ph-h (u)', 'место, где происходит X'), aff('px-θ (a)', 'процесс делания X'), aff('θ-px (a)', 'продукт, результат X')],
             drill=[('деятель: {}', 2, noun(two('kh', 's', 'i'))), ('инструмент: {}', 2, noun(two('s', 'kh', 'i'))), ('место: {}', 2, noun(two('ph', 'h', 'u'))), ('продукт: {}', 2, noun(two('θ', 'px', 'a')))]),
    25: dict(guide=[g('Размер и количество', 'Маленький или огромный X, крупица X, X как единое целое.')],
             name='Большое и крошечное', practice='ʃ-w-r ʃ-l-h h-ʒ-l kh-θ-ʃ r-kh-ʃ', words=[aff('tx-s (a)', 'маленький экземпляр X'), aff('s-tx (a)', 'огромный экземпляр X'), aff('th-ð (a)', 'X как единый корпус'), aff('ð-th (a)', 'крупица, малая доля X')],
             drill=[('маленький + {}', 0, two('tx', 's', 'a')), ('огромный + {}', 0, two('s', 'tx', 'a')), ('крупица + {}', 0, two('ð', 'th', 'a'))],
             more=('Сущность и причина', [aff('h-θ (i)', 'сущность X, X-ность'), aff('θ-th (i)', 'качество, свойство X'), aff('px-kh (u)', 'способ, как совершается X'), aff('h-ph (u)', 'собрание, запас X'), aff('f-ð (a)', 'объект действия X'), aff('ð-f (a)', 'причина, источник X'), aff('w-th (i)', 'делает X постоянно, как ремесло'), aff('th-w (i)', 'один случай X')],
                   [('способ: {}', 2, noun(two('px', 'kh', 'u'))), ('причина: {}', 2, noun(two('ð', 'f', 'a'))), ('один случай: {}', 2, noun(two('th', 'w', 'i')))])),
    26: dict(guide=[g('Как протекает действие', 'Десять приставок для глагола: начать, прекратить, попытаться, довести до конца.')],
             name='Себе и друг другу', practice='θ-l-j f-w-s z-l-θ f-l-z f-h-ʃ', words=[aff('f-s (a)', 'делать X над собой'), aff('s-f (a)', 'делать X друг другу'), aff('w-ʃ (i)', 'начинать X'), aff('ʃ-w (i)', 'прекращать X'), aff('px-z (a)', 'пытаться сделать X')],
             drill=[('над собой: {}', 2, two('f', 's', 'a')), ('друг другу: {}', 2, two('s', 'f', 'a')), ('начать: {}', 2, two('w', 'ʃ', 'i')), ('прекратить: {}', 2, two('ʃ', 'w', 'i'))],
             more=('Желать и избегать', [aff('z-px (a)', 'довести X до конца'), aff('th-kx (u)', 'стремиться к X'), aff('kx-th (u)', 'избегать X'), aff('kh-θ (i)', 'делать X привычно'), aff('θ-kh (i)', 'сделать X один раз')],
                   [('довести до конца: {}', 2, two('z', 'px', 'a')), ('стремиться: {}', 2, two('th', 'kx', 'u')), ('избегать: {}', 2, two('kx', 'th', 'u'))])),
    27: dict(guide=[
        g('Две приставки', 'Сначала грамматическая, затем лексическая, затем корень. По слогам допустимо 2+2, 2+1, 1+1 и 1+2.'),
        g('Разбор', 'ʃ-r + h + r-w-l: ʃi-ru-hi-ru-wi-l.', ['ʃiruhiruwil', 'не идёт с помощью чего-то']),
        g('Кто задаёт гласные', 'Период задаёт первая приставка. После односогласной все гласные одинаковы, даже если у второй приставки была своя.', ['θuwuʃuruθuw', 'начнёт работать'], ['θafuharuwal', 'не пошёл бы'])]),
    28: dict(guide=[
        g('Книжная речь', 'Суффиксы обязательны, все гласные сохраняются, -ʒV отделяет группы.'),
        g('Устная речь', 'Суффиксы опускаются, роли передаёт интонация, работает элизия.'),
        g('Речь к рабам', 'Два-три слова без суффиксов. Без них нельзя выразить сложную мысль, и это сделано намеренно.')]),
}


def split(items, size=3):
    n = -(-len(items) // size)
    q, r = divmod(len(items), n)
    out, i = [], 0
    for k in range(n):
        step = q + (k < r)
        out.append(items[i:i + step])
        i += step
    return out


def triad(r, meanings, note=None):
    return [{'w': form(r, v), 't': t, 'root': r, 'cls': cls, **({'note': note} if note and v == 'a' else {})}
            for (v, cls), t in zip(CLS, meanings)]


def drills(spec, roots, dic):
    out = []
    for tpl, ci, make in spec:
        seen = set()
        for r in roots:
            base = short(dic[r][0][ci])
            if base in seen or len(seen) == 5:
                continue
            seen.add(base)
            w, alt = make(r, CLS[ci][0])
            out.append({'w': w, 't': tpl.format(base), 'root': r, 'base': form(r, CLS[ci][0]), **({'alt': [alt]} if alt else {})})
    return out


def number(n, digits):  # единицы, затем шестёрки, связка -×V-fV
    ones, sixes = digits[n % 6], digits[n // 6]
    return {'w': f'{ones}afa {sixes}', 't': str(n), 'base': ones}


SPACE = re.compile(r'\s*\|\s*')


def compile_word(tok, dic):
    """Разбор «h+s-w-l.u» → (варианты написания, что нужно знать, чтобы прочесть слово)."""
    tail = '?' if tok.endswith('?') else ''
    tok = tok.rstrip('?')
    if '.' not in tok:  # готовое слово, возможно с суффиксом: sa~r → saara
        base, *sufs = tok.split('~')
        v = base[-1]
        return [base + ''.join(v + c + v for c in sufs) + tail], [base, *(f'-×V-{c}V' for c in sufs)]
    head, _, ev_rest = tok.rpartition('!')
    *prefs, stem = ev_rest.split('+')
    stem, *sufs = stem.split('~')
    root, v = stem.split('.')
    assert root in dic, tok
    ci = [c for c, _ in CLS].index(v)
    need = [root, *([head + '-'] if head else []), *(f'-×V-{c}V' for c in sufs)]
    # Слова с тем же первым значением и того же класса в переводе неразличимы: верны оба.
    twins = [root] + [r for r, m in dic.items() if r != root and short(m[0][ci]) == short(dic[root][0][ci])]
    cons, first = [], None
    for p in prefs:
        two_cons, _, own = p.partition('/')
        cons += two_cons.split('-')
        need.append(f'{two_cons} ({own})' if own else f'{p}-')
        first = first or own or v  # период задаёт первая приставка
    out = []
    for r in twins:
        letters = cons + r.split('-')
        full = ''.join(c + ((first or v) if i % 2 == 0 else v) for i, c in enumerate(letters))
        if sufs:
            out.append(full + ''.join(v + c + v for c in sufs))
        elif len(letters) >= 5:
            out += [full[:-1], full]
        else:
            out += [full, full[:-1]] if prefs else [full]
    return [head + w + tail for w in out], need


def read_phrases(dic):
    weeks, n = {}, None
    for line in (Path(__file__).parent / 'zafilail_phrases.txt').read_text().splitlines():
        if re.match(r'# \d+$', line):
            n = int(line[2:])
        elif n and line:
            spec, t, alt, extra = (SPACE.split(line) + ['', ''])[:4]
            need, forms = set(), []
            for one_spec in [spec] + re.findall(r'=(.+)', extra):
                variants = ['']
                for tok in one_spec.split():
                    ways, nd = compile_word(tok, dic)
                    need |= set(nd) if one_spec == spec else set()
                    variants = [f'{a} {w}'.strip() for a in variants for w in ways][:24]
                forms += variants
            s = ask(forms[0], t, [a for a in alt.split('; ') if a], list(dict.fromkeys(forms[1:])))
            note, pin = re.search(r'\[(.+)\]', extra), re.search(r'@(\S+)', extra)
            # Две похожие группы «признак + предмет» или порядок слов, от которого зависит смысл.
            strict = '!' in extra or ',' in t or len(re.findall(r'\.i\b', spec)) > 1
            weeks.setdefault(n, []).append(({**s, **({'note': note[1]} if note else {}), **({'strict': True} if strict else {})}, need, pin and pin[1]))
    return weeks


def place_phrases(units, dic):
    """Каждая фраза попадает в самый свободный урок своей недели, где все её слова уже знакомы."""
    lessons, known = [], {}
    for u in units:
        for l in u['lessons']:
            for w in l['words']:
                for k in {w.get('root'), w['w']} - {None}:
                    known.setdefault(k, len(lessons))
            lessons.append((u['id'], l))
    seen = {s['s'] for _, l in lessons for s in l.get('sentences', [])}
    for n, items in read_phrases(dic).items():
        for s, need, pin in sorted(items, key=lambda x: -max(known.get(k, 0) for k in x[1])):
            assert s['s'] not in seen, ('повтор', s['s'])
            seen.add(s['s'])
            unknown = [k for k in need if k not in known]
            assert not unknown or pin, (s, unknown)
            at = max(known.get(k, 0) for k in need)
            fit = [l for i, (uid, l) in enumerate(lessons) if (l['id'] == pin if pin else uid == f'z{n}' and i >= at)]
            assert fit, ('рано', n, s['s'], s['t'], [k for k in need if known.get(k, 0) == at])
            min(fit, key=lambda l: len(l.get('sentences', []))).setdefault('sentences', []).append(s)


def main(xlsx, plan_path):
    dic, plan = read_dictionary(xlsx), read_plan(plan_path)
    where = {}
    for n, week in plan.items():
        for r in week['roots']:
            where.setdefault(r, []).append(n)
    used, units = set(), []
    for n, week in plan.items():
        roots = [r for r in week['roots'] if where[r][0] == n]
        if not roots:
            continue
        used.update(roots)
        spec, uid, lessons = WEEK[n], f'z{n}', []
        for part in split(roots):
            words = []
            for r in part:
                note = f'У корня есть второе значение: {dic[r][1][0]}. Оно будет в неделе {where[r][1]}.' if len(dic[r]) > 1 else None
                words += triad(r, dic[r][0], note)
            name = ', '.join(short(dic[r][0][0]) for r in part)
            lessons.append({'id': f'{uid}-' + part[0], 'title': name[0].upper() + name[1:], 'words': words})
        extra = []
        practice = spec['practice'].split() if 'practice' in spec else roots  # уже знакомые корни, если слова недели не подходят
        assert set(practice) <= used
        if 'name' in spec:
            digits = [w['w'] for w in spec['words']]
            if n >= 9 and n in PHRASES:
                spec['sentences'] = spec.get('sentences', []) + PHRASES[n]
            forms = drills(spec.get('drill', []), practice, dic) + [number(k, digits) for k in spec.get('numbers', [])]
            extra.append({'id': f'{uid}-g', 'title': spec['name'], 'words': spec['words'], **({'forms': forms} if forms else {}),
                          **({'sentences': spec['sentences']} if 'sentences' in spec else {})})
        if 'more' in spec:
            title, words, *drill = spec['more']
            forms = drills(drill[0], practice, dic) if drill else []
            extra.append({'id': f'{uid}-m', 'title': title, 'words': words, **({'forms': forms} if forms else {})})
        lessons[1:1] = extra[:1]
        lessons[3:3] = extra[1:]
        if n in (3, 7, 8):  # здесь фраз много или нет урока грамматики
            lessons.append({'id': f'{uid}-f', 'title': 'Фразы', 'words': [], 'sentences': PHRASES[n]})
        again = [r for r in week['roots'] if where[r][0] != n]
        if again:  # вторые значения корней: отдельным уроком в конце недели
            name = ', '.join(short(dic[r][1][0]) for r in again)
            lessons.append({'id': f'{uid}-h', 'title': name[0].upper() + name[1:],
                            'words': [w for r in again for w in triad(r, dic[r][1], f'Ты уже знаешь этот корень как «{short(dic[r][0][0])}».')]})
        units.append({'id': uid, 'title': f'Неделя {n}. {week["title"]}', 'level': 'A1' if n < 9 else 'A2' if n < 19 else 'B1',
                      'guide': spec['guide'], 'lessons': lessons})
    place_phrases(units, dic)
    known = set()
    for w in (w for u in units for l in u['lessons'] for w in l['words']):
        if w['w'] in known:
            w['key'] = w['w'] + '#2'
        known.add(w['w'])
    assert used == set(dic), set(dic) ^ used
    course = {
        'id': 'zafilail', 'title': 'ʒafilaɹil', 'native': 'ʒafilaɹil', 'badge': 'ʒ',
        'about': 'Язык с трёхсогласными корнями, гармонией гласных и порядком «объект, глагол, субъект».',
        'keys': [['ph px', 'f w', 'th tx'], ['θ ð', 'ʃ ʒ', 's z'], ['kh kx', 'h ɭ˔', 'ɹ r l j'], ['a', 'i', 'u']],
        'units': units,
    }
    out = Path(__file__).parent.parent / 'courses/zafilail.json'
    out.write_text(json.dumps(course, ensure_ascii=False, indent=1) + '\n')


main(*sys.argv[1:3])
