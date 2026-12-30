// Собирает демонстрационное предложение из выбранных признаков.
// «Большая собака старика увидела этих двух кошек в доме, который построил мой брат»
// ch – выбранные значения {признак: значение}, lex – слова и аффиксы, mode – pos | neg | q.
'use strict';

const LEX = {
  words: [['dog', 'собака', 'tavo'], ['man', 'старик', 'ubra'], ['cat', 'кошка', 'miru'], ['house', 'дом', 'kesa'], ['bro', 'брат', 'pate'],
    ['big', 'большой', 'lon'], ['this', 'этот', 'ni'], ['two', 'два', 'dai'], ['see', 'видеть', 'sel'], ['build', 'строить', 'dor']],
  small: [['in', 'в', 'am'], ['not', 'не', 'ma'], ['not2', 'второе «не»', 'ko'], ['q', 'ли (вопрос)', 'ke'], ['the', 'определённый артикль', 'le'],
    ['clf', 'счётное слово', 'po'], ['evid', 'частица «видел сам»', 'wa'], ['pls', 'слово множественного числа', 'nga'], ['sw1', 'я, мой', 'no'], ['he', 'он', 'so'], ['rel', '«который» или «что»', 'ze']],
  affixes: [['pl', 'множественное число', 'ti'], ['nom', 'именительный', 's'], ['acc', 'винительный', 'n'], ['erg', 'эргатив', 'k'], ['gen', 'родительный', 'ra'],
    ['loc', 'местный', 'mi'], ['pst', 'прошедшее время', 'ak'], ['pfv', 'совершенный вид', 'e'], ['s3', 'глагол: «он»', 'o'], ['o3', 'глагол: «их»', 'is'],
    ['pos3', '«его» при имени', 'u'], ['agr', 'согласование в роде', 'a'], ['dir', 'аффикс «видел сам»', 'wa'], ['neg', 'аффикс «не»', 'ma'], ['qa', 'аффикс вопроса', 'ke'], ['pos1', '«мой» при имени', 'im'], ['o3s', 'глагол: «его»', 'il']]
};

// Список Сводеша на 100 слов (1971): понятия, для которых слово есть почти в любом языке.
// ключ (общий с LEX, если слово уже есть в образце), значение, вид слова
const SWADESH = [
  ['sw1', 'я', 'small'], ['sw2', 'ты', 'small'], ['sw3', 'мы', 'small'], ['this', 'этот', 'small'],
  ['sw5', 'тот', 'small'], ['sw6', 'кто', 'small'], ['sw7', 'что', 'small'], ['not', 'не', 'small'],
  ['sw9', 'все', 'small'], ['sw10', 'много', 'words'], ['sw11', 'один', 'small'], ['two', 'два', 'words'],
  ['big', 'большой', 'words'], ['sw14', 'длинный', 'words'], ['sw15', 'маленький', 'words'], ['sw16', 'женщина', 'words'],
  ['sw17', 'мужчина', 'words'], ['sw18', 'человек', 'words'], ['sw19', 'рыба', 'words'], ['sw20', 'птица', 'words'],
  ['dog', 'собака', 'words'], ['sw22', 'вошь', 'words'], ['sw23', 'дерево', 'words'], ['sw24', 'семя', 'words'],
  ['sw25', 'лист', 'words'], ['sw26', 'корень', 'words'], ['sw27', 'кора', 'words'], ['sw28', 'кожа', 'words'],
  ['sw29', 'мясо, плоть', 'words'], ['sw30', 'кровь', 'words'], ['sw31', 'кость', 'words'], ['sw32', 'жир', 'words'],
  ['sw33', 'яйцо', 'words'], ['sw34', 'рог', 'words'], ['sw35', 'хвост', 'words'], ['sw36', 'перо', 'words'],
  ['sw37', 'волосы', 'words'], ['sw38', 'голова', 'words'], ['sw39', 'ухо', 'words'], ['sw40', 'глаз', 'words'],
  ['sw41', 'нос', 'words'], ['sw42', 'рот', 'words'], ['sw43', 'зуб', 'words'], ['sw44', 'язык (орган)', 'words'],
  ['sw45', 'коготь, ноготь', 'words'], ['sw46', 'ступня, нога', 'words'], ['sw47', 'колено', 'words'], ['sw48', 'рука, кисть', 'words'],
  ['sw49', 'живот', 'words'], ['sw50', 'шея', 'words'], ['sw51', 'грудь (женская)', 'words'], ['sw52', 'сердце', 'words'],
  ['sw53', 'печень', 'words'], ['sw54', 'пить', 'words'], ['sw55', 'есть', 'words'], ['sw56', 'кусать', 'words'],
  ['see', 'видеть', 'words'], ['sw58', 'слышать', 'words'], ['sw59', 'знать', 'words'], ['sw60', 'спать', 'words'],
  ['sw61', 'умереть', 'words'], ['sw62', 'убить', 'words'], ['sw63', 'плавать', 'words'], ['sw64', 'летать', 'words'],
  ['sw65', 'идти пешком', 'words'], ['sw66', 'прийти', 'words'], ['sw67', 'лежать', 'words'], ['sw68', 'сидеть', 'words'],
  ['sw69', 'стоять', 'words'], ['sw70', 'дать', 'words'], ['sw71', 'сказать', 'words'], ['sw72', 'солнце', 'words'],
  ['sw73', 'луна', 'words'], ['sw74', 'звезда', 'words'], ['sw75', 'вода', 'words'], ['sw76', 'дождь', 'words'],
  ['sw77', 'камень', 'words'], ['sw78', 'песок', 'words'], ['sw79', 'земля, почва', 'words'], ['sw80', 'облако', 'words'],
  ['sw81', 'дым', 'words'], ['sw82', 'огонь', 'words'], ['sw83', 'зола', 'words'], ['sw84', 'гореть', 'words'],
  ['sw85', 'дорога, путь', 'words'], ['sw86', 'гора', 'words'], ['sw87', 'красный', 'words'], ['sw88', 'зелёный', 'words'],
  ['sw89', 'жёлтый', 'words'], ['sw90', 'белый', 'words'], ['sw91', 'чёрный', 'words'], ['sw92', 'ночь', 'words'],
  ['sw93', 'горячий, тёплый', 'words'], ['sw94', 'холодный', 'words'], ['sw95', 'полный', 'words'], ['sw96', 'новый', 'words'],
  ['sw97', 'хороший', 'words'], ['sw98', 'круглый', 'words'], ['sw99', 'сухой', 'words'], ['sw100', 'имя', 'words'],
];
// Понятия, которые языки нередко называют одним словом: [второе, первое, вероятность]
const SAME_WORD = [['sw28', 'sw27', 0.2], ['sw37', 'sw36', 0.2], ['sw18', 'sw17', 0.15], ['sw79', 'sw78', 0.08], ['sw84', 'sw82', 0.12], ['sw82', 'sw23', 0.08], ['sw67', 'sw60', 0.1], ['sw76', 'sw75', 0.1],
  ['sw86', 'sw77', 0.1], ['sw24', 'sw33', 0.05], ['sw80', 'sw81', 0.05], ['sw55', 'sw54', 0.05], ['sw59', 'see', 0.05], ['sw89', 'sw88', 0.05], ['sw91', 'sw92', 0.04], ['sw53', 'sw52', 0.04]];
// Границы значений, непривычные русскому глазу: [слово, что ещё им называют, вероятность].
// Рука с кистью – 37% языков, зелёный с синим – 57% (WALS 129A, 134A), остальные вероятности прикинуты по частым случаям
const WIDE = [['sw48', 'вся рука от плеча', 0.37], ['sw88', 'синий', 0.57], ['sw46', 'вся нога', 0.4], ['sw16', 'жена', 0.35], ['sw17', 'муж', 0.3], ['sw73', 'месяц года', 0.4], ['sw72', 'день', 0.25], ['sw23', 'дрова', 0.25],
  ['sw29', 'животное', 0.12], ['sw58', 'понимать', 0.15], ['sw92', 'темнота', 0.15], ['sw97', 'красивый', 0.2], ['sw75', 'река', 0.15], ['sw40', 'лицо', 0.08], ['sw45', 'палец', 0.06], ['sw62', 'бить', 0.12], ['sw100', 'слава', 0.1], ['sw71', 'думать', 0.06]];

function buildSentence(ch, lex, mode) {
  const used = [];                                   // какие признаки повлияли на схему
  const get = id => { if (ch[id] != null && !used.includes(id)) used.push(id); return ch[id]; };
  const def = {};
  for (const g of Object.values(LEX)) for (const [k, , d] of g) def[k] = d;
  const L = k => (lex[k] != null && lex[k] !== '' ? lex[k] : def[k]);
  // слово: корень + приставки и суффиксы; m = [[форма, пометка], …]
  const word = (key, k, gloss, role) => ({ key, role, m: [[L(k), gloss, true]] });
  const pre = (w, k, g) => (w.m.unshift([L(k), g]), w);
  const suf = (w, k, g) => (w.m.push([L(k), g]), w);

  // падежи
  const noCase = get('49A') === 1 || ch['51A'] === 9;
  const cpos = get('51A');
  const casePre = cpos === 2 || cpos === 7;
  const addCase = (w, k, g) => (casePre ? pre(w, k, g) : suf(w, k, g));
  const al = noCase ? 1 : get('98A');
  const sCase = al === 3 ? ['nom', 'ИМ'] : al === 4 || al === 5 ? ['erg', 'ЭРГ'] : al === 6 ? ['erg', 'АКТ'] : null;
  const oCase = al === 2 || al === 5 ? ['acc', 'ВИН'] : null;

  // множественное число
  const pl = get('33A');
  const plural = w => {
    if (pl === 1) return [pre(w, 'pl', 'МН')];
    if (pl === 5) { w.m.push([w.m[0][0], 'МН']); return [w]; }
    if (pl === 7) return [word(w.key + '-pl', 'pls', 'МН', w.role), w];
    if (pl === 2 || pl === 6 || pl === 8) return [suf(w, 'pl', 'МН')];
    return [w];
  };

  const gender = get('30A') > 1;
  const adj = role => { const w = word('big', 'big', 'большой', role); return gender ? suf(w, 'agr', 'согл') : w; };
  // порядок внутри группы: 1 – определение впереди, 2 – после
  const side = (list, w, v, before) => (v === 2 || (v !== 1 && !before) ? list.push(w) : list.unshift(w));
  const art = get('37A');
  const withArticle = (list, head, key, role) => {
    if (art === 1) list.unshift(word(key + '-the', 'the', 'ОПР', role));
    if (art === 3) suf(head, 'the', 'ОПР');
    return list;
  };

  // [большой] собака [старика]
  const dog = word('dog', 'dog', 'собака', 'S'), man = word('man', 'man', 'старик', 'D');
  const loc24 = get('24A');
  if (loc24 === 1 || loc24 === 3) suf(dog, 'pos3', 'его');
  if ((loc24 === 2 || loc24 === 3) && !noCase) addCase(man, 'gen', 'РОД');
  if (sCase) addCase(dog, ...sCase);
  let S = [dog];
  side(S, adj('A'), get('87A'), true);
  side(S, man, get('86A'), false);
  S = withArticle(S, dog, 'dog', 'S');

  // [эти] [две] кошка-МН
  const cat = word('cat', 'cat', 'кошка', 'O');
  let O = plural(cat);
  if (oCase) addCase(cat, ...oCase);
  const num = [word('two', 'two', 'два', 'A')];
  if (get('55A') === 3) num.push(word('clf', 'clf', 'КЛФ', 'A'));
  if (get('89A') === 2) O.push(...num); else O.unshift(...num);
  const dem = get('88A');
  if (dem === 3) pre(cat, 'this', 'этот');
  else if (dem === 4) suf(cat, 'this', 'этот');
  else if (dem === 5) { O.unshift(word('this', 'this', 'этот', 'A')); O.push(word('this2', 'this', 'этот', 'A')); }
  else side(O, word('this', 'this', 'этот', 'A'), dem, true);

  // в доме
  const house = word('house', 'house', 'дом', 'X');
  const ad = get('85A');
  let X;
  if (ad === 5) X = [noCase ? house : addCase(house, 'loc', 'МЕСТ')];
  else {
    X = withArticle([house], house, 'house', 'X');
    const p = word('in', 'in', 'в', 'X');
    if (ad === 1) X.push(p); else X.unshift(p);
  }

  // глаголы: «увидела» и «построил»
  const v = word('see', 'see', 'видеть', 'V'), b = word('build', 'build', 'строить', 'V');
  const tpre = get('69A') === 1, none = ch['69A'] === 5;
  const tam = [];
  if (get('65A') === 1) tam.push(['pfv', 'СОВ']);
  const past = get('66A');
  if (past && past < 4) tam.push(['pst', 'ПРОШ']);
  if (!none) for (const x of [v, b]) for (const t of tam) (tpre ? pre : suf)(x, ...t);
  const who = get('102A'), apre = get('26A') >= 5;
  const zero = ch['103A'], turn = get('104A') === 3;
  const agree = (x, o) => {
    let marks = who === 2 ? [['s3', 'он']] : who === 3 || who === 4 ? [o] : who === 5 ? [['s3', 'он'], o] : [];
    // третье лицо бывает нулевым
    const all = marks.length;
    marks = marks.filter(([k]) => !(k === 'o3' ? zero === 5 || zero === 6 : zero === 4 || zero === 5));
    if (marks.length < all) get('103A');
    if (turn) marks.reverse();
    if (apre) for (const m of marks.slice().reverse()) pre(x, ...m); else for (const m of marks) suf(x, ...m);
  };
  agree(v, ['o3', 'их']); agree(b, ['o3s', 'его']);
  const ev = get('77A'), ec = get('78A');
  let V = [v];
  if (ev === 3 && ec !== 4) suf(v, 'dir', 'ВИДЕЛ');

  let tail = [];
  if (ev === 3 && ec === 4) tail.push(word('evid', 'evid', 'ВИДЕЛ', '-'));

  if (mode === 'neg') {
    const t = get('112A');
    let place = get('143A');
    if (place == null) place = t === 1 ? 4 : t === 6 ? 14 : 1;
    if (place === 3 || place === 12) pre(v, 'neg', 'НЕ');
    else if (place === 4 || place === 11) suf(v, 'neg', 'НЕ');
    else if (place === 2) V.push(word('not', 'not', 'не', '-'));
    else if (place >= 14) { V.unshift(word('not', 'not', 'не', '-')); V.push(word('not2', 'not2', 'не', '-')); }
    else if (place !== 5) V.unshift(word('not', 'not', 'не', '-'));
  }

  // порядок S, O, V
  let ord = get('81A');
  if (ord === 7) ord = { 1: 1, 2: 3, 3: 2, 4: 2, 5: 1 }[get('81B')] || 2;
  if (!ord) ord = get('83A') === 1 ? 1 : 2;
  const seq = ['SOV', 'SVO', 'VSO', 'VOS', 'OVS', 'OSV'][ord - 1].split('');
  const xo = get('84A');
  if (xo === 2 || xo === 3) seq.splice(Math.min(seq.indexOf('V'), seq.indexOf('O')), 0, 'X');
  else if (xo === 4) seq.splice(seq.indexOf('V'), 0, 'X');
  else if (xo === 1 || xo === 5 || seq.indexOf('V') < seq.indexOf('O') || ord === 5) seq.push('X');
  else seq.splice(seq.indexOf('O'), 0, 'X');

  // придаточное: «который построил мой брат»
  const bro = word('bro', 'bro', 'брат', 'S'), own = get('57A') || (loc24 === 1 || loc24 === 3 ? 2 : 4), B = [bro];
  if (own < 4) (own === 1 ? pre : suf)(bro, 'pos1', 'мой');
  else { const my = word('my', 'sw1', 'мой', 'A'); if ((loc24 === 2 || loc24 === 3) && !noCase) addCase(my, 'gen', 'РОД'); side(B, my, ch['86A'], true); }
  if (sCase) addCase(bro, ...sCase);
  const how90 = get('90A'), way = get('122A'), asObj = w => (oCase ? addCase(w, ...oCase) : w);
  const rel = g => word('rel', 'rel', g, 'O'), copy = () => asObj(word('house2', 'house', 'дом', 'O'));
  // что стоит на месте дополнения: пропуск, повтор имени, местоимение или само имя внутри придаточного
  const inside = how90 === 3 ? [house] : how90 === 4 || how90 === 6 || way === 2 ? [copy()] : way === 3 ? [asObj(word('he', 'he', 'он', 'O'))] : [];
  const part = { S: B, O: inside, V: [b] }, clause = ['SOV', 'SVO', 'VSO', 'VOS', 'OVS', 'OSV'][ord - 1].split('').flatMap(k => part[k]);
  let front = [], back = [];
  if (how90 === 4) front = [rel('который'), ...clause];
  else {
    if (how90 !== 3 && how90 !== 6) { if (way == null || way === 1) (how90 === 2 ? clause.push(asObj(rel('который'))) : clause.unshift(asObj(rel('который')))); else if (way === 3) (how90 === 2 ? clause.push(rel('что')) : clause.unshift(rel('что'))); }
    const at = X.indexOf(house);
    if (how90 === 5) back = clause;
    else if (how90 === 3) X.splice(at, 1, ...clause);
    // Предлог и артикль остаются снаружи: «в [который построил мой брат] доме»
    else X.splice(how90 === 2 || how90 === 6 ? at : at + 1, 0, ...clause);
  }

  const parts = { S, O, V, X };
  if (mode === 'q') {
    const how = get('116A'), at = get('92A');
    if (how === 2 || how === 3) suf(v, 'qa', 'ВОПР');
    if (how === 4 && seq[0] !== 'V') { seq.splice(seq.indexOf('V'), 1); seq.unshift('V'); }
    const particle = how === 1 || how === 3 || (how == null && at != null && at !== 6);
    if (particle && at !== 6) {
      const q = word('q', 'q', 'ли', '-');
      if (at === 1) parts[seq[0]].unshift(q);
      else if (at === 3) parts[seq[0]].push(q);
      else if (at === 4) V.unshift(q);
      else tail.push(q);
    }
  }
  return { words: [...front, ...seq.flatMap(k => parts[k]), ...tail, ...back], used };
}
if (typeof module !== 'undefined') module.exports = { buildSentence, LEX, SWADESH, SAME_WORD, WIDE };
