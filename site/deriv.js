// Тест словообразования: сорок стандартных заданий. Слева русское слово, основа – слово из списка Сводеша.
// Каждая группа – значение, для которого в языках бывает свой способ. ex – как такое слово устроено в настоящем языке.
'use strict';

const DGROUPS = [
  { id: 'agent', title: 'Кто делает', gloss: 'ДЕЯТ', feat: 'GB048', about: 'Имя деятеля от глагола' },
  { id: 'act', title: 'Действие и событие', gloss: 'ДЕЙСТ', feat: 'GB047', about: 'Название самого действия' },
  { id: 'res', title: 'Предмет и результат', gloss: 'ПРЕДМ', feat: 'GB049', about: 'То, что делают, или то, чем делают' },
  { id: 'place', title: 'Место', gloss: 'МЕСТО', about: 'Где это бывает или чего там много' },
  { id: 'qual', title: 'Качество', gloss: 'КАЧ', about: 'Имя от прилагательного' },
  { id: 'dim', title: 'Маленькое', gloss: 'УМ', feat: 'GB187', about: 'Уменьшительное или детёныш' },
  { id: 'adj', title: 'Какой', gloss: 'ПРИЛ', about: 'Прилагательное от имени' },
  { id: 'caus', title: 'Заставить, сделать таким', gloss: 'КАУЗ', about: 'Глагол «сделать так, чтобы…»' },
  { id: 'neg', title: 'Наоборот', gloss: 'НЕ', about: 'Противоположное слово' },
  { id: 'comp', title: 'Из двух слов', gloss: '', about: 'Значение, которое складывают из двух понятий' }
];
const DTASKS = [
  ['d1', 'agent', 'убийца', 'sw62', 'Английский', 'kill → killer'], ['d2', 'agent', 'пловец', 'sw63', 'Немецкий', 'schwimmen → Schwimmer'], ['d3', 'agent', 'знаток', 'sw59', 'Французский', 'connaître → connaisseur'], ['d4', 'agent', 'слушатель', 'sw58', 'Испанский', 'oír → oyente'], ['d5', 'agent', 'пьяница', 'sw54', 'Финский', 'juoda «пить» → juoppo'],
  ['d6', 'act', 'смерть', 'sw61', 'Турецкий', 'ölmek «умереть» → ölüm'], ['d7', 'act', 'сон', 'sw60', 'Русский', 'спать → сон'], ['d8', 'act', 'полёт', 'sw64', 'Немецкий', 'fliegen → Flug'], ['d9', 'act', 'знание', 'sw59', 'Турецкий', 'bilmek «знать» → bilgi'], ['d10', 'act', 'пожар', 'sw84', 'Финский', 'palaa «гореть» → palo'],
  ['d11', 'res', 'еда', 'sw55', 'Индонезийский', 'makan «есть» → makanan'], ['d12', 'res', 'напиток', 'sw54', 'Индонезийский', 'minum «пить» → minuman'], ['d13', 'res', 'подарок', 'sw70', 'Немецкий', 'geben «дать» → Gabe'], ['d14', 'res', 'речь, слово', 'sw71', 'Немецкий', 'sprechen «говорить» → Sprache'], ['d15', 'res', 'сиденье', 'sw68', 'Немецкий', 'sitzen «сидеть» → Sitz'],
  ['d16', 'place', 'спальня', 'sw60', 'Эсперанто', 'dormi «спать» → dormejo'], ['d17', 'place', 'лес', 'sw23', 'Турецкий', 'ağaç «дерево» → ağaçlık «роща»'], ['d18', 'place', 'очаг', 'sw82', 'Немецкий', 'Feuer «огонь» + Stelle «место» → Feuerstelle'], ['d19', 'place', 'каменистое место', 'sw77', 'Турецкий', 'taş «камень» → taşlık'],
  ['d20', 'qual', 'белизна', 'sw90', 'Английский', 'white → whiteness'], ['d21', 'qual', 'добро', 'sw97', 'Турецкий', 'iyi «хороший» → iyilik'], ['d22', 'qual', 'величина', 'big', 'Немецкий', 'groß → Größe'], ['d23', 'qual', 'холод', 'sw94', 'Турецкий', 'soğuk → soğukluk'],
  ['d24', 'dim', 'домик', 'house', 'Немецкий', 'Haus → Häuschen'], ['d25', 'dim', 'щенок', 'dog', 'Испанский', 'perro → perrito «пёсик»'], ['d26', 'dim', 'птенец', 'sw20', 'Русский', 'птица → птенец'], ['d27', 'dim', 'камешек', 'sw77', 'Польский', 'kamień → kamyk'],
  ['d28', 'adj', 'каменный', 'sw77', 'Латинский', 'lapis → lapideus'], ['d29', 'adj', 'кровавый', 'sw30', 'Английский', 'blood → bloody'], ['d30', 'adj', 'ночной', 'sw92', 'Русский', 'ночь → ночной'], ['d31', 'adj', 'солнечный', 'sw72', 'Английский', 'sun → sunny'],
  ['d32', 'caus', 'поить', 'sw54', 'Русский', 'пить → поить'], ['d33', 'caus', 'кормить', 'sw55', 'Японский', 'taberu «есть» → tabesaseru'], ['d34', 'caus', 'показать', 'see', 'Индонезийский', 'lihat «видеть» → memperlihatkan'], ['d35', 'caus', 'сушить', 'sw99', 'Турецкий', 'kuru «сухой» → kurutmak'],
  ['d36', 'neg', 'плохой', 'sw97', 'Эсперанто', 'bona «хороший» → malbona'], ['d37', 'neg', 'неизвестный', 'sw59', 'Английский', 'known → unknown'],
  ['d38', 'comp', 'слеза', ['sw40', 'sw75'], 'Индонезийский', 'air «вода» + mata «глаз» → air mata'], ['d39', 'comp', 'вулкан', ['sw82', 'sw86'], 'Японский', 'ka «огонь» + zan «гора» → kazan'], ['d40', 'comp', 'запястье', ['sw48', 'sw50'], 'Японский', 'te «рука» + kubi «шея» → tekubi']
];
const DWAYS = { suf: 'суффикс', pre: 'приставка', red: 'удвоение', vow: 'смена гласного', zero: 'без изменений', word: 'отдельное слово', comp: 'сложение основ', none: 'не образуется' };
// Обычный способ для языка с такими признаками
function wayFor(g, ch) {
  if (g.id === 'comp') return 'comp';
  if (g.feat && ch[g.feat] === 0) return 'none';
  if (ch['26A'] === 1 || ch['20A'] === 2) return g.id === 'agent' || g.id === 'place' ? 'word' : g.id === 'neg' ? 'word' : 'zero';
  if (g.id === 'neg') return 'pre';
  if (g.id === 'dim' && ch['27A'] === 1 && ch['26A'] >= 4) return 'red';
  return ch['26A'] >= 5 ? 'pre' : 'suf';
}
// Собрать слово. W(key) – слово языка, way – способ, a – аффикс, first – определение стоит перед главным словом
function deriveWord(task, way, a, W, first, list) {
  const base = task[3], g = DGROUPS.find(x => x.id === task[1]);
  if (Array.isArray(base)) { const l = first ? base : [base[1], base[0]]; return way === 'none' ? null : l.map(k => [W(k), '', true]); }
  const r = W(base);
  switch (way) {
    case 'suf': return [[r, '', true], [a, g.gloss]];
    case 'pre': return [[a, g.gloss], [r, '', true]];
    case 'red': return [[r, '', true], [r, g.gloss, true]];
    case 'vow': return [[shiftVowel(r, list), g.gloss, true]];
    case 'zero': return [[r, g.gloss, true]];
    case 'word': return first ? [[r, '', true], [' ' + a, g.gloss]] : [[a + ' ', g.gloss], [r, '', true]];
    default: return null;
  }
}
// Проверка: rows – [{ t – задание, w – слово или '', own – вписано вручную, reg – какое было бы по правилу }], words – уже занятые слова {форма: значение}
function deriveCheck(rows, words, len) {
  const done = rows.filter(r => r.w), seen = {}, out = [];
  const base = r => [].concat(r.t[3]);
  for (const r of done) (seen[r.w] ||= []).push(r);
  const twice = Object.entries(seen).filter(([, l]) => l.length > 1), busy = done.filter(r => words[r.w] && !base(r).includes(words[r.w][0])), same = done.filter(r => words[r.w] && base(r).includes(words[r.w][0]));
  const long = done.filter(r => len(r.w) > 4), odd = done.filter(r => r.own && r.reg && r.own !== r.reg), miss = rows.filter(r => !r.w);
  if (miss.length) out.push(['miss', `Нет слова: ${miss.map(r => r.t[2]).join(', ')}`, miss.length > 12 ? 'Пока столько понятий без слова, их придётся объяснять фразой. Так бывает, но обычно в отдельных группах, а не везде.' : 'Это нормально, если язык называет такие вещи отдельными корнями.', miss.length * 1.5]);
  for (const [w, l] of twice) out.push(['twice', `${w}: сразу ${l.map(r => `«${r.t[2]}»`).join(' и ')}`, 'Два производных слова совпали. Смените аффикс одной из групп или впишите исключение.', 3]);
  for (const r of busy) out.push(['busy', `${r.w}: «${r.t[2]}» и «${words[r.w][1]}»`, 'Производное слово совпало с уже существующим.', 3]);
  if (same.length) out.push(['same', `Не отличаются от основы: ${same.map(r => r.t[2]).join(', ')}`, 'Так делают английский (to sleep – sleep) и китайский. Различать помогает только место в предложении.', same.length * 0.5]);
  if (long.length) out.push(['long', `Длиннее четырёх слогов: ${long.map(r => r.w).join(', ')}`, 'Частые слова в языках обычно короткие. Возьмите аффикс короче.', long.length]);
  if (odd.length > done.length * 0.4) out.push(['odd', `Исключений ${odd.length} из ${done.length}`, 'Правило, которое нарушают почти половина слов, перестаёт быть правилом.', 6]);
  return { done: done.length, all: rows.length, odd: odd.length, notes: out, score: Math.max(0, Math.round(100 - out.reduce((s, x) => s + x[3], 0))) };
}

if (typeof module !== 'undefined') module.exports = { DGROUPS, DTASKS, DWAYS, wayFor, deriveWord, deriveCheck };
