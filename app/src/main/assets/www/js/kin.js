/* Лён — родня: кто кому кем приходится, внуки поимённо, женитьба сыновей,
   наследственные и детские болезни (альбинизм и другие), браки в близком родстве. */
(function () {
  var G = window.G;
  var YD = 48;
  var R = Math.random;
  function rint(a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function cap(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }

  /* больше имён: в большом роду шестнадцати не хватает */
  ['Ефросинья', 'Акулина', 'Варвара', 'Глафира', 'Домна', 'Ирина', 'Лукерья', 'Марья', 'Наталья', 'Серафима', 'Степанида', 'Устинья', 'Ксения', 'Олёна', 'Анисья', 'Аграфена', 'Маланья', 'Федосья', 'Пелагея', 'Антонина']
    .forEach(function (n) { if (G.NAMES_F.indexOf(n) < 0) G.NAMES_F.push(n); });
  ['Афанасий', 'Гаврила', 'Демьян', 'Емельян', 'Захар', 'Илья', 'Кирилл', 'Лука', 'Макар', 'Назар', 'Осип', 'Прохор', 'Родион', 'Сидор', 'Тихон', 'Трофим', 'Фома', 'Матвей', 'Никифор', 'Игнат']
    .forEach(function (n) { if (G.NAMES_M.indexOf(n) < 0) G.NAMES_M.push(n); });
  G.VILLAGES = ['из Заречья', 'из Борков', 'из Ольховки', 'с Погоста', 'из Выселок', 'из Лужков', 'из Мокрого', 'из Горок'];

  /* ---------- люди рода ----------
     Каждый человек — запись в F.kids (живые и умершие, дома и в чужих семьях) или в F.heroes (хозяйки).
     par — кровный родитель по линии рода (у первой хозяйки null), mother — мать, если она в роду,
     wife — id мужа у невестки, spouse — id жены у сына, away — живёт не в доме (дети выданных дочерей),
     genes — скрытые наследственные задатки, cond — хвори с рождения или нажитые. */
  var IDX = null, IDXK = null, IDXH = null, IDXN = -1;
  function find(F, id) {
    if (id === null || id === undefined) return null;
    var n = F.kids.length * 1000 + (F.heroes || []).length;
    if (IDXK !== F.kids || IDXH !== F.heroes || IDXN !== n) {
      IDX = {}; IDXK = F.kids; IDXH = F.heroes; IDXN = n;
      F.kids.forEach(function (k) { IDX[k.id] = k; });
      (F.heroes || []).forEach(function (k) { IDX[k.id] = k; });
    }
    return IDX[id] || null;
  }
  G.P = function (id) {
    var F = G.S.family, p = find(F, id);
    if (p && p.id === F.heroId) { p.name = F.name || ''; p.born = F.heroBorn; }
    return p;
  };
  G.heroRec = function () { var F = G.S.family; G.kinFix(F); return G.P(F.heroId); };
  G.alive = function (p) { return !!p && !p.dead; };
  G.childrenOf = function (id) { return G.S.family.kids.filter(function (k) { return k.par === id || k.mother === id; }); };
  G.ownKids = function () {
    var F = G.S.family;
    return F.kids.filter(function (k) { return k.mother === F.heroId || (k.mother === undefined && k.par === F.heroId); });
  };
  G.kidHome = function () { return G.S.family.kids.filter(function (k) { return !k.married && !k.dead && !k.away; }); };
  G.grandTotal = function () {
    var own = G.ownKids().map(function (k) { return k.id; });
    return G.S.family.kids.filter(function (k) { return !k.dead && (own.indexOf(k.par) >= 0 || own.indexOf(k.mother) >= 0); }).length;
  };
  G.newName = function (F, sex) {
    var used = F.kids.filter(function (k) { return !k.dead; }).map(function (k) { return k.name; }).concat([F.name]);
    var list = sex === 'f' ? G.NAMES_F : G.NAMES_M, pool = list.filter(function (n) { return used.indexOf(n) < 0; });
    return G.pick(pool.length ? pool : list);
  };
  /* родительный падеж любого имени */
  G.genName = function (n, sex) {
    if (!n) return n;
    if (sex === 'f') return G.gen(n);
    if (n === 'Пётр') return 'Петра';
    if (/[йь]$/.test(n)) return n.slice(0, -1) + 'я';
    if (/[кгхжшчщ]а$/.test(n)) return n.slice(0, -1) + 'и';
    if (/а$/.test(n)) return n.slice(0, -1) + 'ы';
    if (/я$/.test(n)) return n.slice(0, -1) + 'и';
    return n + 'а';
  };

  /* предложный падеж женского имени: женился на Марье, на Ксении */
  /* творительный и винительный падежи: «с Иваном», «на Марью» */
  G.insName = function (n, sex) {
    if (n === 'Пётр') return 'Петром';
    if (/[жшчщц]а$/.test(n)) return n.slice(0, -1) + 'ей';
    if (/а$/.test(n)) return n.slice(0, -1) + 'ой';
    if (/ия$/.test(n)) return n.slice(0, -1) + 'ей';
    if (/я$/.test(n)) return n.slice(0, -1) + 'ей';
    if (/[йь]$/.test(n)) return n.slice(0, -1) + 'ем';
    return n + (sex === 'f' ? '' : 'ом');
  };
  G.accName = function (n, sex) {
    if (/а$/.test(n)) return n.slice(0, -1) + 'у';
    if (/я$/.test(n)) return n.slice(0, -1) + 'ю';
    return sex === 'f' ? n : G.genName(n, 'm');
  };
  G.prepF = function (n) { return /ия$/.test(n) ? n.slice(0, -1) + 'и' : /[ая]$/.test(n) ? n.slice(0, -1) + 'е' : n; };

  /* ---------- родство ---------- */
  /* цепочка по линии рода (par) — для древа */
  G.anc = function (id) {
    var out = [], p = G.P(id), guard = 0;
    while (p && guard++ < 40) { out.push(p.id); p = p.par === null || p.par === undefined ? null : G.P(p.par); }
    return out;
  };
  /* все предки по отцу и по матери: id → сколько колен вверх */
  function ancMap(id) {
    var m = {}, q = [[id, 0]], guard = 0;
    while (q.length && guard++ < 400) {
      var x = q.shift(), p = G.P(x[0]);
      if (!p || m[p.id] !== undefined) continue;
      m[p.id] = x[1];
      [p.par, p.mother, p.father].forEach(function (u) { if (u !== null && u !== undefined) q.push([u, x[1] + 1]); });
    }
    return m;
  }
  /* i — сколько колен от первого человека вверх до ближайшего общего предка, j — от второго */
  G.kinIJ = function (a, b) {
    var A = ancMap(a), B = ancMap(b), best = null;
    Object.keys(A).forEach(function (id) {
      if (B[id] === undefined) return;
      if (!best || A[id] + B[id] < best.i + best.j) best = { i: A[id], j: B[id] };
    });
    return best;
  };
  /* коэффициент родства супругов: двоюродные — 1/16, троюродные — 1/64 */
  G.inbOf = function (a, b) { var r = G.kinIJ(a, b); return r && r.i > 0 && r.j > 0 ? Math.pow(0.5, r.i + r.j) : 0; };
  /* кем человек (на i колен ниже общего предка) приходится тому, кто на j колен ниже */
  G.relWord = function (i, j, f) {
    var t = {
      '0,1': ['мать', 'отец'], '0,2': ['бабушка', 'дед'], '0,3': ['прабабушка', 'прадед'],
      '1,0': ['дочь', 'сын'], '2,0': ['внучка', 'внук'], '3,0': ['правнучка', 'правнук'], '4,0': ['праправнучка', 'праправнук'],
      '1,1': ['сестра', 'брат'], '2,1': ['племянница', 'племянник'], '3,1': ['внучатая племянница', 'внучатый племянник'],
      '1,2': ['тётка', 'дядя'], '2,2': ['двоюродная сестра', 'двоюродный брат'], '3,2': ['двоюродная племянница', 'двоюродный племянник'],
      '1,3': ['двоюродная бабка', 'двоюродный дед'], '2,3': ['двоюродная тётка', 'двоюродный дядя'], '3,3': ['троюродная сестра', 'троюродный брат']
    }[i + ',' + j];
    if (i === 0 && j === 0) return f ? 'она сама' : 'он сам';
    if (t) return t[f ? 0 : 1];
    if (i === 0) return f ? 'прапрабабушка' : 'прапрадед';
    return t ? t[f ? 0 : 1] : (f ? 'дальняя родня' : 'дальний родственник');
  };
  var WIFE = { 'сын': 'невестка', 'брат': 'невестка (жена брата)', 'внук': 'жена внука', 'правнук': 'жена правнука', 'племянник': 'жена племянника',
    'двоюродный брат': 'жена двоюродного брата', 'дядя': 'тётка (жена дяди)', 'внучатый племянник': 'жена внучатого племянника' };
  G.bloodRel = function (p, to) {
    var F = G.S.family, r = p && p.par !== undefined ? G.kinIJ(p.id, to === undefined ? F.heroId : to) : null;
    return r ? G.relWord(r.i, r.j, p.sex === 'f') : '';
  };
  G.rel = function (p) {
    var F = G.S.family;
    if (!p) return '';
    if (F.husId !== undefined && F.husId !== null && p.id === F.husId) return 'муж';
    var b = G.bloodRel(p);
    if (p.wife !== undefined && p.wife !== null) {
      var h = G.P(p.wife);
      if (h && h.id === F.heroId) return b || 'родня';
      var rh = h ? G.rel(h) : '', w = WIFE[rh] || ('жена ' + (h ? G.genName(h.name, 'm') : ''));
      return b ? b + ', ' + w : w;
    }
    return b || (p.sex === 'f' ? 'родня' : 'родственник');
  };
  /* потомок ли хозяйки (дочь, внучка, правнучка…) */
  G.isDesc = function (p) { var r = p && G.kinIJ(p.id, G.S.family.heroId); return !!(r && r.j === 0 && r.i >= 1); };
  /* близкий человек: о его рождении и смерти — событие (а не только запись в летописи) */
  G.isClose = function (p) {
    if (!p || p.left) return false;
    if (!p.away && !p.married) return true;
    var r = G.kinIJ(p.id, G.S.family.heroId);
    return !!(r && (r.j === 0 || (r.j === 1 && r.i <= 2)));
  };

  /* ---------- наследственность ----------
     Задатки рецессивные: болезнь проявляется, если от обоих родителей пришло по задатку.
     В здешней округе задаток белизны (альбинизма) носит примерно каждый четвёртый, глухонемоты — каждый девятый. */
  G.GENES = { alb: 0.15, deaf: 0.06 };
  G.randGenes = function () {
    var g = {};
    Object.keys(G.GENES).forEach(function (id) { var q = G.GENES[id]; g[id] = (R() < q ? 1 : 0) + (R() < q ? 1 : 0); });
    return g;
  };
  function allele(n) { return n >= 2 ? 1 : n === 1 ? (R() < 0.5 ? 1 : 0) : 0; }
  G.childGenes = function (a, b) {
    var g = {};
    a = a || {}; b = b || {};
    Object.keys(G.GENES).forEach(function (id) { g[id] = Math.min(2, allele(a[id] || 0) + allele(b[id] || 0) + (R() < 0.001 ? 1 : 0)); });
    return g;
  };
  /* дальняя родня из соседней деревни: часть задатков у неё те же, что у жениха */
  function kinGenes(of) {
    var g = G.randGenes();
    Object.keys(G.GENES).forEach(function (id) { if ((of[id] || 0) > 0 && R() < 0.35) g[id] = Math.max(g[id], 1); });
    return g;
  }

  /* ---------- хвори ----------
     field — потеря в полевой работе, phys — в тяжёлой, fine — в тонкой, all — во всякой; match — меньше охотников свататься;
     die — во сколько раз чаще умирают; baby — во сколько раз чаще умирают в первый год. */
  G.FIELD = { sow: 1, weed: 1, pull: 1, ripple: 1, spread: 1, lift: 1, gather: 1 };
  G.COND = {
    alb: { name: 'альбинизм', who: ['белянка', 'беляк'], field: 0.3, fine: 0.12, match: 0.15, die: 1.15, born: true,
      card: 'Бела, как чёсаный лён: волосы и ресницы белые, глаза красноватые. На солнце сгорает, глазами слаба — в поле тяжко, за тонкой работой щурится.',
      birth: 'Дитя родилось беленьким: волосики — как чёсаный лён, ресницы белые, глазки красноватые, от света щурится. Повитуха перекрестила: «Белянка. Таких Бог метит. Живут как все, только солнца им беречься — в поле не гоняй, глаза береги».' },
    deaf: { name: 'глухонемота', who: ['глухонемая', 'глухонемой'], all: 0.05, match: 0.25, born: true,
      card: 'Не слышит и не говорит. Работу понимает по рукам — показывай, а не рассказывай.',
      birth: 'Дитя не вздрагивает от стука и не поворачивает головку на голос. Повитуха постучала ложкой о горшок — тихо. «Глухое родилось, — сказала. — Говорить не будет, а работать научится, коли показывать».' },
    cleft: { name: 'заячья губа', who: ['с заячьей губой', 'с заячьей губой'], match: 0.2, baby: 2.5, born: true,
      card: 'Верхняя губа рассечена. В младенчестве плохо брал грудь; теперь окреп, но девки и парни посмеиваются.',
      birth: 'Губка у дитяти рассечена — «заячья губа». Грудь берёт плохо, кормить придётся с рожка и ложечки. Первый год будет трудным.' },
    club: { name: 'косолапость', who: ['косолапая', 'косолапый'], field: 0.25, phys: 0.15, match: 0.1, born: true,
      card: 'Ступни вывернуты внутрь: ходит вперевалку, в поле и на стлище тяжело.',
      birth: 'Ножки у дитяти вывернуты ступнями внутрь. Повитуха пеленает их туго, да не всё выправишь — ходить будет вперевалку.' },
    poly: { name: 'шестипалость', who: ['шестипалая', 'шестипалый'], fine: -0.05, match: 0.05, born: true,
      card: 'На руке шестой палец. Говорят — к мастерству: пальцы ловкие, нитку держат цепко.',
      birth: 'На ручке у дитяти шесть пальчиков. Повитуха усмехнулась: «Шестипалые — мастера. Будет руками богата».' },
    pereponki: { name: 'перепонки', who: ['с перепонками', 'с перепонками'], fine: 0.06, match: 0.15, born: true,
      card: 'Меж пальцев — тонкие перепонки, как у лягушки. Плавает, как рыба, а прясть неловко. Мать её — мавка.',
      birth: 'между пальчиками — тонкие перепонки, прозрачные на свет. Повитуха перекрестилась: «Мавкино дитя»' },
    cheshuya: { name: 'чешуя', who: ['с чешуёй', 'с чешуёй'], match: 0.2, born: true,
      card: 'На спине и плечах — пятна мелкой медной чешуи. Под рубахой не видно, а в бане бабы шарахаются.',
      birth: 'на спинке пятна мелкой медной чешуи. Бабы шепчутся про Полоза' },
    pernat: { name: 'пух в волосах', who: ['пернатая', 'пернатый'], phys: 0.08, match: 0.15, born: true,
      card: 'В волосах растут мягкие серые перья, кости лёгкие, как у птицы. Голос звонкий — запоёт, и петухи замолкают. Тяжёлая работа даётся хуже. Мать — Сирин.',
      birth: 'на головке вместо волосиков — мягкий серый пух, а косточки лёгкие, будто птичьи. Пищит не по-младенчески — тонко, звонко' },
    koshach: { name: 'кошачья стать', who: ['с хвостиком', 'с хвостиком'], all: -0.03, match: 0.2, born: true,
      card: 'Короткий пушистый хвостик, зрачки щёлкой, в темноте видит как днём. Ловкая, всё в руках спорится, только сваты хвоста боятся. Мать — кошка.',
      birth: 'у копчика — короткий пушистый хвостик, а глазки открылись сразу, и зрачки — щёлочкой. Мурлычет у груди' },
    mnogoglaz: { name: 'многоглазие', who: ['многоглазая', 'многоглазый'], field: 0.1, fine: -0.08, match: 0.25, born: true,
      card: 'Над бровями — ещё пара, а то и две пары крохотных тёмных глазок. Видит всё разом, в тонкой работе — лучше всех, а солнце режет глаза: в поле тяжко. Мать — паучиха.',
      birth: 'над бровками — ещё два крохотных тёмных глазка, а у иных и четыре. Все моргают разом. Повитуха выронила полотенце' },
    zmeiglaz: { name: 'змеиный взгляд', who: ['змееглазая', 'змееглазый'], match: 0.2, winter: 0.1, born: true,
      card: 'Зрачки щёлочкой, взгляд тяжёлый, не мигает; кончик языка раздвоен. Зимой сонлива и мёрзнет — работа хуже. Скотина под её взглядом замирает. Мать — змеиха.',
      birth: 'глазки открылись — а зрачки вертикальные, как у змейки, и не моргает. Высунул язычок — раздвоенный на кончике' },
    smesok: { name: 'дитя-смесок', who: ['смесок', 'смесок'], all: -0.04, match: 0.3, die: 1.15, born: true,
      card: 'Дитя гибрида: в нём перемешано всё, что было в матери, — то перо, то коготь, то чешуйка, то лишний глазок. Ловкое, всё понемногу умеет, но людям чужое: сватают редко, а хворь берёт чаще.',
      birth: 'дитя-смесок: на нём всего понемногу от матери' },
    navye: { name: 'навье дитя', who: ['навья', 'навий'], all: 0.08, die: 0.7, born: true,
      card: 'С рождения холодно: сердце бьётся редко, кожа студёная, во сне подолгу не дышит. Живёт как между жизнью и смертью — хворь почти не берёт, а сил меньше, чем у других.',
      birth: 'дитя родилось холодным — живёт между жизнью и смертью' },
    bastard: { name: 'незаконнорождённость', who: ['незаконная', 'незаконный'], match: 0.2, born: true,
      card: 'Рождено вне брака — «нагулянное», байстрючье. Сватают неохотно, на посиделках шепчутся за спиной; а работать и жить — как всем.',
      birth: 'дитя рождено вне брака' },
    chern: { name: 'черноволосость', who: ['черноволосая', 'черноволосый'], match: -0.15, born: true,
      card: 'Черноволосы, чернобровы, глаза — как омут. Красоты невиданной: сваты ходят охотнее.',
      birth: 'черноволосое, чернобровое дитя — красоты невиданной' },
    epil: { name: 'падучая', who: ['с падучей', 'с падучей'], all: 0.08, match: 0.25, die: 1.6, born: true,
      card: 'Бьётся в падучей: бывает, упадёт и забьётся, потом лежит без сил. Одного к реке и к огню не пускают.',
      birth: 'На третий день у дитяти были судороги, потом ещё. Повитуха нахмурилась: «Падучая. Береги от воды и огня — с такими беда случается».' },
    pock: { name: 'рябой после оспы', who: ['рябая', 'рябой'], match: 0.12,
      card: 'Переболел{а} оспой и выжил{а} — лицо в рябинах.' },
    rick: { name: 'рахит', who: ['кривоногая', 'кривоногий'], phys: 0.15, field: 0.1,
      card: 'В младенчестве болел{а} «собачьей старостью» — рахитом: ноги кривые, кости слабые, тяжёлое даётся с трудом.' },
    lame: { name: 'хромота', who: ['хромая', 'хромой'], field: 0.2, phys: 0.1, match: 0.08,
      card: 'Хромает после увечья.' },
    eye: { name: 'бельмо на глазу', who: ['с бельмом', 'с бельмом'], fine: 0.15, match: 0.08,
      card: 'На глазу бельмо: одним глазом видит плохо, тонкая нить расплывается.' },
    /* душевные хвори — бывают только после колдовства */
    toska: { name: 'тоска (меланхолия)', who: ['тоскует', 'тоскует'], all: 0.15, match: 0.15, die: 1.2, psych: true,
      card: 'Напала тоска: сидит, глядит в одну точку, не ест, ночами плачет. Работа валится из рук.' },
    klik: { name: 'кликушество', who: ['кликуша', 'кликуша'], all: 0.08, match: 0.3, psych: true, fits: 0.02,
      card: 'Кликушествует: в церкви и на людях вдруг кричит чужими голосами, бьётся, потом ничего не помнит. Говорят — порча.' },
    bred: { name: 'бред и видения', who: ['заговаривается', 'заговаривается'], all: 0.15, fine: 0.1, match: 0.3, psych: true,
      card: 'Заговаривается: слышит голоса, видит в углу кого-то, шепчется с ним. Тонкую работу путает.' },
    strah: { name: 'страхи', who: ['пуглива', 'пуглив'], all: 0.06, field: 0.1, match: 0.1, psych: true,
      card: 'Боится темноты, леса, воды; одна в поле и на стлище не ходит, вздрагивает от каждого шороха.' },
    lunat: { name: 'лунатизм', who: ['лунатик', 'лунатик'], all: 0.05, match: 0.1, die: 1.1, psych: true, fits: 0.01,
      card: 'По ночам ходит во сне — на крышу, к колодцу; утром разбитая. Его/её караулят.' },
    slab: { name: 'слабоумие', who: ['блаженная', 'блаженный'], all: 0.1, fine: 0.3, match: 0.4, psych: true, slow: true,
      card: 'Разум как у малого дитяти: тихий нрав, ласка, а тонкой работы не осилить, и учение идёт медленно. В деревне таких зовут блаженными.' }
  };
  G.PSYCH = Object.keys(G.COND).filter(function (id) { return G.COND[id].psych; });
  function hasC(p, id) { return !!(p && p.cond && p.cond.indexOf(id) >= 0); }
  G.hasCond = hasC;
  function addC(p, id) { p.cond = p.cond || []; if (p.cond.indexOf(id) < 0) p.cond.push(id); }
  function gtxt(t, f) { return t.replace(/\{а\}/g, f ? 'а' : '').replace('Его/её', f ? 'Её' : 'Его').replace('осталась как', f ? 'осталась как' : 'остался как'); }
  G.condText = function (p) {
    return (p.cond || []).map(function (id) { var C = G.COND[id]; return C ? gtxt(C.card, p.sex === 'f') : ''; }).join(' ');
  };
  G.condWords = function (p) {
    return (p.cond || []).map(function (id) { var C = G.COND[id]; return C ? C.who[p.sex === 'f' ? 0 : 1] : ''; }).filter(Boolean).join(', ');
  };
  /* потеря качества работы из-за хворей (0..0.6; отрицательная — прибавка) */
  G.condPen = function (p, jobId) {
    var pen = 0;
    (p && p.cond || []).forEach(function (id) {
      var C = G.COND[id];
      if (!C) return;
      pen += (C.all || 0) + (C.winter && G.S.season === 3 ? C.winter : 0) + (G.FIELD[jobId] ? C.field || 0 : 0) + (G.PHYS[jobId] || 0) * (C.phys || 0) + (G.FINE[jobId] || 0) * (C.fine || 0);
    });
    return G.clamp(pen, -0.1, 0.6);
  };
  G.condMult = function (p, jobId) { return 1 - G.condPen(p, jobId); };
  G.condMatch = function (p) { return (p.cond || []).reduce(function (a, id) { return a + ((G.COND[id] || {}).match || 0); }, 0); };
  G.condDie = function (p, a) {
    var m = 1;
    (p.cond || []).forEach(function (id) { var C = G.COND[id] || {}; m *= C.die || 1; if (a < 1) m *= C.baby || 1; });
    if (p.inb && a < 5) m *= 1 + 5 * p.inb;
    if (p.sick) m *= 3;
    return m;
  };
  /* врождённое: по задаткам и случайно; от близкой родни — чаще */
  G.bornWith = function (k, parents) {
    var inb = k.inb || 0, boost = 1 + 20 * inb, out = [];
    k.cond = k.cond || [];
    if ((k.genes.alb || 0) >= 2 || R() < 0.002 * (1 + 40 * inb)) addC(k, 'alb');
    if ((k.genes.deaf || 0) >= 2) addC(k, 'deaf');
    /* дитя, зачатое колдовским чадородием, часто родится белым */
    if (k.witchAlb && !hasC(k, 'alb') && R() < Math.min(0.5, 0.15 * k.witchAlb)) { addC(k, 'alb'); k.witchMark = true; }
    if (R() < 0.004 * boost) addC(k, 'cleft');
    if (R() < 0.005 * boost) addC(k, 'club');
    if (R() < 0.004 * boost) addC(k, 'epil');
    var polyPar = (parents || []).some(function (p) { return hasC(p, 'poly'); });
    if (R() < (polyPar ? 0.25 : 0.002)) addC(k, 'poly');
    k.cond.forEach(function (id) { var C = G.COND[id]; if (C && C.birth) out.push(C.birth); });
    if (k.witchMark) out.push('Повитуха, глянув на белое дитя, сплюнула через плечо: «Ведуньино чадородие. Она своё взяла».');
    if (k.cond.length) {
      if (inb >= 1 / 64) out.push('Старухи у колодца шепчутся: «Родня за родню пошла — вот и дитя такое. Поп не зря венчать не хотел».');
      G.lifeAdd('sickBorn');
      if (hasC(k, 'alb')) G.unlock && G.unlock('albinizm');
    }
    return out;
  };

  /* ---------- рождение человека ---------- */
  G.makePerson = function (F, o) {
    var k = { id: F.seq++, name: o.name || G.newName(F, o.sex), sex: o.sex, born: o.born === undefined ? G.S.abs : o.born,
      skill: o.skill || 0.25, busy: 0, done: 0, dowry: {}, dq: 0, married: null, tries: 0, cond: [] };
    ['par', 'mother', 'father', 'wife', 'away', 'inb', 'from', 'kinNote', 'witchAlb'].forEach(function (f) { if (o[f] !== undefined) k[f] = o[f]; });
    k.genes = o.genes || G.randGenes();
    F.kids.push(k);
    return k;
  };
  /* гены и инбридинг детей хозяйки */
  G.heroChildGenes = function () {
    var F = G.S.family, h = G.heroRec(), hus = F.husId !== undefined && F.husId !== null ? G.P(F.husId) : null;
    if (!F.husGenes) F.husGenes = G.randGenes();
    return { genes: G.childGenes(h.genes, hus ? hus.genes : F.husGenes), inb: hus ? G.inbOf(h.id, hus.id) : 0, parents: [h, hus].filter(Boolean) };
  };

  /* ---------- перевод старого сохранения ---------- */
  G.kinFix = function (F, S) {
    if (!F || F.kinV) return;
    S = S || G.S;
    var cur = F.gen || 1, d = S.dynasty || [], ids = {};
    F.heroes = [];
    for (var g = 1; g <= cur; g++) {
      ids[g] = g === 1 ? -1 : -g;
      var h = d.filter(function (x) { return x.gen === g; })[0];
      var rec = { id: ids[g], sex: 'f', hero: g, par: g === 1 ? null : ids[g - 1], name: g === cur ? F.name || '' : h ? h.name : '', born: g === cur ? F.heroBorn : h ? h.born : 0, cond: [] };
      if (rec.name === 'первая хозяйка') rec.name = '';
      if (g < cur && h) rec.dead = { y: h.y, age: h.age };
      F.heroes.push(rec);
    }
    F.heroId = ids[cur];
    F.kids.forEach(function (k) {
      var m = k.mom || (k.sib ? Math.max(1, cur - 1) : cur);
      k.par = ids[m] !== undefined ? ids[m] : ids[cur];
      k.mother = k.par;
      k.cond = k.cond || [];
      delete k.sib; delete k.mom;
    });
    /* задатки — сверху вниз по старшинству */
    F.husGenes = G.randGenes();
    var all = F.heroes.concat(F.kids).sort(function (a, b) { return a.born - b.born; });
    all.forEach(function (p) { var par = find(F, p.par); p.genes = par && par.genes ? G.childGenes(par.genes, G.randGenes()) : G.randGenes(); });
    /* дети выданных дочерей — теперь поимённо */
    F.kids.slice().forEach(function (k) {
      if (!k.married || !k.grand) return;
      var from = (k.married.at || S.abs - 48) + 40, span = Math.max(10, S.abs - from);
      for (var i = 0; i < k.grand; i++) {
        var sex = R() < 0.5 ? 'f' : 'm';
        var c = { id: F.seq++, name: G.pick(sex === 'f' ? G.NAMES_F : G.NAMES_M), sex: sex, born: Math.round(from + span * (i + R() * 0.6) / k.grand),
          skill: 0.25, busy: 0, done: 0, dowry: {}, dq: 0, married: null, tries: 0, par: k.id, mother: k.id, away: true, cond: [] };
        c.genes = G.childGenes(k.genes, G.randGenes());
        F.kids.push(c);
      }
    });
    if (F.grown) F.grownLegacy = F.grown;
    F.kinV = 1;
  };

  /* ---------- невесты для сына ---------- */
  G.groomOk = function (k) {
    var a = G.kidAge(k);
    if (k.sex !== 'm' || k.dead || k.away || k.married || a < 18 || a >= 50) return false;
    var w = k.spouse !== undefined ? G.P(k.spouse) : null;
    return !(w && !w.dead);
  };
  G.WED_COST = 30;
  /* после свадьбы в доме остаётся только сын хозяйки (и её муж); остальные ставят свою избу */
  G.staysHome = function (son) { var F = G.S.family, r = G.kinIJ(son.id, F.heroId); return son.id === F.husId || !!(r && r.j === 0 && r.i === 1); };
  G.brideCands = function (son, fresh) {
    var S = G.S, F = S.family;
    if (!fresh && son.cands && S.abs - son.cands.abs < YD) return son.cands.list;
    var out = [];
    var rel = F.kids.filter(function (k) {
      if (k.sex !== 'f' || k.dead || k.married || (k.wife !== undefined && k.wife !== null) || k.id === son.id || k.par === undefined) return false;
      var a = G.kidAge(k), r = G.kinIJ(k.id, son.id);
      return a >= 16 && a <= 30 && r && r.i >= 2 && r.j >= 2 && r.i <= 3 && r.j <= 3;
    }).sort(function (a, b) { return G.inbOf(b.id, son.id) - G.inbOf(a.id, son.id); });
    if (rel.length) {
      var b = rel[0], r = G.kinIJ(b.id, son.id);
      out.push({ id: b.id, name: b.name, age: G.kidAge(b), skill: b.skill || 0.4, inb: G.inbOf(b.id, son.id),
        kin: G.relWord(r.i, r.j, true) + ' жениха' + (b.away ? '' : ', живёт в этом же доме'), cost: G.WED_COST + 40, rich: true, cond: (b.cond || []).slice() });
    } else if (R() < 0.45) {
      out.push({ name: G.newName(F, 'f'), age: rint(16, 21), skill: G.rand(0.35, 0.7), inb: 1 / 64, far: true, genes: kinGenes(son.genes || {}),
        kin: 'троюродная сестра жениха — дальняя родня ' + G.pick(G.VILLAGES), cost: G.WED_COST + 20, rich: true, cond: [] });
    }
    while (out.length < 3) {
      var c = { name: G.newName(F, 'f'), age: rint(16, 22), skill: G.rand(0.3, 0.75), inb: 0, village: G.pick(G.VILLAGES), genes: G.randGenes(), cond: [], cost: G.WED_COST };
      if (R() < 0.18) { c.cond = [G.pick(['pock', 'lame', 'eye', 'club', 'poly'])]; c.cost = 15; }
      else if (R() < 0.22) { c.age = rint(G.OLD_BRIDE, 28); c.skill = G.rand(0.78, 0.92); c.cost = G.WED_COST - 10; }
      if (out.some(function (o) { return o.name === c.name; })) c.name = G.pick(G.NAMES_F);
      out.push(c);
    }
    son.cands = { abs: S.abs, list: out };
    return out;
  };
  G.brideLine = function (c) {
    var f = { sex: 'f', cond: c.cond };
    return c.name + ', ' + G.ageWord(c.age) + ' — ' + (c.kin || c.village) + '. Рукоделье: ' + G.qualityWord(c.skill).toLowerCase() +
      (c.cond.length ? '; ' + G.condWords(f) : '') + '. ' + (G.oldMaster(c.skill, c.age) ? 'Сваха: «Мастерица, каких поискать — холсты у неё хоть на ярмарку. Да засиделась в девках, ' + G.ageWord(c.age) + ' уж; родня рада отдать, и свадьбу просят скромную». ' : '') + (c.rich ? 'Приданое богатое — добро в роду остаётся.' : c.cond.length ? 'Приданое скромное, зато и свадьба дешевле.' : 'Приданое обычное.');
  };
  G.wedSon = function (son, c, events) {
    var S = G.S, F = S.family, w;
    S.coins = Math.max(0, S.coins - c.cost);
    if (c.id !== undefined) {
      w = G.P(c.id);
      if (!w || w.dead) return null;
      w.wife = son.id; w.away = false; w.standing = null;
      Object.keys(w.dowry || {}).forEach(function (r) { if (w.dowry[r]) G.add(r, w.dowry[r], w.dq / Math.max(1, G.dowryCount(w).have)); });
      w.dowry = {};
    } else {
      w = G.makePerson(F, { name: c.name, sex: 'f', born: S.abs - c.age * YD, skill: c.skill, wife: son.id, genes: c.genes, from: c.village || '', inb: undefined });
      w.cond = c.cond.slice();
      if (c.far) { w.farInb = c.inb; w.kinNote = c.kin; }
    }
    son.spouse = w.id; son.cands = null;
    /* сын хозяйки остаётся в большой семье; внук, брат, племянник, кузен — ставят свою избу */
    var out = !G.staysHome(son);
    if (out) { son.away = true; w.away = true; son.standing = null; w.standing = null; }
    w.gnext = S.abs + rint(30, 70);
    var q = 0.45 + 0.4 * c.skill;
    if (c.rich) { G.add('holst', 2, q); G.add('rushnik', 2, q); G.add('rubaha', 1, q); }
    else if (!c.cond.length) { G.add('holst', 1, q); G.add('beleno', 1, q); G.add('rushnik', 1, q); }
    else G.add('rushnik', 1, q);
    var rs = G.rel(son);
    F.log.push({ y: S.year, t: 'Женился ' + rs + ' ' + son.name + ' — на ' + G.prepF(c.name) + (c.inb ? ' (' + c.kin.split(' —')[0].split(',')[0] + ')' : '') });
    G.lifeAdd('sonWed');
    if (c.inb) G.lifeAdd('kinWed');
    var txt = [cap(rs) + ' ' + son.name + ' женился. Невеста — ' + G.brideLine(c),
      'Отгуляли свадьбу: ' + (c.cost ? 'стол и венчание обошлись в ' + G.kop(c.cost) + '. ' : '') + (out ? 'Молодые поставили свою избу на краю деревни — отделились своим двором. В гости ходить будут.' : 'Молодая вошла в дом снохой — теперь она помогает по хозяйству, как и все, а там пойдут и внуки.')];
    if (c.inb) txt.push(c.inb >= 1 / 16
      ? 'Поп поначалу венчать отказался: «Двоюродные — близкая кровь, церковь не велит». Разрешение пришлось выпрашивать у благочинного — отсюда и лишние копейки. Повитуха покачала головой: «От близкой родни дети, бывает, родятся хворыми — белыми, глухими, с заячьей губой».'
      : 'Родство дальнее, поп повенчал без спору. Только повитуха проворчала: «Своя кровь к своей — дети бывают хворые. Ну, Бог даст…»');
    if (events) events.push({ title: 'Свадьба: ' + son.name, text: txt });
    return { w: w, text: txt };
  };

  /* ---------- болезни хозяйки ---------- */
  G.HSICK = {
    prost: { name: 'Простуда', days: [2, 4], all: 0.1, text: 'Заложило нос, ломит голову — после мокрого стлища продуло.' },
    lihor: { name: 'Лихорадка', days: [3, 6], all: 0.25, text: 'То жар, то озноб; руки трясутся, всё валится.' },
    poyas: { name: 'Прострел в пояснице', days: [2, 5], phys: 0.3, age: 30, text: 'Наклонилась за снопом — и прострелило. Тяжёлого лучше не брать.' },
    zub: { name: 'Зубная боль', days: [1, 3], all: 0.08, text: 'Ноет зуб — щёку раздуло, ни спать, ни работать.' },
    glaza: { name: 'Глаза слезятся', days: [2, 4], fine: 0.2, text: 'От дыма и лучины глаза красные — нить двоится.' }
  };
  G.heroPen = function (jobId) {
    var F = G.S.family, pen = 0, why = [];
    if (!F) return { pen: 0, why: why };
    var h = G.heroRec(), cp = G.condPen(h, jobId);
    if (cp) { pen += cp; why.push(G.condWords(h) || 'хвори'); }
    if (F.sick) {
      var H = G.HSICK[F.sick.id], a = (H.all || 0) + (G.PHYS[jobId] || 0) * (H.phys || 0) + (G.FINE[jobId] || 0) * (H.fine || 0);
      if (a > 0) { pen += a; why.push(H.name.toLowerCase()); }
    }
    var age = G.heroAge();
    if (age >= 50 && G.FINE[jobId]) { pen += 0.06 + Math.min(0.1, (age - 50) * 0.01); why.push('глаза уже не те'); }
    if (age >= 58 && G.PHYS[jobId]) { pen += 0.08 * G.PHYS[jobId]; why.push('кости ломит'); }
    var mp = G.mutPen && G.mutPen(jobId);
    if (mp) { pen += mp.pen; why.push(mp.why); }
    return { pen: pen, why: why };
  };

  /* ---------- день родни: внуки, невестки, болезни, свадьбы, смерти в чужих семьях ---------- */
  var KSICK = [['простуда', 3, 5], ['лихорадка', 4, 7], ['понос', 2, 4], ['чесотка', 3, 6], ['корь', 5, 8], ['свинка', 4, 6]];
  /* любовь вне брака: незамужняя хозяйка или вдова */
  G.SINGLE_NIGHT = [
    'Ты вернулась под утро огородами, чтобы не скрипнуть калиткой. Мать — или свекровь, или сестра, кто там в доме — не спала: сидела у окна и ничего не сказала. Только перекрестилась, когда ты прошла мимо.',
    'Вы виделись на сеновале за его двором, а уходила ты задами, по меже, держа платок в руке. Собака у соседей залаяла — и смолкла. Пусть говорят, думаешь ты. Мужа у тебя нет, а жизнь — одна.',
    'Он ждал тебя у мельничной плотины, как уговорились. Домой ты шла, улыбаясь в темноту, и знала, что к утру всё село будет знать, где ты была. И не жалела.'
  ];
  G.BASTARD_GOSSIP = [
    'Живот уже не спрячешь — и село зашумело. У колодца бабы замолкают, когда ты подходишь, а за спиной шипят: «Без мужа, а брюхатая. Нагуляла». Ты носишь воду, глядя прямо перед собой.',
    'Староста зашёл будто по делу, а сам всё косился на твой живот. Уходя, сказал: «Срам-то какой, хозяйка. Хоть бы замуж скорей». Ты закрыла за ним дверь и долго стояла, прислонившись к ней спиной.',
    'Девки на посиделках перестали тебя звать, а парни — наоборот, стали подмигивать. Старухи плюют вслед. Только одна, старая бобылка с края деревни, принесла тебе мёду и сказала: «Не слушай никого. Дитя — оно всегда Божье».'
  ];
  G.BASTARD_BORN = [
    'Ребёнок родился — и в метрическую книгу его вписали «незаконнорождённым», без отчества по отцу. Батюшка выводил буквы медленно и молчал, а ты стояла рядом и держала дитя крепче, чем надо.',
    'Крестили без пира и без гостей: крёстную едва уговорили, крёстного нашли в соседней деревне. «Байстрюк», — сказал кто-то у церкви, не стесняясь. Ты не обернулась.',
    'Отец ребёнка пришёл посмотреть ночью, тайком, постоял у люльки и ушёл, ничего не обещая. А утром у твоего плетня кто-то вымазал дёгтем ворота. Ты отмыла их сама.'
  ];
  G.BASTARD_CHURCH = [
    'После службы батюшка задержал тебя у клироса. «Грех на тебе, дочь моя, — блуд. Дитя не виновато, а ты — да». Он наложил епитимью: сорок дней по сто поклонов и свеча за пять копеек. Ты поклонилась и пошла ставить свечу.',
    'Батюшка при всех велел тебе встать у дверей, а не со всеми, «пока не покаешься». Ты простояла так всю обедню, а бабы оборачивались. После службы он подошёл и сказал тише: «Кайся. Бог милостив — люди нет».',
    'На исповеди батюшка долго молчал, потом вздохнул: «Знаю, без мужа тяжело. Но так — не надо. Ради дитя не надо». Епитимья была лёгкая, а стыд — тяжёлый.'
  ];
  G.BASTARD_POKROV = [
    'Сваты на Покров прошли мимо твоего двора — к соседям. «Хозяйство-то доброе, — услышала ты за плетнём, — да с приплодом нагулянным. Кто ж возьмёт». Ты ушла в избу и не выходила до вечера.',
    'Сватья пришла, посидела, поглядела на люльку — и засобиралась: «Жених-то, видишь, родни своей боится. Говорят, не всякий чужое дитя растить станет». Ушла, даже квасу не допив.'
  ];
  /* ведунья вытравляет плод */
  G.ABORT_PRICE = 150;
  G.ABORT_SAY = [
    'Ведунья долго молчала, глядя в огонь, а потом достала с полки тёмный горшок. «Не первая ты и не последняя, — сказала она. — Пей до дна и не плачь при мне». Отвар был горький, как полынь, и пах болотом. К ночи тебя скрутило, а к утру всё кончилось.',
    'Ведунья не стала ни стыдить, ни расспрашивать: заперла дверь на засов, завесила окно и усадила тебя на лавку. Шептала долго, а потом дала отвар из спорыньи и пижмы. «Грех на мне — не на тебе, — сказала она. — Мне не впервой его носить».',
    '«Знаю, зачем пришла, — сказала ведунья, едва ты переступила порог. — По глазам вижу». Она истопила баню, напоила тебя травами и сидела рядом всю ночь, держа за руку. Утром отпустила домой, наказав три дня ничего не поднимать.'
  ];
  G.ABORT_AFTER = [
    'Домой ты шла медленно, держась за плетни. Никому ничего не сказала. Вечером легла пораньше и долго лежала, глядя в стену.',
    'Пару дней ты ходила бледная, работала через силу. Свекровь косилась, но молчала: может, догадалась, может, нет.'
  ];
  G.ABORT_HEAVY = [
    'Кровь не унималась три дня. Ведунья приходила ночами, поила травами и шептала над тобой, и на четвёртый день отпустило. «Едва вытянула, — сказала она. — Год жизни ушёл. И утроба отдыхать будет дольше».',
    'Тебя бил озноб, и жар не спадал неделю. Ведунья сказала, что так бывает, и что это ещё повезло. Ты выжила, но что-то в тебе надломилось: ты сама чувствуешь, что стала старше.'
  ];
  G.ABORT_CHURCH = [
    'На исповеди ты не смогла промолчать. Батюшка побледнел, долго молчал, а потом сказал глухо: «Душегубство это, дочь моя». Он наложил епитимью: год без причастия, поклоны каждый день и свеча за упокой. Ты поставила свечу — без имени.',
    'Батюшка, видно, всё понял по твоему лицу. После службы он подошёл и тихо сказал: «Не мне тебя судить. Но покаяться надо». Наложил епитимью — поклоны и свечу. Ты стояла перед иконой и не могла поднять глаз.'
  ];
  G.abortWhat = function () {
    var F = G.S.family, out = [];
    if (!F) return out;
    if (F.preg && (F.preg.known || G.pregDay() >= F.preg.reveal)) out.push({ k: 'main', label: 'дитя' + (F.preg.count > 1 ? ' (' + F.preg.count + ')' : ''), price: G.ABORT_PRICE });
    Object.keys(F.wombs || {}).forEach(function (t) { out.push({ k: 'womb:' + t, label: 'гнездо «' + G.MUT[t].name.toLowerCase() + '»', price: G.ABORT_PRICE }); });
    if (F.beast && !F.beast.born) out.push({ k: 'beast', label: G.BEAST[F.beast.type].what, price: 100 });
    return out;
  };
  G.witchAbort = function (k) {
    var S = G.S, F = S.family, item = G.abortWhat().filter(function (x) { return x.k === k; })[0], heavy = k !== 'beast' && R() < 0.1;
    S.coins -= item.price; G.lifeAdd('witch'); G.lifeAdd('witchCoins', item.price); G.lifeAdd('aborts');
    if (k === 'main') { F.preg = null; F.ail = null; F.strain = 0; F.lastBirth = S.abs - 20; F.nextC = null; F.nextFixed = false; }
    else if (k === 'beast') F.beast = null;
    else { var t = k.slice(5); delete F.wombs[t]; F.wombLock = F.wombLock || {}; F.wombLock[t] = S.abs + 10; }
    F.post = Math.max(F.post || 0, heavy ? 8 : 3);
    if (k === 'main') F.lockUntil = S.abs + (heavy ? 24 : 10);
    if (heavy) { F.lifeCut = (F.lifeCut || 0) + 1; G.lifeAdd('lifeCut', 1); }
    if (k !== 'beast') F.abortSin = (F.abortSin || 0) + 1;
    F.log.push({ y: S.year, t: 'Ведунья вытравила ' + item.label + (heavy ? ' — тяжело, −1 год жизни' : '') });
    return { price: item.price, heavy: heavy, beast: k === 'beast', text: G.pick(G.ABORT_SAY), after: G.pick(heavy ? G.ABORT_HEAVY : G.ABORT_AFTER) };
  };
  G.bastards = function () { var F = G.S.family; return F ? F.kids.filter(function (k) { return k.mother === F.heroId && !k.dead && (k.cond || []).indexOf('bastard') >= 0 && G.kidAge(k) < 16; }).length : 0; };
  G.churchShame = function () {
    var F = G.S.family; if (!F) return '';
    if (F.abortSin) { F.abortSin = 0; G.S.coins = Math.max(0, G.S.coins - 5); G.lifeAdd('penance'); F.log.push({ y: G.S.year, t: 'Епитимья за вытравленный плод' }); return G.pick(G.ABORT_CHURCH); }
    var ks = F.kids.filter(function (k) { return k.mother === F.heroId && !k.dead && !k.shamed && (k.cond || []).indexOf('bastard') >= 0; });
    if (!ks.length) return '';
    ks.forEach(function (k) { k.shamed = 1; });
    G.S.coins = Math.max(0, G.S.coins - 5); G.lifeAdd('penance');
    F.log.push({ y: G.S.year, t: 'Епитимья за дитя вне брака' });
    return G.pick(G.BASTARD_CHURCH);
  };
  G.bastardDay = function (events) {
    var S = G.S, F = S.family;
    if (F.single && F.preg && F.preg.known && !F.preg.shame && F.preg.lover) {
      F.preg.shame = 1; G.lifeAdd('bastardPregs');
      events.push({ title: 'Пошли пересуды', text: [G.pick(G.BASTARD_GOSSIP)] });
    }
    F.kids.forEach(function (k) {
      if (k.mother !== F.heroId || k.dead || k.bastardNews || (k.cond || []).indexOf('bastard') < 0) return;
      k.bastardNews = 1;
      events.push({ title: 'Дитя вне брака: ' + k.name, text: [G.pick(G.BASTARD_BORN), 'Отец — ' + (k.lover ? k.lover.name + ' (' + k.lover.who.split(',')[0] + ')' : 'не назван') + '. Всё село знает; сватать ' + (k.sex === 'f' ? 'её' : 'его') + ' будут неохотно.'] });
    });
  };
  var _fertK = G.fertile;
  G.fertile = function () {
    var S = G.S, F = S.family;
    if (F && F.single && F.lover && S.abs <= F.lover.until) return !!F.on && !F.preg && G.nOwn() < G.maxKids() && G.conceiveChance(G.heroAge()) > 0;
    return _fertK();
  };
  G.kinDay = function (events) {
    G.bastardDay(events);
    var S = G.S, F = S.family, winter = S.season === 3, hol = G.holiday(), pokrov = hol && hol.id === 'pokrov';
    G.psychDay(events);

    /* хозяйка хворает */
    if (F.sick) { F.sick.left--; if (F.sick.left <= 0) F.sick = null; }
    else if (!F.ail) {
      var hc = 0.005 * (winter ? 2 : 1) * (S.tools.banya ? 0.6 : 1) * (G.heroAge() >= 50 ? 1.5 : 1);
      if (R() < hc) {
        var pool = Object.keys(G.HSICK).filter(function (id) { return G.heroAge() >= (G.HSICK[id].age || 0); }), id = G.pick(pool), H = G.HSICK[id];
        F.sick = { id: id, left: rint(H.days[0], H.days[1]) };
        G.lifeAdd('sick');
        events.push({ title: 'Захворала: ' + H.name.toLowerCase(), text: [H.text, 'Ещё ' + G.days(F.sick.left) + ' работа будет даваться хуже. Отлежаться — лучшее лекарство' + (S.tools.banya ? ', а в бане и того скорее.' : '.')] });
      }
    }

    F.kids.slice().forEach(function (k) {
      if (k.dead || k.left) return;
      var a = G.kidAge(k), f = k.sex === 'f', home = !k.away && !k.married;
      /* временная хворь домочадцев */
      if (k.sick) { k.sick.left--; if (k.sick.left <= 0) k.sick = null; }
      else if (home && a >= 1 && R() < 0.0025 * (winter ? 2 : 1) * (S.tools.banya ? 0.7 : 1)) {
        var sk = G.pick(KSICK.filter(function (x) { return a < 14 || (x[0] !== 'корь' && x[0] !== 'свинка'); }));
        k.sick = { name: sk[0], left: rint(sk[1], sk[2]) };
        k.busy = Math.max(k.busy || 0, k.sick.left);
        if (a >= G.KID_WORK_AGE) events.push({ title: 'Захворал' + (f ? 'а ' : ' ') + k.name, text: [cap(G.rel(k)) + ' ' + k.name + ': ' + sk[0] + '. ' + G.days(k.sick.left) + ' не работни' + (f ? 'ца' : 'к') + ' — пусть лежит на печи.'] });
      }
      /* нажитые увечья и хвори — у живущих дома */
      if (home) {
        var y = 1 / YD;
        if (a < 10 && !hasC(k, 'pock') && R() < 0.012 * y) {
          if (R() < 0.3) { G.kidDies(k, events, 'оспа'); return; }
          addC(k, 'pock');
          events.push({ title: 'Оспа', text: [k.name + ' переболел' + (f ? 'а' : '') + ' оспой. Две недели метал' + (f ? 'ась' : 'ся') + ' в жару, но выжил' + (f ? 'а' : '') + ' — только лицо осталось в рябинах.'] });
        }
        if (a >= 1 && a < 3 && !hasC(k, 'rick') && R() < 0.02 * y) { addC(k, 'rick'); events.push({ title: 'Рахит', text: [k.name + ' поздно пошёл'.replace('пошёл', f ? 'пошла' : 'пошёл') + ', ножки кривые, головка потеет. Знахарка сказала: «Собачья старость — рахит. Солнышка бы ему побольше да молока»'.replace('ему', f ? 'ей' : 'ему') + '.'] }); }
        if (a >= 3 && a < 55 && !hasC(k, 'lame') && R() < 0.003 * y) {
          addC(k, 'lame');
          events.push({ title: 'Увечье', text: [k.name + ' ' + G.pick(f ? ['оступилась на мостках и сломала ногу', 'упала с полатей'] : ['сорвался с крыши, когда перекрывали солому', 'попал под бревно в лесу', 'упал с лошади']) + '. Кость срослась криво — теперь хромает.'] });
        }
        if (a >= 1 && !hasC(k, 'eye') && R() < 0.002 * y) {
          addC(k, 'eye');
          events.push({ title: 'Бельмо', text: [k.name + ': ' + G.pick(['искра из печи попала в глаз', 'кострика при трепании влетела в глаз и загноилась']) + '. Глаз затянуло бельмом.'] });
        }
      }
      /* выданные в чужие семьи девушки рода — тоже выходят замуж */
      if (k.away && f && !k.married && (k.wife === undefined || k.wife === null)) {
        if (!k.wedAge) k.wedAge = rint(17, 23);
        if (a >= k.wedAge && R() < 0.85 / YD) {
          k.married = { year: S.year, q: 0.6, at: S.abs }; k.grand = 0; k.gnext = S.abs + rint(50, 100);
          if (G.isClose(k)) F.log.push({ y: S.year, t: 'Вышла замуж ' + G.rel(k) + ' ' + k.name });
        }
      }
      /* дети у замужних женщин рода (в чужих семьях): дочери, внучки, сёстры, племянницы */
      if (k.married && k.gnext !== undefined && S.abs >= k.gnext) {
        var r = G.kinIJ(k.id, F.heroId);
        if (a >= 45 || (k.grand || 0) >= (k.fert ? 16 : 12) || !r || r.j > 1 || r.i !== 1 || F.kids.length > 400) { k.gnext = undefined; return; }
        k.grand = (k.grand || 0) + 1; k.gnext = S.abs + Math.round(rint(85, 105) / (k.fert || 1));
        if (!k.hus) k.hus = G.randGenes();
        var c = G.makePerson(F, { sex: R() < 0.5 ? 'f' : 'm', par: k.id, mother: k.id, away: true, genes: G.childGenes(k.genes, k.hus), witchAlb: k.fert ? 1 : undefined });
        G.rodGift(c, [k]);
        if (k.multi && R() < 0.3) { k.grand++; var c2 = G.makePerson(F, { sex: R() < 0.5 ? c.sex : (c.sex === 'f' ? 'm' : 'f'), par: k.id, mother: k.id, away: true, genes: G.childGenes(k.genes, k.hus) }); G.rodGift(c2, [k]); G.bornWith(c2, [k]); F.log.push({ y: S.year, t: 'У ' + G.genName(k.name, 'f') + ' двойня: ' + c.name + ' и ' + c2.name }); }
        var notes = G.bornWith(c, [k]), cr = G.rel(c), cf = c.sex === 'f';
        if (G.isClose(c)) events.push({ title: (cf ? 'Родилась ' : 'Родился ') + cr, text: ['У ' + G.genName(k.name, 'f') + ' (' + G.rel(k) + ') ' + (cf ? 'родилась дочка' : 'родился сын') + ' — ' + c.name + '.' + (r.j === 0 && r.i === 1 ? ' Внуков у тебя теперь — ' + G.grandTotal() + '.' : '')].concat(notes) });
        else F.log.push({ y: S.year, t: 'У ' + G.genName(k.name, 'f') + ' родил' + (cf ? 'ась дочь ' : 'ся сын ') + c.name });
      }
      /* невестка в доме рожает внуков */
      if (k.wife !== undefined && k.wife !== null && k.gnext !== undefined && S.abs >= k.gnext) {
        var hus = G.P(k.wife);
        var hr = hus && G.kinIJ(hus.id, F.heroId);
        if (!hus || hus.dead || hus.id === F.heroId || a >= 45 || G.childrenOf(k.id).length >= 12 || F.kids.length > 400 ||
          (k.away && !(hr && hr.i === 1 && hr.j <= 1))) { k.gnext = undefined; return; }
        var fz = Math.max(hus.fert || 1, k.fert || 1);
        k.gnext = S.abs + Math.round(rint(80, 110) / fz);
        if (a < 17) return;
        var inb = k.par !== undefined ? G.inbOf(hus.id, k.id) : k.farInb || 0;
        var n = k.multi ? (R() < 0.08 ? 3 : R() < 0.3 ? 2 : 1) : R() < 0.06 ? 2 : 1, born = [];
        for (var i = 0; i < n; i++) {
          var ch = G.makePerson(F, { sex: R() < 0.5 ? 'f' : 'm', par: hus.id, father: hus.id, mother: k.id, away: k.away || undefined, genes: G.childGenes(hus.genes, k.genes), inb: inb || undefined, witchAlb: fz > 1 ? 1 : undefined });
          G.rodGift(ch, [hus, k]);
          born.push({ k: ch, notes: G.bornWith(ch, [hus, k]) });
        }
        G.lifeAdd('grandHome', n);
        var first = born[0].k, ttl = n > 1 ? (n === 3 ? 'Тройня у ' : 'Двойня у ') + G.genName(k.name, 'f') : (first.sex === 'f' ? 'Родилась ' : 'Родился ') + G.rel(first);
        var txt = [cap(G.rel(k)) + ' ' + k.name + ' родила ' + (n > 1 ? (n === 3 ? 'тройню: ' : 'двойню: ') + born.map(function (b) { return b.k.name; }).join(', ') : (first.sex === 'f' ? 'дочку' : 'сына') + ' — ' + first.name) + '. Отец — ' + G.rel(hus) + ' ' + hus.name + '.'];
        born.forEach(function (b) { txt = txt.concat(b.notes); });
        if (!G.isClose(first)) { F.log.push({ y: S.year, t: ttl + ': ' + born.map(function (b) { return b.k.name; }).join(', ') }); return; }
        if (R() < 0.012 * n) { events.push({ title: ttl, text: txt }); G.kidDies(k, events, 'умерла родами'); return; }
        events.push({ title: ttl, text: txt });
      }
      /* смерть тех, кто живёт не в доме (дома — смотрит familyDay) */
      if (!home && R() < 1 - Math.pow(1 - G.childDeath(k, a), 1 / YD)) G.kidDies(k, events);
    });

    /* Покров: сыновей от двадцати лет женят и без тебя */
    if (pokrov) {
      F.kids.filter(function (k) { return G.groomOk(k) && G.kidAge(k) >= 20; }).forEach(function (k) {
        if (R() > 0.55) return;
        var cs = G.brideCands(k, true), c = cs[0].inb && R() < 0.2 ? cs[0] : G.pick(cs.filter(function (x) { return !x.inb; }));
        G.wedSon(k, c, events);
      });
    }
  };

  /* ---------- наследницы: дочери, внучки, правнучки ---------- */
  /* Первыми — те, с кем род скорее продолжится: от 16 до 40 лет, потом подростки, потом малые, потом старшие.
     Если ни дочерей, ни внучек нет — дом может принять сестра или племянница, что живёт в доме. */
  G.heirs = function () {
    var F = G.S.family;
    var list = F.kids.filter(function (k) { return k.sex === 'f' && !k.dead && !k.left && G.isDesc(k); });
    if (!list.length) list = F.kids.filter(function (k) {
      if (k.sex !== 'f' || k.dead || k.away || k.married || k.par === undefined) return false;
      var r = G.kinIJ(k.id, F.heroId); return r && r.j === 1 && r.i <= 2;
    });
    var deg = function (k) { return G.kinIJ(k.id, F.heroId).i; };
    var rank = function (k) { var a = G.kidAge(k); return a >= 16 && a <= 40 ? 0 : a >= 12 && a < 16 ? 1 : a < 12 ? 2 : 3; };
    var wed = function (k) { return k.married || (k.wife !== undefined && k.wife !== null) ? 0 : 1; };
    return list.sort(function (a, b) { return rank(a) - rank(b) || deg(a) - deg(b) || wed(a) - wed(b) || a.born - b.born; });
  };
  function expFor(skill) { return skill <= 0.5 ? 0 : Math.round(-22 * Math.log(1 - Math.min(0.97, (skill - 0.5) / 0.47))); }
  G.succeed = function (kid) {
    var S = G.S, F = S.family, age = G.heroAge(), relWas = G.rel(kid), heirName = kid.name;
    var husRec = kid.wife !== undefined && kid.wife !== null ? G.P(kid.wife) : null;
    var wasMarried = !!kid.married || !!(husRec && !husRec.dead);
    G.archiveHero(age);
    var old = G.heroRec();
    old.dead = old.dead || { y: S.year, age: age, abs: S.abs };
    /* опыт: часть умения матери (бабушки) перенята, своё — по тому, что делала сама */
    var exp = {};
    Object.keys(S.exp || {}).forEach(function (id) { exp[id] = Math.round(S.exp[id] * 0.35); });
    G.KID_JOBS.f.forEach(function (id) { exp[id] = Math.max(exp[id] || 0, expFor(kid.skill) + Math.round((kid.done || 0) / 4)); });
    S.exp = exp;
    /* её дети: младше восемнадцати переезжают с ней, взрослые остаются своими семьями */
    var moved = 0, grown = 0;
    G.childrenOf(kid.id).forEach(function (c) {
      if (c.dead || !c.away) return;
      if (G.kidAge(c) < 18) { c.away = false; moved++; } else grown++;
    });
    /* муж */
    if (husRec && !husRec.dead) { F.husId = husRec.id; F.husGenes = null; }
    else { F.husId = null; F.husGenes = kid.hus || G.randGenes(); }
    /* её дети ведутся по ней: род идёт по хозяйкам */
    G.childrenOf(kid.id).forEach(function (c) { if (c.par !== kid.id) { c.father = c.father !== undefined ? c.father : c.par; c.par = kid.id; } });
    /* из списка родни — в хозяйки */
    F.kids = F.kids.filter(function (k) { return k !== kid; });
    kid.hero = (F.gen || 1) + 1;
    delete kid.wife; delete kid.away; kid.standing = null;
    F.heroes.push(kid);
    F.heroId = kid.id; F.name = heirName; F.heroBorn = kid.born; F.gen = (F.gen || 1) + 1;
    /* раздел: женатые братья, дядья и кузены новой хозяйки уходят своими дворами */
    var split = 0;
    F.kids.forEach(function (m) {
      if (m.sex !== 'm' || m.dead || m.away || m.id === F.husId || G.isDesc(m)) return;
      var w = m.spouse !== undefined ? G.P(m.spouse) : null;
      if (!w || w.dead || w.away) return;
      split++;
      m.away = true; w.away = true; m.standing = null; w.standing = null;
      F.kids.forEach(function (c) { if ((c.par === m.id || c.mother === w.id) && !c.dead && !c.married && c.id !== F.husId && !G.isDesc(c)) { c.away = true; c.standing = null; } });
    });
    if (split) F.log.push({ y: S.year, t: 'Раздел: ' + split + ' ' + G.plural(split, 'семья', 'семьи', 'семей') + ' родни отделились своими дворами' });
    var own = G.ownKids();
    F.preg = null; F.ail = null; F.sick = null; F.strain = 0; F.post = 0;
    F.lastBirth = own.length ? Math.max.apply(null, own.map(function (k) { return k.born; })) : -999;
    F.lockUntil = undefined; F.nextC = null; F.nextFixed = false; F.nextCp = undefined; F.bless = null;
    F.sexWish = null; F.multiWish = null; F.shortNurse = false; F.weakUntil = 0; F.mwBan = 0; F.losses = 0; F.grown = 0;
    F.maxKids = null; F.noGap = false; F.fert = kid.fert || null; F.witchAlb = kid.fert ? 1 : null;
    F.fertExt = 0; F.lifeCut = 0; F.mut = null; F.mut2 = null; F.mutMore = []; F.taintB = null; F.cursed = false; F.splitWomb = false; F.wombs = {}; F.wombLock = {}; F.doomAt = null; F.lastWitch = null; F.abortSin = 0; F.hideUntil = 0; F.bodyLv = 0; F.beast = null; F.beastAfter = 0; F.heartCall = false; F.taint5 = null; F.mutAche = 0; F.taint = 0; F.mutPts = {}; F.mutLine = kid.mutLine || null;
    F.multi = kid.multi || null; F.multiRod = kid.multi || null; F.womb = kid.womb || null; F.wombRod = kid.womb || null; F.lover = null;
    F.life = { pregs: own.length, births: own.length, twins: 0, triplets: 0, hard: 0, mw: 0, mwCoins: 0, potion: 0, sexAm: 0, multiAm: 0, haste: 0, svc: 0, church: 0, palomnik: 0, prayCoins: 0, lossSeen: 0 };
    F.single = !wasMarried; F.wedAbs = wasMarried ? (kid.married ? kid.married.at : S.abs) : undefined;
    Object.keys(kid.dowry || {}).forEach(function (r) { if (kid.dowry[r]) G.add(r, kid.dowry[r], kid.dq / Math.max(1, G.dowryCount(kid).have)); });
    kid.dowry = {};
    F.pendingHeir = false;
    F.log.push({ y: S.year, t: 'Хозяйкой в доме стала ' + heirName + ' (' + relWas + ' прежней хозяйки)' + (kid.married ? ' — вернулась с мужем' + (moved ? ' и детьми' : '') : '') });
    if (grown) F.log.push({ y: S.year, t: 'Взрослые дети ' + G.gen(heirName) + ' (' + grown + ') остались своими семьями' });
    return { name: heirName, married: wasMarried, kids: moved, grown: grown, age: G.heroAge(), rel: relWas, inHouse: !!husRec, split: split };
  };

  /* заговоры ведуньи на род передаются детям от любого из родителей */
  G.rodGift = function (c, parents) {
    parents.forEach(function (p) { if (p && p.multi) c.multi = 1; if (p && p.womb) c.womb = 1; });
  };

  /* ---------- измена мужу ----------
     Только взрослые: и хозяйке, и мужчине не меньше восемнадцати.
     Сезон (12 дней) после греха, если понесёт, — понесёт от него. Ребёнок записан на мужа;
     муж может догадаться — у каждого такого ребёнка за всю жизнь 7 из 100. Узнав, в 80 случаях из 100 прощает. */
  G.AFFAIR_DAYS = 12; G.AFFAIR_REVEAL = 0.07; G.AFFAIR_KEEP = 0.8;
  G.canAffair = function () {
    var F = G.S.family, a = G.heroAge();
    if (!F) return 'Ты не замужем — и изменять некому.';
    if (F.single) { if (!(G.S.chapter >= 1 || G.S.finished)) return 'Сперва — хозяйство.'; }
    else if (!G.married()) return 'Ты не замужем — и изменять некому.';
    if (a < 18) return 'Рано тебе.';
    if (a >= 55 + G.fertExt()) return 'Не те уж годы.';
    return null;
  };
  var LOVER_WHO = ['сосед', 'вдовый сосед', 'мельник', 'кузнец', 'коробейник', 'пастух', 'приказчик из уезда', 'солдат на постое', 'плотник из артели'];
  G.loverCands = function () {
    var S = G.S, F = S.family, out = [];
    F.kids.forEach(function (k) {
      if (k.sex !== 'm' || k.dead || k.id === F.husId) return;
      var a = G.kidAge(k), r = G.kinIJ(k.id, F.heroId);
      if (a < 18 || a > 65 || !r) return;
      if ((r.i === 1 && r.j === 1) || (r.i === 2 && r.j === 1)) out.push({ id: k.id, name: k.name, age: a, kin: true, who: G.rel(k) + (k.away ? ', живёт своим двором' : ', в этом же доме') });
    });
    if (!F.loverPool || S.abs - F.loverPool.abs >= G.AFFAIR_DAYS) {
      var used = {}, pool = [];
      for (var i = 0; i < 3; i++) {
        var nm = G.newName(F, 'm'); if (used[nm]) nm = G.pick(G.NAMES_M); used[nm] = 1;
        pool.push({ name: nm, age: rint(20, 48), who: G.pick(LOVER_WHO) + ' ' + G.pick(G.VILLAGES), genes: G.randGenes() });
      }
      F.loverPool = { abs: S.abs, list: pool };
    }
    return out.concat(F.loverPool.list);
  };
  G.loverLine = function (c) { return c.name + ', ' + G.ageWord(c.age) + ' — ' + c.who + (c.kin ? '. Родная кровь: дети от него чаще родятся с врождёнными хворями.' : '.'); };
  G.affair = function (c, forced) {
    var S = G.S, F = S.family;
    F.lover = { id: c.id, name: c.name, who: c.who, kin: !!c.kin, genes: c.genes || null, until: S.abs + G.AFFAIR_DAYS };
    G.lifeAdd('affairs'); if (forced) G.lifeAdd('affairsWomb');
    F.log.push({ y: S.year, t: 'Согрешила с ' + G.insName(c.name, 'm') + ' (' + c.who.split(',')[0] + ')' });
    var conc = false;
    if (forced && G.fertile() && S.abs >= G.lockUntil() && F.post === 0 && R() < 0.45) { F.nextC = S.abs + 1; F.nextFixed = true; conc = true; }
    return { conc: conc };
  };
  /* гены ребёнка, если отец — не муж */
  G.loverChildGenes = function (L) {
    var h = G.heroRec(), lr = L.id !== undefined && L.id !== null ? G.P(L.id) : null;
    return { genes: G.childGenes(h.genes, lr ? lr.genes : (L.genes || G.randGenes())), inb: lr ? G.inbOf(h.id, lr.id) : 0, parents: [h, lr].filter(Boolean) };
  };
  G.wedKey = function () { var F = G.S.family; return F.wedAbs === undefined ? -1 : F.wedAbs; };
  /* каждый день: зов крепкой утробы, догадки мужа */
  G.affairDay = function (events) {
    var S = G.S, F = S.family;
    if (F.lover && S.abs > F.lover.until) F.lover = null;
    if (F.womb && !F.single && !F.preg && !G.canAffair() && R() < 0.02) {
      var cs = G.loverCands(), kin = cs.filter(function (c) { return c.kin; }), str = cs.filter(function (c) { return !c.kin; });
      var c = kin.length && R() < 0.25 ? G.pick(kin) : G.pick(str);
      var r = G.affair(c, true);
      events.push({ title: 'Зов утробы', text: ['Заговорённая утроба не даёт покоя: муж её не утоляет, и тянет, и ноет, и сна нет. Ты и сама не поняла, как всё вышло, — ' + G.loverLine(c),
        'Устоять не было сил: так ведунья и предупреждала. ' + (r.conc ? 'Сердце подсказывает — не пустым это кончится.' : 'Сезон теперь гляди: понесёшь — так от него.')] });
    }
    F.kids.forEach(function (k) {
      if (k.revealAt === undefined || S.abs < k.revealAt) return;
      delete k.revealAt;
      if (k.dead || F.single || G.wedKey() !== k.wedAt) return;
      var who = k.lover ? k.lover.name : 'чужого';
      if (R() < G.AFFAIR_KEEP) {
        k.known = 1; G.lifeAdd('affairsSeen');
        F.log.push({ y: S.year, t: 'Муж узнал, что ' + k.name + ' — не его' + (k.sex === 'f' ? ' дочь' : ' сын') + ', и простил' });
        events.push({ title: 'Муж догадался', text: ['Глядел муж на ' + G.accName(k.name, k.sex) + ' — да и понял: ' + (k.sex === 'f' ? 'не его дочь' : 'не его сын') + '. Похож-то на ' + G.accName(who, 'm') + '.',
          'Три дня молчал, на четвёртый сказал: «Что было — то было. Растили вместе — значит, мой». Брак сохранили, но холод в избе ещё долго стоял.'] });
      } else {
        var hr = F.husId !== undefined && F.husId !== null ? G.P(F.husId) : null;
        if (hr) { hr.away = true; hr.left = 1; hr.standing = null; }
        F.husId = null; F.husGenes = null; F.single = true; F.wedAbs = undefined; F.lover = null;
        k.known = 1; G.lifeAdd('affairsSeen');
        F.log.push({ y: S.year, t: 'Муж узнал про ' + G.accName(k.name, k.sex) + ' и ушёл из дома' });
        events.push({ title: 'Муж ушёл', text: ['Муж узнал, что ' + k.name + ' — ' + (k.sex === 'f' ? 'не его дочь' : 'не его сын') + '. Не кричал, не бил — собрал котомку и ушёл к своей родне.',
          'Ты теперь одна. Покров придёт — может, и сосватают снова: хозяйство с домом — невеста завидная.'] });
      }
    });
  };

  /* ---------- колдунья (ведунья с болота) ----------
     Берёт деньги за то, чего не даст ни Бог, ни повитуха. Всё, что от неё про детей, — с изъяном:
     дети чаще родятся белыми, а у того, на ком колдовали, может помутиться разум. */
  G.WITCH = {
    visit: 5,
    many: function () { var F = G.S.family; return 600 + 200 * Math.max(0, ((F.maxKids || 15) - 15) / 5); },
    kidsFert: function () { return 200 + 60 * G.ownKids().filter(function (k) { return !k.dead && !k.fert; }).length; },
    skip: 800, age: 250, skill: 200, quad: 1500,
    extend: function () { var F = G.S.family; return 500 + 250 * ((F.fertExt || 0) / 5); }, EXT: 5, EXT_MAX: 20, multiSelf: 500, wombSelf: 400,
    multiRod: function () { return 200 + 60 * G.ownKids().filter(function (k) { return !k.dead && !k.multi; }).length; },
    wombRod: function () { return 200 + 60 * G.ownKids().filter(function (k) { return !k.dead && !k.womb; }).length; },
    fertSelf: function () { var F = G.S.family; return (F.fert || 1) < 1.6 ? 400 : 700; }, FERT: [1.6, 2.5],
    noGap: 900,
    psychRisk: 0.2
  };
  /* душевная хворь проявится не сразу: через сезон-другой */
  function psychRoll(p, risk, why) {
    var F = G.S.family;
    if (R() >= risk) return false;
    F.psychQ = F.psychQ || [];
    F.psychQ.push({ id: p ? p.id : F.heroId, at: G.S.abs + rint(6, 40), why: why });
    return true;
  }
  G.kinNews = [];
  G.psychDay = function (events) {
    var S = G.S, F = S.family;
    (F.psychQ || []).slice().forEach(function (q) {
      if (S.abs < q.at) return;
      F.psychQ.splice(F.psychQ.indexOf(q), 1);
      var p = G.P(q.id);
      if (!p || p.dead) return;
      var pool = G.PSYCH.filter(function (id) { return !hasC(p, id) && (id !== 'slab' || q.why === 'age'); });
      if (!pool.length) return;
      var id = G.pick(pool), C = G.COND[id], me = p.id === F.heroId, f = p.sex === 'f';
      addC(p, id);
      G.lifeAdd('psych');
      G.kinNews.push((me ? 'У тебя' : 'У ' + G.genName(p.name, p.sex) + ' (' + G.rel(p) + ')') + ' началась душевная хворь: ' + C.name + '.');
      G.unlock('vedunya');
      events.push({ title: me ? 'Помутилось на душе' : 'Душевная хворь: ' + p.name,
        text: [(me ? 'С тобой' : 'С ' + (f ? 'ней' : 'ним') + ' — ' + G.rel(p) + ' ' + p.name + ' — ') + 'стало твориться неладное: ' + C.name + '. ' + gtxt(C.card, f),
          'Старухи шепчутся: «Ведуньино дело. Она за колдовство душой берёт». Батюшка велит молиться; лекарства от этого нет.'] });
    });
    /* припадки кликуш и лунатиков: день не работник */
    F.kids.forEach(function (k) {
      if (k.dead || k.away || !k.cond) return;
      k.cond.forEach(function (id) { var C = G.COND[id]; if (C && C.fits && R() < C.fits) k.busy = Math.max(k.busy || 0, 1); });
    });
  };
  /* четверня: только если уже понесла и срок не дальше шестого месяца */
  G.witchQuadBlock = function () {
    var F = G.S.family, p = F && F.preg;
    if (!p || !p.known) return 'нет беременности';
    if ((p.count || 1) >= 4) return 'уже четверо';
    if (G.pregDay() >= 24) return 'поздно: только до седьмого месяца';
    if (G.nOwn() + 4 > G.maxKids()) return 'больше детей не будет — сперва чадородие сверх меры';
    return null;
  };
  G.witchQuad = function () {
    var F = G.S.family, p = F.preg, price = G.WITCH.quad;
    G.S.coins -= price;
    p.count = 4; p.cknown = true; p.svc = true; p.witch = true;
    G.lifeAdd('witch'); G.mutAdd('quad'); G.lifeAdd('witchCoins', price);
    var mad = psychRoll(null, G.WITCH.psychRisk, 'fert');
    F.log.push({ y: G.S.year, t: 'Ведунья нашептала четверню (' + G.kop(price) + ')' });
    G.unlock('dvoynya');
    return { price: price, mad: mad, left: G.pregTerm() - G.pregDay() };
  };
  /* многоплодие себе: двойни, тройни и даже четверни чаще; колдовское — значит, и белые дети чаще */
  G.witchMultiSelf = function () {
    var F = G.S.family, price = G.WITCH.multiSelf;
    G.S.coins -= price; F.multi = 1; F.witchAlb = (F.witchAlb || 0) + 1;
    G.lifeAdd('witch'); G.mutAdd('multiSelf'); G.lifeAdd('witchCoins', price);
    var mad = psychRoll(null, G.WITCH.psychRisk, 'fert');
    F.log.push({ y: G.S.year, t: 'Ведунья заговорила на многоплодие (' + G.kop(price) + ')' });
    return { price: price, mad: mad };
  };
  /* многоплодие роду: всем детям, а от них — их детям */
  G.witchMultiRod = function () {
    var F = G.S.family, price = G.WITCH.multiRod(), n = 0;
    G.S.coins -= price; F.multiRod = 1;
    G.ownKids().forEach(function (k) { if (k.dead || k.multi) return; k.multi = 1; n++; psychRoll(k, G.WITCH.psychRisk, 'fert'); });
    G.lifeAdd('witch'); G.mutAdd('multiRod'); G.lifeAdd('witchCoins', price);
    F.log.push({ y: G.S.year, t: 'Ведунья заговорила род на многоплодие (' + G.kop(price) + ')' });
    return { price: price, n: n };
  };
  /* крепкая утроба: скинуть не больше 5 из 100; утробу тянет — муж её не утоляет */
  G.witchWombSelf = function () {
    var F = G.S.family, price = G.WITCH.wombSelf;
    G.S.coins -= price; F.womb = 1;
    G.lifeAdd('witch'); G.mutAdd('wombSelf'); G.lifeAdd('witchCoins', price);
    var mad = psychRoll(null, G.WITCH.psychRisk, 'fert');
    F.log.push({ y: G.S.year, t: 'Ведунья заговорила утробу на крепость (' + G.kop(price) + ')' });
    return { price: price, mad: mad };
  };
  G.witchWombRod = function () {
    var F = G.S.family, price = G.WITCH.wombRod(), n = 0;
    G.S.coins -= price; F.wombRod = 1;
    G.ownKids().forEach(function (k) { if (k.dead || k.womb) return; k.womb = 1; n++; psychRoll(k, G.WITCH.psychRisk, 'fert'); });
    G.lifeAdd('witch'); G.mutAdd('wombRod'); G.lifeAdd('witchCoins', price);
    F.log.push({ y: G.S.year, t: 'Ведунья заговорила утробы всего рода (' + G.kop(price) + ')' });
    return { price: price, n: n };
  };
  /* продлить чадородие на 5 лет — ценой пяти лет жизни */
  G.witchExtendBlock = function () {
    var F = G.S.family;
    if (!F) return 'нет семьи';
    if ((F.fertExt || 0) >= G.WITCH.EXT_MAX) return 'больше не продлить — и так отдала ' + G.ageWord(F.lifeCut || 0);
    if (G.heroAge() + (F.lifeCut || 0) + G.WITCH.EXT >= 75) return 'жизни на это уже не хватит';
    return null;
  };
  G.witchExtend = function () {
    var F = G.S.family, price = G.WITCH.extend(), n = G.WITCH.EXT;
    G.S.coins -= price;
    F.fertExt = (F.fertExt || 0) + n; F.lifeCut = (F.lifeCut || 0) + n;
    F.witchAlb = (F.witchAlb || 0) + 1;
    F.nextC = null; F.nextFixed = false;
    G.lifeAdd('witch'); G.mutAdd('extend'); G.lifeAdd('witchCoins', price); G.lifeAdd('lifeCut', n);
    var mad = psychRoll(null, G.WITCH.psychRisk, 'fert');
    F.log.push({ y: G.S.year, t: 'Ведунья продлила чадородие на ' + G.ageWord(n) + ' — за ' + G.ageWord(n) + ' жизни (' + G.kop(price) + ')' });
    return { price: price, mad: mad, ext: F.fertExt, cut: F.lifeCut, until: 55 + F.fertExt };
  };
  G.witchMany = function () {
    var F = G.S.family, price = G.WITCH.many();
    G.S.coins -= price;
    F.maxKids = (F.maxKids || G.MAX_KIDS) + 5;
    F.witchAlb = (F.witchAlb || 0) + 1;
    G.lifeAdd('witch'); G.mutAdd('many'); G.lifeAdd('witchCoins', price);
    var mad = psychRoll(null, G.WITCH.psychRisk, 'fert');
    F.log.push({ y: G.S.year, t: 'Ходила к ведунье за чадородием сверх меры (' + G.kop(price) + ')' });
    return { price: price, mad: mad, max: F.maxKids };
  };
  /* заговор на чадородие себе: понести легче — сначала в полтора раза с лишком, потом в два с половиной */
  G.witchFertBlock = function () {
    var F = G.S.family;
    if (!G.married()) return 'нужен муж';
    if ((F.fert || 1) >= G.WITCH.FERT[1]) return 'сильнее уже не заговорить';
    return null;
  };
  G.witchFertSelf = function () {
    var F = G.S.family, price = G.WITCH.fertSelf();
    G.S.coins -= price;
    F.fert = (F.fert || 1) < G.WITCH.FERT[0] ? G.WITCH.FERT[0] : G.WITCH.FERT[1];
    F.witchAlb = (F.witchAlb || 0) + 1; F.nextC = null; F.nextFixed = false;
    G.lifeAdd('witch'); G.mutAdd('fertSelf'); G.lifeAdd('witchCoins', price);
    var mad = psychRoll(null, G.WITCH.psychRisk, 'fert');
    F.log.push({ y: G.S.year, t: 'Ведунья заговорила тебя на чадородие (×' + String(F.fert).replace('.', ',') + ', ' + G.kop(price) + ')' });
    return { price: price, mad: mad, fert: F.fert };
  };
  /* беременность без перерыва: после родов не кормишь и не оправляешься — на другой же день понесёшь снова */
  G.witchNoGap = function () {
    var F = G.S.family, price = G.WITCH.noGap;
    G.S.coins -= price;
    F.noGap = true; F.witchAlb = (F.witchAlb || 0) + 1;
    if (!F.preg && G.S.abs < G.lockUntil()) { F.lockUntil = G.S.abs; F.post = 0; F.nextC = G.S.abs + 1; F.nextFixed = true; }
    G.lifeAdd('witch'); G.mutAdd('noGap'); G.lifeAdd('witchCoins', price);
    var mad = psychRoll(null, G.WITCH.psychRisk, 'fert');
    F.log.push({ y: G.S.year, t: 'Ведунья заговорила тебя носить без перерыва (' + G.kop(price) + ')' });
    return { price: price, mad: mad };
  };
  G.witchNoGapOff = function () {
    var F = G.S.family; F.noGap = false;
    F.log.push({ y: G.S.year, t: 'Ведунья сняла заговор «без перерыва»' });
  };
  G.witchKidsFert = function () {
    var F = G.S.family, price = G.WITCH.kidsFert(), list = G.ownKids().filter(function (k) { return !k.dead && !k.fert; }), mad = [];
    G.S.coins -= price;
    list.forEach(function (k) { k.fert = 1.6; if (psychRoll(k, G.WITCH.psychRisk, 'fert')) mad.push(k.name); });
    G.lifeAdd('witch'); G.mutAdd('kidsFert'); G.lifeAdd('witchCoins', price);
    F.log.push({ y: G.S.year, t: 'Ведунья заговорила на чадородие всех детей (' + list.length + ')' });
    return { price: price, n: list.length, mad: mad };
  };
  G.witchAge = function (k) {
    var price = G.WITCH.age, a0 = G.kidAge(k);
    G.S.coins -= price;
    k.born -= 3 * YD;
    if (G.kidAge(k) > G.KID_WORK_AGE) k.skill = Math.min(0.92, k.skill + 0.02 * Math.max(0, G.kidAge(k) - Math.max(a0, G.KID_WORK_AGE)));
    var mad = psychRoll(k, 0.25, 'age');
    G.lifeAdd('witch'); G.mutAdd('age'); G.lifeAdd('witchCoins', price);
    G.S.family.log.push({ y: G.S.year, t: 'Ведунья прибавила ' + G.dat(k.name) + ' три года: было ' + G.ageWord(a0) + ', стало ' + G.ageWord(G.kidAge(k)) });
    return { price: price, from: a0, to: G.kidAge(k), mad: mad };
  };
  G.witchSkill = function (id) {
    var S = G.S, price = G.WITCH.skill;
    S.coins -= price;
    S.exp = S.exp || {};
    S.exp[id] = (S.exp[id] || 0) + 20;
    G.lifeAdd('witch'); G.mutAdd('skill'); G.lifeAdd('witchCoins', price);
    return { price: price };
  };

  /* ---------- древо ---------- */
  /* mode 'line' — линия хозяек, их братья и сёстры и все потомки нынешней хозяйки; 'all' — весь род */
  G.tree = function (mode) {
    var F = G.S.family;
    G.kinFix(F);
    G.heroRec();
    var all = F.heroes.concat(F.kids), chain = G.anc(F.heroId);
    var count = function (id) { var n = 0; all.forEach(function (c) { if (c.par === id) n += 1 + count(c.id); }); return n; };
    var node = function (p) {
      var kids = all.filter(function (c) { return c.par === p.id; }).sort(function (a, b) { return a.born - b.born; });
      var wives = all.filter(function (w) { return w.wife === p.id; });
      if (p.id === F.heroId && F.husId !== null && F.husId !== undefined) { var hz = G.P(F.husId); if (hz) wives = [hz]; }
      var keep = mode !== 'line' || chain.indexOf(p.id) >= 0 || G.isDesc(p) || p.id === F.heroId;
      return { p: p, wives: wives, kids: keep ? kids.map(node) : [], hidden: keep ? 0 : count(p.id) };
    };
    var root = all.filter(function (p) { return p.par === null; })[0] || F.heroes[0];
    return node(root);
  };
  G.personInfo = function (p) {
    var F = G.S.family, f = p.sex === 'f', t = '';
    var rel = p.hero && p.id !== F.heroId ? (p.hero === 1 ? 'первая хозяйка' : 'хозяйка ' + p.hero + '-го колена') + (G.bloodRel(p) ? ', ' + G.bloodRel(p) : '') : p.id === F.heroId ? 'нынешняя хозяйка — ты' : G.rel(p);
    t += '<b>' + G.esc(p.name || 'Первая хозяйка') + '</b> — ' + G.esc(rel) + '. ';
    var by = G.yearOf(p.born);
    if (by >= 1) t += (f ? 'Родилась' : 'Родился') + ' в ' + by + '-м году хозяйства. ';
    var mo = p.mother !== undefined ? G.P(p.mother) : null, fa = p.par !== undefined && p.par !== p.mother ? G.P(p.par) : null;
    if (fa && fa.sex === 'm') t += 'Отец — ' + G.esc(fa.name) + (mo ? ', мать — ' + G.esc(mo.name || 'хозяйка') : '') + '. ';
    if (p.lover) t += 'Настоящий отец — ' + G.esc(p.lover.name) + ' (' + G.esc(p.lover.who) + ')' + (p.lover.kin ? ', родная кровь' : '') + '; ' + (p.known ? 'муж знает' : 'муж о том не ведает') + '. ';
    if (p.left) t += cap(G.leftWord(p)) + '. ';
    if (p.mutLine) t += cap(G.mutLineWord(p)) + ' — станет хозяйкой, начнёт меняться раньше и в эту сторону. ';
    if (p.multi || p.womb) t += 'На ' + (f ? 'ней' : 'нём') + ' заговор ведуньи: ' + [p.multi ? 'многоплодие' : '', p.womb ? 'крепкая утроба' : ''].filter(Boolean).join(' и ') + ' — передастся детям. ';
    if (p.inb && !p.lover) t += 'Родители — ' + (p.inb >= 1 / 16 ? 'двоюродные' : 'дальняя родня') + ' брат и сестра. ';
    if (p.wife !== undefined && p.wife !== null && p.par === undefined) t += 'Пришла в дом невесткой ' + G.esc(p.from || '') + (p.kinNote ? ' (' + G.esc(p.kinNote) + ')' : '') + '. ';
    if (p.married) t += 'Вышла замуж в ' + p.married.year + '-м году, живёт своей семьёй. ';
    if (p.away && !p.married && !p.left) t += (p.spouse !== undefined || (p.wife !== undefined && p.wife !== null) ? 'Живёт своим двором. ' : 'Живёт не в доме — в семье родителей. ');
    var kids = G.childrenOf(p.id);
    if (p.hero && p.id !== F.heroId) kids = F.kids.concat(F.heroes).filter(function (c) { return c.par === p.id; });
    if (kids.length) t += 'Детей: ' + kids.length + (kids.filter(function (c) { return c.dead; }).length ? ', из них умерло ' + kids.filter(function (c) { return c.dead; }).length : '') + '. ';
    if (p.cond && p.cond.length) t += cap(G.condWords(p)) + ': ' + G.esc(G.condText(p)) + ' ';
    if (p.dead) t += (f ? 'Умерла' : 'Умер') + ' в ' + p.dead.y + '-м году, ' + (p.dead.age < 1 ? 'младенцем' : 'на ' + (p.dead.age + 1) + '-м году') + (p.dead.cause ? ': ' + G.esc(p.dead.cause) : '') + '.';
    else if (p.id === F.heroId) t += 'Тебе ' + G.ageWord(G.heroAge()) + '.';
    else t += 'Жив' + (f ? 'а' : '') + ', ' + G.ageWord(G.kidAge(p)) + '.';
    return t;
  };
})();
