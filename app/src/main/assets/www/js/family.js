/* Лён — семья: беременность, недомогания, роды, дети, приданое дочерям. */
(function () {
  var G = window.G;
  var YD = 48; /* дней в году: 12 месяцев по 4 дня */

  G.NAMES_F = ['Аксинья', 'Марфа', 'Дарья', 'Анна', 'Пелагея', 'Матрёна', 'Евдокия', 'Арина', 'Настасья', 'Прасковья', 'Татьяна', 'Василиса', 'Ульяна', 'Фёкла', 'Агафья', 'Мавра'];
  G.NAMES_M = ['Иван', 'Фёдор', 'Степан', 'Михаил', 'Пётр', 'Никита', 'Григорий', 'Тимофей', 'Василий', 'Яков', 'Семён', 'Андрей', 'Егор', 'Савелий', 'Кузьма', 'Ефим'];

  /* с семи лет: девочки — мять, трепать, чесать, прясть; мальчики — поле, отбить коробочки, мять, верёвки */
  G.KID_JOBS = { f: ['break', 'scutch', 'hackle', 'spin'], m: ['weed', 'pull', 'ripple', 'break', 'rope'] };
  G.KID_WORK_AGE = 7;
  G.DOWRY_AGE = 12;   /* с этих лет копят приданое */
  G.BRIDE_AGE = 16;   /* с этих лет приходят сваты — на Покров */
  G.DOWRY_GOAL = { holst: 2, beleno: 2, rushnik: 2 };

  /* насколько дело — тяжёлый труд (phys) или тонкая работа пальцами (fine) */
  G.PHYS = { break: 1, scutch: 1, pull: 1, buck: 1, bleach: 1, spread: 1, lift: 1, oil: 1,
    ripple: 0.6, sow: 0.6, weed: 0.6, hackle: 0.6, gather: 0.6, rope: 0.6, print: 0.4, dye: 0.4 };
  G.FINE = { spin: 1, weave: 1, embroider: 1, lace: 1 };

  /* Недомогания беременности. from/to — дни срока, когда случаются; all/phys/fine — потери качества. */
  G.AILS = {
    toshnota: { name: 'Тошнота', from: 0, to: 16, days: [2, 4], all: 0.05, phys: 0.06,
      text: 'По утрам мутит, от запаха печи и мочёного льна воротит.' },
    slabost: { name: 'Слабость', from: 0, to: 36, days: [1, 3], phys: 0.15,
      text: 'Кружится голова, к полудню валишься с ног.' },
    son: { name: 'Бессонница', from: 4, to: 36, days: [1, 2], all: 0.06,
      text: 'Ночью не спится, днём всё валится из рук.' },
    spina: { name: 'Ломит поясницу', from: 12, to: 36, days: [2, 4], all: 0.04, phys: 0.15,
      text: 'Спину тянет: тяжело наклоняться и долго сидеть за кроснами.' },
    otyoki: { name: 'Отёки', from: 22, to: 36, days: [2, 4], phys: 0.06, fine: 0.12,
      text: 'Отекают ноги и пальцы — нитку держать неловко.' }
  };
  var TRI_PHYS = [0.04, 0.1, 0.2];
  G.MAX_KIDS = 15;   /* больше Бог не даст */
  G.MANY_KIDS = 12;
  /* сверх пятнадцати — только колдовством */
  G.maxKids = function () { var F = G.S.family; if (G.mutNoLimit && G.mutNoLimit()) return 9999; return (F && F.maxKids) || G.MAX_KIDS; };  /* после двенадцати понести и доносить заметно труднее */

  /* сколько детей носит (1–3), срок родов (двойню и тройню рожают раньше) */
  G.pregCount = function () { var p = G.S.family.preg; return p ? (p.count || 1) : 0; };
  G.pregTerm = function () { var p = G.S.family.preg; return 36 - 2 * ((p && p.count || 1) - 1); };
  G.countKnown = function () { var p = G.S.family.preg; return !!(p && p.known && p.cknown); };
  G.multiWord = function (n) { return n === 6 ? 'шестерых' : n === 5 ? 'пятерых' : n === 4 ? 'четверню' : n === 3 ? 'тройню' : n === 2 ? 'двойню' : 'одного'; };
  /* после двойни и тройни мать сезон (12 дней) нездорова, а повитуха столько же не берётся помогать с зачатием */
  G.weakLeft = function () { var F = G.S.family; return F.weakUntil && G.S.abs < F.weakUntil ? F.weakUntil - G.S.abs : 0; };
  G.banLeft = function () { var F = G.S.family; return F.mwBan && G.S.abs < F.mwBan ? F.mwBan - G.S.abs : 0; };
  /* шансы двойни и тройни при зачатии: обычно 10% и 3%, после богомолья 25% и 5%, обереги прибавляют */
  G.multiOdds = function () {
    var F = G.S.family, big = G.blessLeft() > 0 && F.bless && F.bless.kind === 'palomnik';
    var t = big ? 0.25 : 0.10, r = big ? 0.05 : 0.03;
    if (F.multiWish === 2) t += 0.2;
    if (F.multiWish === 3) r += 0.07;
    var q = 0;
    if (F.multi) { t += 0.25; r += 0.08; q = 0.02; }
    return { t: t, r: r, q: q, big: big };
  };
  G.MULTI_AMULET = { 2: 20, 3: 40 };
  G.MULTI_SERVICE = 1000;

  /* падежи женских имён на -а/-я */
  G.gen = function (n) { return n.replace(/я$/, 'и').replace(/а$/, 'ы'); };
  G.dat = function (n) {
    if (n === 'Пётр') return 'Петру';
    if (/[ая]$/.test(n)) return n.replace(/[ая]$/, 'е');
    if (/й$/.test(n)) return n.replace(/й$/, 'ю');
    return n + 'у';
  };
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  G.abs = function () { return G.S.abs; };
  G.newFamily = function () {
    return { on: true, heroBorn: -17 * YD, preg: null, ail: null, strain: 0, post: 0, lastBirth: -999, kids: [], seq: 1, log: [],
      kinV: 1, heroId: -1, heroes: [{ id: -1, sex: 'f', hero: 1, par: null, name: '', born: -17 * YD, cond: [], genes: G.randGenes() }], husGenes: G.randGenes() };
  };
  /* дополнить старое сохранение */
  G.migrateFamily = function (s) {
    if (s.abs === undefined) { var keep = G.S; G.S = s; s.abs = G.dayIndex(); G.S = keep; }
    if (!s.family) {
      s.family = G.newFamily();
      s.family.heroBorn = s.abs - (17 + s.year - 1) * YD;
    }
    s.family.kids.forEach(function (k) { if (k.married && k.grand === undefined) { k.grand = 0; k.gnext = s.abs + 50; } });
    G.kinFix(s.family, s);
  };

  /* Счётчики жизни героини: беременности, роды, повитуха, церковь. Для старых сохранений — по летописи семьи. */
  G.life = function () {
    var F = G.S.family;
    if (!F.life) {
      var L = F.life = { pregs: 0, births: 0, twins: 0, triplets: 0, hard: 0, mw: 0, mwCoins: 0, potion: 0, sexAm: 0, multiAm: 0, haste: 0, svc: 0, church: 0, palomnik: 0, prayCoins: 0 };
      (F.log || []).forEach(function (e) {
        if (/^Родил/.test(e.t)) { L.births++; if (/двойня/.test(e.t)) L.twins++; if (/тройня/.test(e.t)) L.triplets++; }
      });
      L.pregs = L.births + (F.losses || 0) + (F.preg ? 1 : 0);
    }
    return F.life;
  };
  G.lifeAdd = function (k, n) { var L = G.life(); L[k] = (L[k] || 0) + (n === undefined ? 1 : n); };

  G.married = function () { var S = G.S; return (S.chapter >= 1 || S.finished) && !(S.family && S.family.single); };
  /* свои дети хозяйки (с умершими — сколько родила); кто кому кем приходится — в kin.js */
  G.nOwn = function () { return G.ownKids().length; };
  G.deathNews = [];
  G.heroAge = function () { return Math.floor((G.S.abs - G.S.family.heroBorn) / YD); };
  G.kidAge = function (k) { return Math.floor((G.S.abs - k.born) / YD); };
  G.ageWord = function (n) { return n + ' ' + G.plural(n, 'год', 'года', 'лет'); };
  G.kidHelpers = function () { return G.kidHome().filter(function (k) { return G.kidAge(k) >= G.KID_WORK_AGE; }); };
  G.findKid = function (id) { return G.S.family.kids.filter(function (k) { return k.id === +id; })[0] || null; };

  /* срок беременности в днях, триместр (0..2), месяц (1..9) */
  G.pregDay = function () { var p = G.S.family.preg; return p ? G.S.abs - p.start : -1; };
  G.trimester = function () { var d = G.pregDay(); return d < 0 ? -1 : Math.min(2, Math.floor(d / 12)); };
  G.pregMonth = function () { var d = G.pregDay(); return d < 0 ? 0 : Math.min(9, Math.floor(d / 4) + 1); };

  /* Штраф к работе самой мастерицы. Возвращает множитель и пояснение. */
  G.workPenalty = function (jobId) {
    var F = G.S.family;
    if (!F) return { mult: 1, note: '' };
    var w = G.PHYS[jobId] || 0, f = G.FINE[jobId] || 0, pen = 0, why = [];
    if (F.preg) {
      var t = G.trimester(), heavy = 1 + 0.5 * (G.pregCount() - 1), p = (w * TRI_PHYS[t] + f * (t === 2 ? 0.03 : 0)) * heavy;
      if (p > 0 && F.preg.known) why.push(G.countKnown() && heavy > 1 ? 'носить ' + G.multiWord(G.pregCount()) + ' вдвое тяжелее' : t === 2 ? 'на последних месяцах тяжело работать' : 'тяжёлая работа даётся труднее');
      if (jobId === 'sow' && F.preg.known) { p *= 0.5; why.push('муж вспахал пашню, тебе осталось только сеять'); }
      pen += p;
    }
    if (G.weakLeft()) { pen += 0.06 + w * 0.12; why.push('после многоплодных родов ты ещё слаба'); }
    else if (F.post > 0 && w) { pen += w * 0.18; why.push('ты ещё не оправилась после родов'); }
    if (F.ail) {
      var A = G.AILS[F.ail.id], a = (A.all || 0) + w * (A.phys || 0) + f * (A.fine || 0);
      if (a > 0) { pen += a; why.push(A.name.toLowerCase()); }
    }
    var hp = G.heroPen(jobId);
    if (hp.pen) { pen += hp.pen; why = why.concat(hp.why); }
    pen = Math.min(G.pregCount() > 1 || G.weakLeft() ? 0.55 : hp.pen > 0.3 ? 0.6 : 0.45, pen);
    if (pen < 0.005) return { mult: 1 - Math.min(0, pen), note: '' };
    var pct = Math.round(pen * 100);
    var note = F.preg && !F.preg.known
      ? 'Тебе нездоровится' + (F.ail ? ' (' + G.AILS[F.ail.id].name.toLowerCase() + ')' : '') + ', и работа шла тяжелее обычного (−' + pct + '%). Отчего бы это?'
      : 'Работа шла тяжелее обычного (−' + pct + '%): ' + (why.length ? why.join(', ') : 'ты носишь ребёнка') + '.';
    if (!F.preg && !why.length) note = '';
    return { mult: 1 - pen, pct: pct, note: '<p class="muted preg-note">' + G.esc(note) + '</p>' };
  };
  /* тяжёлый труд во время беременности копит усталость — чаще недомогания */
  G.noteWork = function (jobId) {
    var F = G.S.family;
    if (F && F.preg) F.strain = Math.min(4, F.strain + (G.PHYS[jobId] || 0) * (1 + 0.3 * (G.pregCount() - 1)));
  };
  /* отдых снимает усталость и часто — недомогание */
  G.restFamily = function () {
    var F = G.S.family, out = '';
    if (!F) return out;
    if (F.preg || F.post) F.strain = 0;
    if (F.ail && (G.S.tools.banya || Math.random() < 0.6)) { out = 'Отлежалась — ' + G.AILS[F.ail.id].name.toLowerCase() + ' отступила.'; F.ail = null; }
    if (F.sick && (G.S.tools.banya || Math.random() < 0.6)) { out += (out ? ' ' : '') + 'Отлежалась — ' + G.HSICK[F.sick.id].name.toLowerCase() + ' прошла.'; F.sick = null; }
    return out;
  };

  function newKid(F, force) {
    /* оберег от повитухи склоняет к желанному полу: 70 из 100 */
    var sex = force || (F.sexWish ? (Math.random() < 0.7 ? F.sexWish : (F.sexWish === 'f' ? 'm' : 'f')) : (Math.random() < 0.5 ? 'f' : 'm'));
    var L = F.preg && F.preg.lover, hg = L ? G.loverChildGenes(L) : G.heroChildGenes();
    var fa = L ? (L.id !== undefined && L.id !== null ? L.id : undefined) : F.husId !== null && F.husId !== undefined ? F.husId : undefined;
    var k = G.makePerson(F, { sex: sex, par: F.heroId, mother: F.heroId, father: fa, genes: hg.genes, inb: hg.inb || undefined, witchAlb: ((F.witchAlb || 0) + (F.preg && F.preg.witch ? 1 : 0)) || undefined });
    k.notes = G.bornWith(k, hg.parents);
    if (F.mut && F.mut.stage) G.mutGiveLine(k);
    if (F.multiRod) k.multi = 1;
    if (F.wombRod) k.womb = 1;
    if (L) {
      k.lover = { name: L.name, who: L.who, kin: L.kin };
      k.wedAt = G.wedKey();
      G.lifeAdd('affairKids');
      if (F.single) { k.cond = k.cond || []; if (k.cond.indexOf('bastard') < 0) k.cond.push('bastard'); k.known = 1; G.lifeAdd('bastards'); }
      else if (Math.random() < G.AFFAIR_REVEAL) k.revealAt = G.S.abs + rint(10, 30 * YD);
    }
    return k;
  }
  /* роды: один, двое или трое; близнецы чаще одного пола */
  function newKids(F, n) {
    var first = newKid(F), out = [first];
    for (var i = 1; i < n; i++) out.push(newKid(F, Math.random() < 0.4 ? first.sex : null));
    F.sexWish = null;
    return out;
  }
  G._newKids = function (F, n) { return newKids(F, n); };
  G._kidsList = function (ks) { return kidsList(ks); };
  function kidsList(ks) {
    var w = ks.map(function (k) { return (k.sex === 'f' ? 'дочь ' : 'сын ') + k.name; });
    return w.length > 1 ? w.slice(0, -1).join(', ') + ' и ' + w[w.length - 1] : w[0];
  }

  /* Шанс зачатия за день. Цикл: 36 дней беременности + 30 дней кормления + ожидание.
     0.035 → ожидание ~29 дней, цикл ~95 дней ≈ 2 года; 0.008 → ~125 дней, цикл ~190 ≈ 4 года. */
  /* Доля беременностей, которые не донашивают (без учёта надрыва). Вместе с частотой зачатий даёт 8–12 детей за жизнь. */
  /* ведунья продлевает срок чадородия: утроба «моложе» на F.fertExt лет, а жизнь короче на F.lifeCut */
  G.fertExt = function () { var F = G.S.family; return (F && F.fertExt) || 0; };
  G.fertAge = function () { return G.heroAge() - G.fertExt(); };
  G.lossChance = function (age) { age = Math.max(16, age - G.fertExt()); return age < 30 ? 0.44 : age < 35 ? 0.5 : age < 40 ? 0.58 : age < 45 ? 0.66 : 0.8; };
  G.conceiveChance = function (age) { if (age < 16) return 0; age -= G.fertExt(); return age >= 16 && age < 45 ? 0.035 : age >= 45 && age < 55 ? 0.008 : 0; };

  /* Пауза после родов: пока кормят грудью, не беременеют. Повитуха может научить кормить недолго. */
  G.nurseGap = function () { return G.S.family.shortNurse ? 10 : 30; };
  G.lockUntil = function () { var F = G.S.family; return F.lockUntil !== undefined ? F.lockUntil : F.lastBirth + 30; };
  /* может ли вообще ещё понести (без учёта паузы после родов) */
  G.fertile = function () {
    var F = G.S.family;
    return F.on && G.married() && !F.preg && G.nOwn() < G.maxKids() && G.conceiveChance(G.heroAge()) > 0;
  };
  /* после двенадцати детей понести втрое труднее */
  G.dayChance = function () { var F = G.S.family; return G.conceiveChance(G.heroAge()) * G.blessMult() * (G.nOwn() >= G.MANY_KIDS && !F.maxKids && !G.mutNoLimit() ? 0.3 : 1) * (F.fert || 1); };
  /* Заранее выбрать день зачатия: каждый день с вероятностью p, начиная с конца паузы.
     Если шанс изменился (молитва, возраст), день выбирается заново — по статистике это то же, что бросать кубик каждый день. */
  G.rollNext = function () {
    var S = G.S, F = S.family;
    if (!G.fertile()) { F.nextC = null; F.nextFixed = false; return false; }
    var p = G.dayChance();
    if (F.nextFixed && F.nextC != null) return true; /* заговор повитухи: день уже назначен */
    if (F.nextC == null || F.nextCp !== p) {
      var from = Math.max(S.abs, G.lockUntil(), S.abs + F.post);
      F.nextC = from + Math.floor(Math.log(1 - Math.random()) / Math.log(1 - p));
      F.nextCp = p;
    }
    return true;
  };
  /* Повитуха: что она скажет. Возвращает HTML-абзацы. */
  G.midwifeTalk = function () {
    var S = G.S, F = S.family, out = [];
    if (F.preg) {
      var d = G.pregDay(), m = G.pregMonth(), n = G.pregCount();
      if (!F.preg.known) {
        F.preg.known = true; F.preg.reveal = d;
        out.push('Повитуха пощупала живот, посмотрела глаза и улыбнулась: «Да ты, милая, тяжёлая! Уже ' + m + '-й месяц».');
      } else out.push('Повитуха пощупала живот: «' + (n > 1 && d >= 12 ? 'Тяжело тебе, вижу' : 'Всё идёт как надо') + ', ' + m + '-й месяц».');
      if (!F.preg.mw) { F.preg.mw = true; out.push(G.midwifeLine()); }
      /* со второго триместра по животу видно, сколько там */
      if (d >= 12 && !F.preg.cknown) {
        F.preg.cknown = true;
        out.push(n === 3 ? '«Слушай-ка… три сердечка стучат! Тройня у тебя, матушка. Береги себя пуще глаза».'
          : n === 2 ? '«Живот-то не по сроку велик — двойня у тебя! Двое сердечек бьются».' : '«Один там, крепкий».');
      }
      var left = Math.max(1, G.pregTerm() - d);
      out.push('Родишь примерно через ' + G.days(left) + (n > 1 && F.preg.cknown ? ' — двойню и тройню рожают раньше срока' : '') + '. Тяжёлого не поднимай, мять и трепать отдай другим.');
      if (!F.preg.kept) out.push('«Не всякое дитя донашивают, особенно в первые месяцы. Есть у меня сохранное зелье — попьёшь, и не скинешь».');
      else out.push('«Зелье пьёшь? Вот и ладно — теперь доносишь».');
      if (n > 1 && F.preg.cknown) out.push('«Многоплодную носить вдвое тяжелее: и недомогания чаще, и работа хуже спорится. А после родов сезон пролежишь — не меньше».');
      return out;
    }
    if (!F.on) return ['Беременности выключены в меню — повитухе нечего сказать.'];
    if (G.nOwn() >= G.maxKids()) return ['«' + G.nOwn() + ' детей подняла — больше Бог не даст. Отдыхай, матушка»' + (G.S.family.maxKids ? '. И к ведунье больше не ходи — хватит.' : '. Разве что ведунья с болота… да не к ночи будь помянута.')];
    var age = G.heroAge();
    if (G.conceiveChance(age) <= 0) return ['«Годы твои вышли — теперь жди внуков».'];
    G.rollNext();
    var now = S.abs, lock = G.lockUntil() - now;
    if (lock > 0) out.push(F.shortNurse
      ? 'Ребёнка ты кормишь недолго, на рожке. Ещё ' + G.days(lock) + ' — и снова сможешь понести.'
      : 'Пока кормишь грудью, не понесёшь — ещё ' + G.days(lock) + '. Если невтерпёж, отлучай дитя раньше, на рожок.');
    if (G.banLeft()) out.push('«После такой тяжести тебе надо оправиться. Пока сезон не минет — ещё ' + G.days(G.banLeft()) + ' — ни заговаривать, ни обереги давать не стану. Сначала встань на ноги».');
    else if (F.post > 0) out.push('После родов отлежись ещё ' + G.days(F.post) + '.');
    if (G.nOwn() >= G.MANY_KIDS) out.push('«' + G.nOwn() + ' детей у тебя — понести теперь трудно, а доносить ещё труднее».');
    var n = F.nextC - now;
    var lo = Math.max(0, n - rint(1, 3)), hi = n + rint(1, 3);
    out.push(n <= 1 ? 'Повитуха пошептала над водой и сказала: «Скоро, совсем скоро — в ближайшие дни».'
      : 'Повитуха посчитала по луне и по приметам: «Понесёшь через ' + lo + '–' + hi + ' ' + G.plural(hi, 'день', 'дня', 'дней') + '».' + (G.blessMult() > 1 ? '' : ' Помолишься — будет скорее.'));
    if (G.fertAge() >= 45) out.push('«Годы уже не те — понести трудно, а доносить ещё труднее».');
    return out;
  };
  /* Заговор на скорое чадородие: травы, баня, заговор — понесёшь в ближайшие 10 дней, даже если ещё кормишь. */
  G.hastePrice = function () { var a = G.heroAge(); return a < 30 ? 300 : a < 40 ? 400 : 500; };
  G.haste = function () {
    var S = G.S, F = S.family;
    G.lifeAdd('haste'); G.lifeAdd('mwCoins', G.hastePrice());
    S.coins -= G.hastePrice();
    if (F.lockUntil === undefined || F.lockUntil > S.abs) F.lockUntil = S.abs;
    F.nextC = S.abs + Math.max(F.post, 1 + Math.floor(Math.random() * 10));
    F.nextFixed = true;
    return F.nextC - S.abs;
  };
  G.setSexWish = function (sex) { G.S.family.sexWish = sex; G.S.coins -= 5; G.lifeAdd('sexAm'); G.lifeAdd('mwCoins', 5); G.unlock('povitukha'); };
  /* оберег на двойню (+20%) или тройню (+7%) — до следующего зачатия */
  G.setMultiWish = function (n) { G.S.family.multiWish = n; G.S.coins -= G.MULTI_AMULET[n]; G.lifeAdd('multiAm'); G.lifeAdd('mwCoins', G.MULTI_AMULET[n]); G.unlock('dvoynya'); };
  /* Услуга повитухи для уже наступившей беременности (первый триместр): половина — двойня, половина — тройня. */
  G.multiServiceBlock = function () {
    var F = G.S.family, p = F.preg;
    if (!p || !p.known) return 'нет беременности';
    if (G.banLeft()) return 'повитуха отказывает';
    if (p.svc || p.count >= 4) return 'уже сделано';
    if (G.pregDay() >= 12) return 'поздно: только в первые три месяца';
    if (G.nOwn() + 2 > G.maxKids()) return 'больше детей не будет';
    return null;
  };
  /* Сохранное зелье: беременность, о которой уже знают, не уйдёт — ни сама, ни от надрыва.
     Цена 100–200: дороже после 35 и 45 лет, при двойне-тройне и после двенадцати детей. */
  G.keepPrice = function () {
    var a = G.heroAge(), F = G.S.family;
    return Math.min(200, 100 + (a >= 35 ? 50 : 0) + (a >= 45 ? 50 : 0) + (G.pregCount() > 1 || G.nOwn() >= G.MANY_KIDS ? 50 : 0));
  };
  G.keepPreg = function () {
    var p = G.S.family.preg, kp = G.keepPrice();
    G.S.coins -= kp; G.lifeAdd('potion'); G.lifeAdd('mwCoins', kp);
    p.kept = true; delete p.loss;
    G.unlock('povitukha');
  };
  G.multiService = function () {
    var F = G.S.family, p = F.preg;
    G.S.coins -= G.MULTI_SERVICE; G.lifeAdd('svc'); G.lifeAdd('mwCoins', G.MULTI_SERVICE);
    var n = Math.random() < 0.5 ? 2 : 3;
    if (G.nOwn() + n > G.maxKids()) n = G.maxKids() - G.nOwn();
    p.count = Math.max(p.count || 1, n); p.svc = true; p.cknown = true;
    G.unlock('dvoynya');
    return p.count;
  };
  /* выбор кормления меняет предсказанный день, только если сейчас идёт пауза после родов */
  G.setShortNurse = function (on) {
    var F = G.S.family; F.shortNurse = on;
    if (F.lockUntil !== undefined && F.lastBirth >= 0 && G.S.abs < F.lastBirth + 30) { F.lockUntil = F.lastBirth + G.nurseGap(); F.nextC = null; }
  };

  /* Молитва о чадородии: на время зачать легче. */
  G.blessMult = function () { var b = G.S.family.bless; return b && G.S.abs < b.until ? b.mult : 1; };
  G.blessLeft = function () { var b = G.S.family.bless; return b && G.S.abs < b.until ? b.until - G.S.abs : 0; };
  G.PRAYER = {
    church: { mult: 2, days: 24, cost: 3, took: 1 },  /* служба и свеча: полгода вдвое легче */
    palomnik: { mult: 3, days: 48, cost: 15, took: 3 } /* богомолье к святому источнику: год втрое легче */
  };
  G.pray = function (kind) {
    var P = G.PRAYER[kind], F = G.S.family;
    G.S.coins -= P.cost; G.lifeAdd(kind); G.lifeAdd('prayCoins', P.cost);
    if (G.blessMult() <= P.mult) F.bless = { mult: P.mult, until: G.S.abs + P.took + P.days, kind: kind };
    else F.bless.until = Math.max(F.bless.until, G.S.abs + P.took + P.days);
    G.unlock('molitva');
  };
  /* почему сейчас не о чем молиться (или null) */
  G.prayBlock = function () {
    var S = G.S, F = S.family;
    if (!G.married()) return 'О детях молятся замужние. Сначала — приданое и свадьба.';
    if (!F.on) return 'Беременности выключены в меню.';
    if (F.preg && F.preg.known) return 'Ты и так носишь ребёнка — молись, чтобы родился здоровым.';
    if (G.fertAge() >= 55) return 'Своих детей уже не будет — теперь молятся о внуках.';
    if (G.nOwn() >= G.maxKids()) return G.nOwn() + ' детей — больше Бог не даст.';
    return null;
  };

  /* ---------- Реплики домашних ----------
     Строка — общая; пара [для девочки, для мальчика] — по полу говорящего ребёнка. */
  G.LINES = {
    /* мать в тягости берётся за тяжёлое */
    heavyKid: ['Мамка, дай я! Тебе нельзя тяжёлое, бабка велела.', ['Мамонька, сядь, отдохни — я сама доделаю!', 'Мамонька, сядь, отдохни — я сам доделаю!'], 'Мам, а маленькому там не тряско?',
      ['Мам, давай я помну, у меня уже руки сильные!', 'Мам, давай я потаскаю, я уже большой!'], 'Тятя заругает, что ты опять за трепало взялась.'],
    heavyGr: ['Тётенька, ну чего ж ты сама-то? Отдай мне, мне не в тягость!', 'Ой, не надорвись — тебе беречься велено.', 'Я бы и сама управилась, ты только скажи.'],
    /* просто смотрят, как мать работает */
    watchKid: ['Мам, научи меня так же!', 'Ух, как ловко у тебя выходит!', ['А я вырасту — тоже так смогу?', 'А мне верёвку дашь потом свить?'], 'Мамка, а можно я посижу рядом, погляжу?'],
    watchGr: ['Тётенька, я примечаю, как ты делаешь, — потом сама попробую.', 'Вот бы мне так же ловко!', 'У тебя и нитка не рвётся, и всё ровно…'],
    /* помощники о сделанной работе */
    doneKid: [['Мамка, глянь — ровно вышло?', 'Мамка, глянь — ладно вышло?'], ['Я быстро! Можно теперь к девкам на улицу?', 'Я быстро! Можно теперь с ребятами на речку?'],
      'А завтра опять дашь? Мне нравится!', 'Руки гудят, а вышло ладно!', ['Бабушка сказала, я уже почти невеста-мастерица!', 'Тятя сказал, я уже мужик — справился!']],
    doneGr: ['Готово, тётенька! Похвалишь?', 'Мамка моя так не умеет, а я умею!', 'Учусь, учусь — скоро как ты буду.', 'Пальцы саднит, да ничего — заживёт.', 'Можно я ещё приду?'],
    /* новая беременность */
    pregKid: ['Мамка, а будет братик или сестричка?', ['Я его качать буду! И песни петь!', 'Я ему свистульку вырежу!'], 'Опять маленький? Я люльку держать стану.', 'Чур, я имя придумаю!', 'Нас тогда ещё больше будет — за стол не влезем!'],
    pregGr: ['Ой, тётенька, вот радость-то! Я теперь больше помогать стану.', 'Я и пелёнки постираю, и воды наношу — ты только береги себя.'],
    /* роды */
    birthKid: ['Какой маленький! А когда он вырастет?', 'Мам, можно подержать? Я осторожно!', 'Пищит-то как — на всю избу!', ['Я её нянчить буду!', 'Я его на рыбалку возьму, когда подрастёт!']],
    birthGr: ['Тётенька, я пелёнки уже нагрела!', 'Ой, хорошенький какой…'],
    birthMultiKid: ['Их сразу много! Мам, а как их различать-то?', 'Двое… нет, ты погляди! Вот так чудо!', 'Чур, я буду качать того, что слева!'],
    birthMultiGr: ['Матушки мои, сразу столько! Я и ночевать останусь — помогать.', 'Вся деревня сбежится глядеть!']
  };
  /* кто может сказать: дети с четырёх лет, что живут дома, и Груня */
  G.speakers = function () {
    var S = G.S, list = G.kidHome().filter(function (k) { var a = G.kidAge(k); return a >= 4 && a <= 20 && (k.wife === undefined || k.wife === null) && !G.hasCond(k, 'deaf'); }).map(function (k) { return { name: k.name, f: k.sex === 'f', kid: true }; });
    if (S.grunya) list.push({ name: 'Груня', f: true, kid: false });
    return list;
  };
  G.lineFor = function (kind, who) {
    var pool = G.LINES[kind + (who.kid ? 'Kid' : 'Gr')];
    if (!pool) return '';
    var l = G.pick(pool);
    if (typeof l !== 'string') l = l[who.f ? 0 : 1];
    return who.name + ': ' + G.quote(l);
  };
  /* «Текст». — точка за кавычками, ! и ? — внутри */
  G.quote = function (l) { return /\.$/.test(l) && !/\.\.$/.test(l) ? '«' + l.slice(0, -1) + '».' : '«' + l + '»'; };
  /* реплика случайного домочадца (или '' если некому) */
  G.sayText = function (kind, who) {
    var sp = who ? [who] : G.speakers();
    return sp.length ? G.lineFor(kind, G.pick(sp)) : '';
  };
  /* повитуха о новой беременности — смотря какая по счёту */
  G.midwifeLine = function () {
    var n = G.nOwn();
    if (n === 0) return G.pick(['«Первенец — радость в доме. Береги себя: тяжёлого не поднимай, на холодной земле не сиди».', '«Ну, с почином тебя! Первое дитя — оно самое памятное».']);
    if (n < 5) return G.pick(['«Опять ко мне? Вот и славно — детный дом Богу угоден».', '«Уж не в первый раз — сама знаешь, как беречься».', '«Растёт семья. Старшие помогут — им уже есть чем».']);
    if (n < G.MANY_KIDS) return G.pick(['«Ты у меня частая гостья — уж и не упомню, какой по счёту».', '«Полна изба, а Бог всё даёт. Только себя не загони — без матери и полной избе худо».', '«' + (n + 1) + '-й? Ну, крепкая ты баба, ничего не скажешь».']);
    return G.pick(['«Больше дюжины уж выносила… Тяжело тебе будет, матушка. Береги себя пуще прежнего».', '«Много ты родила — износилась утроба. Лежи больше, работу отдавай дочерям»']);
  };

  /* сколько уже лежит в сундуке дочери */
  G.dowryCount = function (k) {
    var t = 0, h = 0;
    Object.keys(G.DOWRY_GOAL).forEach(function (r) { t += G.DOWRY_GOAL[r]; h += Math.min(G.DOWRY_GOAL[r], k.dowry[r] || 0); });
    return { total: t, have: h, full: h >= t, q: h ? k.dq / h : 0 };
  };
  /* шанс, что сватовство сладится */
  G.matchChance = function (k) {
    var c = G.dowryCount(k), age = G.kidAge(k);
    var p = 0.1 + 0.75 * k.skill + 0.3 * (c.q - 0.6) - Math.max(0, age - 19) * 0.06 - G.condMatch(k);
    return G.clamp(p, 0.05, 0.95);
  };
  /* мастерица, да в годах: руки золотые, а девичий век прошёл */
  G.OLD_BRIDE = 22; G.MASTER_SKILL = 0.75;
  G.oldMaster = function (skill, age) { return skill >= G.MASTER_SKILL && age >= G.OLD_BRIDE; };
  G.oldMasterSay = function (name, age) {
    var g = G.gen(name), d = G.dat(name);
    return G.pick([
      '«Руки у ' + g + ' золотые — такого холста во всей волости не сыщешь. Да ведь ' + G.ageWord(age) + ': засиделась девка, перестарком кличут», — вздыхают соседки.',
      '«Мастерица, каких поискать… Только где ж ей жениха-то ровню найти? Ровесники давно при жёнах, а за вдовца с детьми идти — какая доля», — говорит сваха.',
      '«Холсты у ' + g + ' хоть в церковь неси. А годы-то, годы… Молодые сваты к ней уж не ходят — разве вдовец посватается», — шепчутся у колодца.',
      '«Ты, матушка, не горюй: перестарок, а рукодельница — такую иной хозяин и в тридцать возьмёт, лишь бы дом держала», — утешает сваха.',
      '«Не бери в голову, что люди говорят, — шепчет ' + name + '. — Мне за прялкой хорошо. А суждено — и меня сосватают»'
    ]);
  };
  G.brideWord = function (p, k) {
    if (k && G.oldMaster(k.skill, G.kidAge(k))) return 'золотые руки, да годы уже не девичьи';
    return p >= 0.75 ? 'завидная невеста — слава о её руках идёт по округе' : p >= 0.55 ? 'хорошая невеста' : p >= 0.35 ? 'невеста как невеста — рукодельем пока не славится' : 'про неё говорят: «за прялкой не сиживала»';
  };

  /* Один прожитый день семьи. Вызывается из passDays после смены даты. */
  G.familyDay = function (events) {
    var S = G.S, F = S.family;
    if (!F) return;
    S.abs++;
    if (F.pendingHeir || S.over) return;
    F.strain *= 0.6;
    if (F.post > 0) F.post--;
    F.kids.forEach(function (k) { if (k.busy > 0) k.busy--; });

    /* недомогания */
    if (F.ail) { F.ail.left--; if (F.ail.left <= 0) F.ail = null; }
    if (F.preg && !F.ail) {
      var d = G.pregDay();
      var ch = (0.07 + 0.05 * Math.min(3, F.strain) + (d < 12 ? 0.04 : 0)) * (S.tools.banya ? 0.5 : 1) * (1 + 0.35 * (G.pregCount() - 1));
      if (Math.random() < ch) {
        var pool = Object.keys(G.AILS).filter(function (id) { var A = G.AILS[id]; return d >= A.from && d < A.to; });
        if (pool.length) {
          var id = G.pick(pool), A = G.AILS[id];
          F.ail = { id: id, left: rint(A.days[0], A.days[1]) };
          if (F.preg.known) events.push({ title: A.name, text: [A.text, F.strain > 1.5 ? 'Видно, надорвалась на тяжёлой работе. Поручи её Груне или детям, а то и отдохни денёк.' : 'Это пройдёт; отдых помогает.'] });
          else events.push({ title: 'Нездоровится', text: [A.text, 'С чего бы — непонятно.'] });
        }
      }
    }

    /* беременность: узнала ли, роды */
    if (F.preg) {
      var pd = G.pregDay();
      /* надрыв на тяжёлой работе в первые полгода может кончиться бедой */
      if (F.preg.loss === undefined && !F.preg.kept && pd < 21 && F.strain > 1 && Math.random() < 0.012 * F.strain * (F.womb ? 0.1 : 1)) F.preg.loss = pd;
      if (F.preg.loss !== undefined && !F.preg.kept && pd >= F.preg.loss) {
        var knew = F.preg.known || pd >= F.preg.reveal, strained = F.strain > 1.5;
        F.preg = null; F.ail = null; F.strain = 0; F.post = knew ? 4 : 2; F.lastBirth = S.abs - 20; F.lockUntil = S.abs + 10; F.nextC = null;
        F.losses = (F.losses || 0) + 1;
        if (knew) { F.log.push({ y: S.year, t: 'Не доносила ребёнка' }); G.lifeAdd('lossSeen'); }
        G.unlock('beremennost');
        events.push(knew
          ? { title: 'Беда', text: ['Ты скинула ребёнка. Повитуха велела лежать, свекровь затеплила лампадку в красном углу.',
              strained ? 'Видно, надорвалась на тяжёлой работе. Пока ты носишь, мять, трепать и белить лучше поручать другим.' : 'Так бывало у многих: не всякое дитя донашивали. Даст Бог — ещё будут дети.',
              'Несколько дней тяжёлая работа будет тебе не по силам.'] }
          : { title: 'Нездоровится', text: ['Несколько дней тянуло живот и мутило, потом отпустило. Повитуха, поглядев, покачала головой: видно, ты была тяжёлой, да скинула на раннем сроке, сама того не зная.'] });
      }
      if (F.preg && !F.preg.known && pd >= F.preg.reveal) {
        F.preg.known = true;
        G.unlock('beremennost');
        events.push(F.preg.hidden
          ? { title: 'Ты понесла', text: ['Повитуха глянула и всплеснула руками: да ты, милая, уже на четвёртом месяце! Недомогания-то были не просто так.', 'Тяжёлая работа теперь будет даваться труднее. Мять, трепать, белить и теребить лучше поручать другим.'] }
          : { title: 'Ты понесла', text: ['Ты поняла, что ждёшь ребёнка. Муж обрадовался, свекровь велела беречься.', 'Тяжёлая работа теперь будет даваться труднее, особенно на последних месяцах. Мять, трепать, белить и теребить лучше поручать другим.'] });
        var rl = G.sayText('preg');
        if (rl) events[events.length - 1].text.push(rl);
        if (S.season === 0 && !S.field.sown) events[events.length - 1].text.push('Муж сказал: «Пашню в этот раз я сам подниму и посею — тебе нынче не до сохи».');
      }
      if (F.preg && pd >= G.pregTerm()) {
        var cnt = Math.min(G.pregCount(), G.maxKids() - G.nOwn()), hard = Math.random() < [0.15, 0.15, 0.4, 0.6, 0.85, 0.9, 0.95][cnt];
        if (G.mutEasy()) hard = false;
        var kitten = G.mutKitten(cnt); if (kitten) cnt--;
        var ks = newKids(F, Math.max(1, cnt)), kid = ks[0];
        var mnote = G.mutBirth(ks, events);
        if (kitten) { mnote.unshift('А ' + (cnt + 1) + '-м из тебя вышел… котёнок — рыжий, слепой, мокрый, с крохотным хвостом. ' + (G.mutAlone() ? 'Ты вылизала его, как прочих, и положила к ним под бок.' : 'Повитуха выронила полотенце.') + ' Котёнок живёт теперь на печи, и прочие кошки к нему не подходят.'); G.lifeAdd('kittens'); F.log.push({ y: S.year, t: 'Вместе с детьми родился котёнок' }); }
        G.lifeAdd('births'); if (ks.length === 2) G.lifeAdd('twins'); if (ks.length === 3) G.lifeAdd('triplets'); if (ks.length === 4) G.lifeAdd('quads'); if (hard) G.lifeAdd('hard');
        F.preg = null; F.ail = null; F.strain = 0; F.lastBirth = S.abs; F.post = S.tools.banya ? (hard ? 5 : 3) : (hard ? 9 : 5); F.lockUntil = S.abs + G.nurseGap(); F.nextC = null;
        G.unlock('deti');
        /* заговор «без перерыва»: ни кормления, ни послеродовой хвори — понесёшь на другой же день */
        var noGapNow = F.noGap && G.fertile();
        var allN = ks.length > 1 ? ks.filter(function (k) { return k.notes && k.notes.length; }).map(function (k) { return k.name + ': ' + k.notes.join(' '); }) : (kid.notes || []).slice();
        if (ks.length > 1) {
          /* после двойни и тройни мать сезон нездорова, а повитуха столько же не помогает с зачатием */
          var wk = G.mutEasy() ? 3 : ks.length >= 4 ? 24 : 12;
          F.post = wk; F.weakUntil = S.abs + wk; F.mwBan = S.abs + wk; F.lockUntil = Math.max(F.lockUntil, S.abs + wk);
          G.unlock('dvoynya');
          F.log.push({ y: S.year, t: 'Родил' + (ks.length >= 5 ? 'ось ' : 'ась ') + ({ 2: 'двойня', 3: 'тройня', 4: 'четверня', 5: 'пятеро', 6: 'шестеро', 7: 'семеро', 10: 'десятеро' }[ks.length] || ks.length + ' детей') + ': ' + ks.map(function (k) { return k.name; }).join(', ') });
          var ml = G.sayText('birthMulti');
          var mnotes = [];
          ks.forEach(function (k) { if (k.notes.length) mnotes.push(k.name + ': ' + k.notes.join(' ')); delete k.notes; });
          var q4 = ks.length === 4;
          var q5 = ks.length >= 5;
          events.push({ title: ({ 2: 'Родилась двойня!', 3: 'Родилась тройня!', 4: 'Родилась четверня!', 5: 'Родилось пятеро!', 6: 'Родилось шестеро!', 7: 'Родилось семеро!', 8: 'Родилось восьмеро!', 9: 'Родилось девятеро!', 10: 'Родилось десятеро!' }[ks.length] || 'Родилось ' + ks.length + '!'), text: [
            q5 ? 'Как кошка котят — сразу ' + (ks.length === 5 ? 'пятерых' : 'шестерых') + ': ' + kidsList(ks) + '. Повитуха считала дважды и не поверила. Глядеть на твой помёт — так и говорят, «помёт» — идут со всей округи.' : (q4 ? 'Ведуньино слово сбылось: ' : 'Бог дал сразу ' + (ks.length === 3 ? 'троих' : 'двоих') + ': ') + kidsList(ks) + (q4 ? ' — четверо разом, маленькие, с рукавичку каждый. Такого в округе не помнят: глядеть идут из трёх деревень, а старухи крестятся.' : '. Вся деревня ходит смотреть.'),
            (hard ? 'Роды были очень тяжёлыми. ' : 'Роды были долгими, но все живы. ') + (q4 || q5 ? 'Два сезона' : 'Целый сезон') + ' — ' + G.days(wk) + ' — тебе будет нездоровиться: любая работа даётся хуже, а тяжёлая — особенно.',
            q4 || q5 ? 'Повитуха сказала: «Столько выносить — утробу надорвать. Полгода ко мне с зачатием не ходи. А малых корми чаще да держи в тепле: слабенькие они»' : 'Повитуха сказала: «До конца сезона ко мне с зачатием не ходи — не возьмусь. Тебе сначала оправиться надо».']
            .concat(mnotes).concat(mnote).concat(ml ? [ml] : []) });
          G.pauseEv.push(events[events.length - 1]);
        } else {
          F.log.push({ y: S.year, t: 'Родил' + (kid.sex === 'f' ? 'ась дочь ' : 'ся сын ') + kid.name });
          var bl = G.sayText('birth');
          events.push({ title: kid.sex === 'f' ? 'Родилась дочь' : 'Родился сын', text: [
            'Имя дали — ' + kid.name + '.',
            hard ? 'Роды были трудными. Ещё долго — ' + G.days(F.post) + ' — тяжёлая работа будет тебе не по силам.' : 'Повитуха довольна: и мать, и дитя здоровы. Несколько дней тяжёлая работа будет даваться труднее.',
            kid.sex === 'f' ? 'С семи лет дочь сможет мять, трепать, чесать и прясть, а с двенадцати — копить приданое.' : 'С семи лет сын сможет полоть и теребить лён, отбивать коробочки, мять и вить верёвки.']
            .concat(kid.notes).concat(mnote).concat(bl ? [bl] : []) });
          G.pauseEv.push(events[events.length - 1]);
          delete kid.notes;
        }
        /* с 4-й стадии перемены хозяйка рожает одна — там, куда тянет кровь */
        if (G.mutAlone()) {
          var E = events[events.length - 1];
          E.text = [G.mutNest(), (ks.length > 1 ? 'Детей — ' + ks.length + ': ' : 'Дитя — ') + kidsList(ks) + (kitten ? ', и ещё котёнок' : '') + '.'].concat(allN).concat(mnote);
          if (G.mutEasy()) E.text.push('Роды были лёгкими — уже назавтра ты была на ногах.');
        }
        if (noGapNow) {
          F.post = 0; F.weakUntil = 0; F.mwBan = 0; F.lockUntil = S.abs; F.nextC = S.abs + 1; F.nextFixed = true;
          events[events.length - 1].text.push('Заговор ведуньи держит: молоко ушло в тот же день, и утроба снова открыта — на другой день понесёшь опять.');
          G.lifeAdd('noGapBirths');
        }
        G.mutAfterBirth(ks, events);
      }
    } else if (G.rollNext() && S.abs >= F.nextC && S.abs >= G.lockUntil() && F.post === 0) {
      /* зачатие: день заранее «выпадает» с ежедневным шансом (см. rollNext) — так повитуха может его предсказать */
      var age = G.heroAge();
      F.nextC = null; F.nextFixed = false;
      if (!(G.beastConvert && G.beastConvert(events, F.splitWomb ? F.mut.type : null))) {
        var hidden = Math.random() < 0.25; /* в 75% случаев замечает уже в первом триместре */
        var mo = G.multiOdds(), x = Math.random(), cnt = x < mo.q ? 4 : x < mo.q + mo.r ? 3 : x < mo.q + mo.r + mo.t ? 2 : 1;
        cnt = G.mutConceive(cnt);
        cnt = Math.max(1, Math.min(cnt, G.maxKids() - G.nOwn()));
        F.multiWish = null;
        G.life(); G.lifeAdd('pregs');
        F.preg = { start: S.abs, known: false, hidden: hidden, reveal: hidden ? rint(12, 14) : rint(5, 9), count: cnt };
        if (F.lover && S.abs <= F.lover.until) F.preg.lover = { id: F.lover.id, name: F.lover.name, who: F.lover.who, kin: F.lover.kin, genes: F.lover.genes };
        /* не всякая беременность донашивается: чаще всего теряют в первые месяцы */
        var lc = G.lossChance(age);
        if (age >= 33 && G.nOwn() < 8) lc *= Math.max(0.3, 1 - (8 - G.nOwn()) * 0.12);
        if (cnt > 1) lc += 0.06 * (cnt - 1);
        if (G.nOwn() >= G.MANY_KIDS && !F.maxKids && !G.mutNoLimit()) lc = Math.min(0.9, lc + 0.15);
        if (F.womb) lc = Math.min(lc, 0.05);
        if (Math.random() < lc) F.preg.loss = Math.random() < 0.8 ? rint(3, 11) : rint(12, 20);
      }
    }

    /* дни рождения детей */
    F.kids.forEach(function (k) {
      if (k.married || k.dead || k.away) return;
      var dd = S.abs - k.born;
      if (dd <= 0 || dd % YD) return;
      var a = dd / YD;
      if (a > G.KID_WORK_AGE) k.skill = Math.min(0.92, k.skill + (G.hasCond(k, 'rick') || G.hasCond(k, 'slab') ? 0.01 : 0.02));
      if (k.wife !== undefined && k.wife !== null) return;
      if (a === G.KID_WORK_AGE) events.push({ title: k.name + ': ' + G.ageWord(a), text: [k.sex === 'f'
        ? k.name + ' подросла. Теперь её можно звать в помощь: мять, трепать, чесать и прясть. Работает она сама, не тратя твоих дней, и умение её растёт с каждым делом.'
        : k.name + ' подрос. Теперь он может полоть и теребить лён, отбивать коробочки, мять и вить верёвки — сам, не тратя твоих дней.'] });
      if (a === G.DOWRY_AGE && k.sex === 'f') events.push({ title: k.name + ': ' + G.ageWord(a), text: ['Пора копить ' + G.dat(k.name) + ' приданое: холсты, белёные полотна и рушники. Сундук — в карточке дочери во дворе.', 'К шестнадцати годам он должен быть полон. Чем лучше она сама прядёт и треплет, тем охотнее посватаются.'] });
      if (a === G.BRIDE_AGE && k.sex === 'f') events.push({ title: k.name + ': ' + G.ageWord(a), text: [G.rel(k).charAt(0).toUpperCase() + G.rel(k).slice(1) + ' на выданье. Сваты ходят после Покрова — если сундук будет полон.'] });
    });

    /* смерть детей: чаще всего — младенцами; сыновей, бывало, забирали река, извоз и рекрутчина */
    G.kidHome().forEach(function (k) {
      var a = G.kidAge(k), q = G.childDeath(k, a);
      if (Math.random() >= 1 - Math.pow(1 - q, 1 / YD)) return;
      G.kidDies(k, events);
    });

    /* хозяйка в летах: с шестидесяти год от года всё ближе к концу */
    if (F.doomAt && S.abs >= F.doomAt) { G.doomDies(events); return; }
    if (Math.random() < 1 - Math.pow(1 - G.heroDeath(), 1 / YD)) { G.heroDies(events); return; }

    /* родня: внуки, невестки, хвори, свадьбы сыновей, смерти в чужих семьях */
    G.kinDay(events);
    if (F.pendingHeir) return;
    G.affairDay(events);
    G.mutDay(events);
    G.mutDoomDay(events);
    /* рубаха больше не нужна в приданое: что уже лежало в сундуках — назад в амбар */
    if (!F.noShirt) { F.noShirt = 1; F.kids.forEach(function (k) { var n = k.dowry && k.dowry.rubaha; if (n && !k.married && !k.dead) { var h = 0; for (var r in k.dowry) h += k.dowry[r]; var q = h ? k.dq / h : 0.6; G.add('rubaha', n, q); k.dq -= q * n; delete k.dowry.rubaha; } }); }
    if (F.dowryFirst !== false) G.dowryAuto();

    /* с пятидесяти пяти внуков приводят погостить по праздникам */
    var h0 = G.holiday();
    if (h0 && ['pokrov', 'maslenitsa', 'kupala'].indexOf(h0.id) >= 0 && G.heroAge() >= 55) {
      F.kids.forEach(function (k) {
        if (!k.married || k.dead || k.mother !== F.heroId) return;
        var gk = G.childrenOf(k.id).filter(function (c) { return !c.dead; }).length;
        if (!gk) return;
        var gift = G.pick([['tonkaya', 2, 'внучки напряли тебе тонкой пряжи'], ['kudel', 3, 'внуки натрепали и вычесали кудели'], ['verevka', 1, 'внук свил верёвку'], [null, 0, 'внуки принесли пирогов и гостинцев']]);
        if (gift[0]) G.add(gift[0], gift[1], 0.65);
        events.push({ title: 'Внуки в гостях', text: [k.name + ' привела ' + (gk === 1 ? 'внука' : 'внуков (' + gk + ')') + ' погостить к бабушке.', 'В подарок ' + gift[2] + (gift[0] ? ': +' + gift[1] + ' ' + G.RES[gift[0]].name.toLowerCase() + '.' : '.')] });
      });
    }

    /* Покров — сватовство */
    var hol = G.holiday();
    if (hol && hol.id === 'pokrov' && F.single && G.heroAge() >= G.BRIDE_AGE) {
      var nb = G.bastards ? G.bastards() : 0;
      if (Math.random() < 0.75 * Math.pow(0.7, nb)) {
        F.single = false; F.wedAbs = S.abs; F.husId = null; F.husGenes = G.randGenes();
        F.log.push({ y: S.year, t: 'Свадьба: в дом вошёл зять-примак' });
        events.push({ title: 'Свадьба', text: ['Невеста с домом и хозяйством — завидная. После Покрова сваты пришли из соседней деревни: жених согласен идти к тебе в дом примаком.',
          'Сыграли свадьбу. Теперь в доме снова есть мужик — и снова могут быть дети.'] });
      } else events.push(nb ? { title: 'Сваты обошли двор', text: [G.pick(G.BASTARD_POKROV)] } : { title: 'Сватовство отложили', text: ['Сваты приходили, да не сговорились: жених не захотел идти в примаки. Через год придут другие.'] });
    }
    if (hol && hol.id === 'pokrov') {
      G.kidHome().forEach(function (k) {
        if (k.sex !== 'f' || G.kidAge(k) < G.BRIDE_AGE || (k.wife !== undefined && k.wife !== null)) return;
        var c = G.dowryCount(k);
        if (!c.full) { events.push({ title: 'Сваты не пришли', text: ['Без приданого не сватают: сундук ' + G.gen(k.name) + ' ещё не полон (' + c.have + ' из ' + c.total + '). Сваты пойдут к ней на следующий Покров.'] }); return; }
        var p = G.matchChance(k);
        k.tries++;
        if (Math.random() < p) {
          k.married = { year: S.year, q: c.q, at: S.abs };
          k.grand = 0; k.gnext = S.abs + rint(50, 100);
          var gift = 30 + Math.round(c.q * 30);
          S.coins += gift;
          F.log.push({ y: S.year, t: k.name + ' вышла замуж' });
          G.unlock('svatovstvo');
          var om = G.oldMaster(k.skill, G.kidAge(k));
          events.push({ title: 'Свадьба: ' + k.name, text: [(om ? 'Посватался вдовый хозяин из соседней деревни — наслышан был о её руках. ' : 'Пришли сваты из соседней деревни и ударили по рукам. ') + k.name + ' выходит замуж!',
            'Её приданое разложили напоказ, и соседки одобрительно цокали языками. Жених заплатил кладку — ' + G.kop(gift) + '.',
            'Теперь ' + k.name + ' будет хозяйкой в своём доме и прясть станет уже на свою семью.'].concat(om ? ['«Не в годах счастье, а в руках, — говорила на свадьбе сваха. — Такая хозяйка дом из нужды вытянет»'] : []) });
        } else if (G.oldMaster(k.skill, G.kidAge(k))) {
          events.push({ title: 'Сваты ушли ни с чем', text: ['Сваты приходили к ' + G.dat(k.name) + ', долго разглядывали её холсты и рушники, хвалили — да и ушли: невеста-де старовата.',
            G.oldMasterSay(k.name, G.kidAge(k))] });
        } else {
          events.push({ title: 'Сваты ушли ни с чем', text: ['Сваты приходили к ' + G.dat(k.name) + ', посидели, посмотрели приданое — да и ушли: невеста-де рукодельем не славится.',
            'Пусть больше прядёт и треплет — умение растёт с каждым делом, а через год сваты придут опять.'] });
        }
      });
    }
  };

  /* ---------- Смерть и наследство ---------- */
  /* годовой шанс умереть ребёнку или взрослому сыну/дочери, живущим дома */
  G.childDeath = function (k, a) {
    var q = a < 1 ? 0.07 : a < 5 ? 0.02 : a < 15 ? 0.006 : a < 50 ? (k.sex === 'm' ? 0.007 : 0.003) : a < 60 ? 0.015 : Math.min(0.9, 0.04 * Math.exp(0.12 * (a - 60)));
    return Math.min(0.95, q * (G.S.tools.banya ? 0.8 : 1) * G.condDie(k, a));
  };
  G.DEATH_CAUSE = {
    baby: ['огневица — сгорел' + '{a} в горячке за три дня', 'родимчик — ночью забил' + '{ся} в судорогах', 'грудная простуда'],
    small: ['оспа', 'горловая болезнь — задохнул' + '{ся}', 'скарлатина', 'кровавый понос в жаркое лето'],
    boy: ['утонул в реке, купаясь с ребятами', 'простыл на покосе и сгорел в горячке', 'зашибло деревом в лесу'],
    girl: ['простыла и сгорела в горячке', 'оспа', 'утонула, полоская бельё на мостках'],
    man: ['утонул на сплаве леса', 'замёрз в извозе, в метель', 'взят в рекруты и сгинул на войне', 'надорвался на тяжёлой работе'],
    man2: ['утонул на сплаве леса', 'замёрз в извозе, в метель', 'надорвался на тяжёлой работе', 'слёг с горячкой и не встал'],
    woman: ['сгорела в горячке', 'чахотка — истаяла за зиму'],
    old: ['умер{ла} от старости, тихо, во сне', 'слёг{ла} с хворью и не встал{а}', 'отошёл{ла} после долгой болезни']
  };
  G.kidDies = function (k, events, why) {
    var S = G.S, F = S.family, a = G.kidAge(k), f = k.sex === 'f', close = G.isClose(k);
    var pool = a < 1 ? G.DEATH_CAUSE.baby : a < 5 ? G.DEATH_CAUSE.small : a < 15 ? G.DEATH_CAUSE[f ? 'girl' : 'boy'] : a >= 55 ? G.DEATH_CAUSE.old : f ? G.DEATH_CAUSE.woman : G.DEATH_CAUSE[a < 35 ? 'man' : 'man2'];
    var cause = why || G.pick(pool).replace('{a}', f ? 'а' : '').replace('{ся}', f ? 'ась' : 'ся').replace('отошёл{ла}', f ? 'отошла' : 'отошёл').replace('слёг{ла}', f ? 'слегла' : 'слёг').replace(/\{ла\}/g, f ? 'ла' : '').replace('{а}', f ? 'а' : '');
    var rel = G.rel(k);
    k.dead = { abs: S.abs, y: S.year, age: a, cause: cause }; k.standing = null; k.busy = 0; k.gnext = undefined; k.sick = null;
    /* сундук приданого возвращается в хозяйство */
    Object.keys(k.dowry || {}).forEach(function (r) { var n = k.dowry[r]; if (n) G.add(r, n, k.dq / Math.max(1, G.dowryCount(k).have)); });
    k.dowry = {};
    var age = a < 1 ? 'младенцем' : 'на ' + (a + 1) + '-м году';
    var widow = F.husId !== undefined && F.husId !== null && k.id === F.husId;
    if (widow) { F.husId = null; F.husGenes = null; F.single = true; F.preg = F.preg; }
    F.log.push({ y: S.year, t: 'Умер' + (f ? 'ла ' : ' ') + rel + ' ' + k.name + ' (' + (a < 1 ? 'до года' : G.ageWord(a)) + '): ' + cause });
    var txt = (rel.charAt(0).toUpperCase() + rel.slice(1)) + ' ' + k.name + ' умер' + (f ? 'ла' : '') + ' ' + age + '. ' + cause.charAt(0).toUpperCase() + cause.slice(1) + '.';
    if (!close) return;
    if (widow) txt += ' Ты овдовела.';
    events.push({ title: widow ? 'Овдовела' : 'Горе в доме', death: true, text: [txt, 'Отпели в церкви и похоронили на погосте под берёзами. Свекровь затеплила лампадку в красном углу, и всю неделю в доме говорили вполголоса.',
      widow ? 'Вдове с хозяйством недолго ходить одной: на Покров, глядишь, сосватают нового мужа — примаком в дом.' : a < 5 ? 'Так бывало почти в каждой семье: не всякое дитя доживало до пяти лет. Но от этого не легче.' : 'Его место за столом долго никто не занимал.'.replace('Его', f ? 'Её' : 'Его')] });
    /* смерть своего ребёнка не обрывает автоигру и сон, а ставит их на паузу; в итог она тоже попадёт */
    if (k.mother === F.heroId || k.par === F.heroId) { G.pauseEv.push(events[events.length - 1]); G.kinNews.push(txt); }
    else G.deathNews.push(txt);
  };
  /* хозяйке после шестидесяти: годовой шанс растёт; трудные роды укорачивают век, баня — продлевает */
  G.heroDeath = function () {
    var S = G.S, F = S.family;
    if (!F) return 0;
    var age = G.heroAge() + (F.lifeCut || 0);   /* годы, отданные ведунье за чадородие */
    if (age < 60) return 0;
    var hard = Math.min(5, (F.life && F.life.hard) || 0);
    return Math.min(0.9, 0.04 * Math.exp(0.12 * (age - 60)) * (S.tools.banya ? 0.85 : 1) * (1 + 0.04 * hard));
  };
  G.heroDies = function (events) {
    var S = G.S, F = S.family, age = G.heroAge(), heirs = G.heirs();
    F.pendingHeir = true; F.preg = null; F.ail = null;
    F.log.push({ y: S.year, t: (F.name ? 'Скончалась хозяйка ' + F.name : 'Ты скончалась') + ' на ' + (age + 1) + '-м году' });
    var txt = (F.name ? 'Хозяйка ' + F.name : 'Хозяйка') + ' тихо отошла на ' + (age + 1) + '-м году — под утро, после всенощной. Накануне ещё сидела за прялкой.';
    events.push({ title: 'Кончина хозяйки', death: true, text: [txt,
      'Обмыли, обрядили в рубаху, что сама вышила к смертному часу, и проводили всем селом. Холсты её работы постелили на поминальный стол.' + (F.lifeCut ? ' Старухи шептались: ведунья взяла своё — ' + G.ageWord(F.lifeCut) + ' жизни за долгое чадородие.' : ''),
      heirs.length ? 'Хозяйство переходит к дочери или внучке (а нет их — к сестре или племяннице). Выбери наследницу — с ней продолжится род.' : 'Ни дочерей, ни внучек, ни сестёр с племянницами, чтобы принять дом, не осталось. Род пресёкся.'] });
    G.deathNews.push(txt);
    if (!heirs.length) { S.over = { y: S.year, age: age }; F.pendingHeir = false; G.archiveHero(age); }
  };
  G.archiveHero = function (age) {
    var S = G.S, F = S.family, own = G.ownKids();
    S.dynasty = S.dynasty || [];
    S.dynasty.push({ name: F.name || 'первая хозяйка', gen: F.gen || 1, born: F.heroBorn, age: age, y: S.year,
      kids: own.length, dead: own.filter(function (k) { return k.dead; }).length, grand: G.grandTotal(),
      births: (F.life && F.life.births) || 0, losses: F.losses || 0, grown: F.grown || 0, single: !!F.single, wed: !!(F.gen > 1 && F.wedAbs !== undefined) });
  };
  G.yearOf = function (abs) { return Math.floor(abs / YD) + 1; };
  G.grandWord = function (n) { return n + ' ' + G.plural(n, 'внук', 'внука', 'внуков'); };

  /* положить вещь из амбара в сундук дочери */
  /* девушки, кому копить приданое, старшие — первыми */
  G.brides = function () {
    return G.kidHome().filter(function (k) { return k.sex === 'f' && (k.wife === undefined || k.wife === null) && G.kidAge(k) >= G.DOWRY_AGE && !G.dowryCount(k).full; })
      .sort(function (a, b) { return a.born - b.born; });
  };
  /* «приданое прежде всего»: всё годное сразу идёт в сундуки, старшей — первой */
  G.dowryAuto = function (only) {
    var n = 0;
    (only ? [only] : G.brides()).forEach(function (k) {
      Object.keys(G.DOWRY_GOAL).forEach(function (r) { while (G.putDowry(k, r)) n++; });
    });
    return n;
  };
  G.putDowry = function (k, r) {
    var need = G.DOWRY_GOAL[r] || 0;
    if ((k.dowry[r] || 0) >= need || !G.cnt(r)) return false;
    var t = G.take(r, 1);
    k.dowry[r] = (k.dowry[r] || 0) + 1; k.dq += t.q;
    return true;
  };
})();
