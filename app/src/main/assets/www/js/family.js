/* Лён — семья: беременность, недомогания, роды, дети, приданое дочерям. */
(function () {
  var G = window.G;
  var YD = 48; /* дней в году: 12 месяцев по 4 дня */

  G.NAMES_F = ['Аксинья', 'Марфа', 'Дарья', 'Анна', 'Пелагея', 'Матрёна', 'Евдокия', 'Арина', 'Настасья', 'Прасковья', 'Татьяна', 'Василиса', 'Ульяна', 'Фёкла', 'Агафья', 'Мавра'];
  G.NAMES_M = ['Иван', 'Фёдор', 'Степан', 'Михаил', 'Пётр', 'Никита', 'Григорий', 'Тимофей', 'Василий', 'Яков', 'Семён', 'Андрей', 'Егор', 'Савелий', 'Кузьма', 'Ефим'];

  /* с семи лет: девочки — мять, трепать, чесать, прясть; мальчики — поле и верёвки */
  G.KID_JOBS = { f: ['break', 'scutch', 'hackle', 'spin'], m: ['weed', 'pull', 'rope'] };
  G.KID_WORK_AGE = 7;
  G.DOWRY_AGE = 12;   /* с этих лет копят приданое */
  G.BRIDE_AGE = 16;   /* с этих лет приходят сваты — на Покров */
  G.DOWRY_GOAL = { holst: 2, beleno: 2, rushnik: 2, rubaha: 1 };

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
    return { on: true, heroBorn: -17 * YD, preg: null, ail: null, strain: 0, post: 0, lastBirth: -999, kids: [], seq: 1, log: [] };
  };
  /* дополнить старое сохранение */
  G.migrateFamily = function (s) {
    if (s.abs === undefined) { var keep = G.S; G.S = s; s.abs = G.dayIndex(); G.S = keep; }
    if (!s.family) {
      s.family = G.newFamily();
      s.family.heroBorn = s.abs - (17 + s.year - 1) * YD;
    }
    s.family.kids.forEach(function (k) { if (k.married && k.grand === undefined) { k.grand = 0; k.gnext = s.abs + 50; } });
  };

  G.married = function () { var S = G.S; return S.chapter >= 1 || S.finished; };
  G.heroAge = function () { return Math.floor((G.S.abs - G.S.family.heroBorn) / YD); };
  G.kidAge = function (k) { return Math.floor((G.S.abs - k.born) / YD); };
  G.ageWord = function (n) { return n + ' ' + G.plural(n, 'год', 'года', 'лет'); };
  G.kidHome = function () { return G.S.family.kids.filter(function (k) { return !k.married; }); };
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
      var t = G.trimester(), p = w * TRI_PHYS[t] + f * (t === 2 ? 0.03 : 0);
      if (p > 0 && F.preg.known) why.push(t === 2 ? 'на последних месяцах тяжело работать' : 'тяжёлая работа даётся труднее');
      pen += p;
    }
    if (F.post > 0 && w) { pen += w * 0.18; why.push('ты ещё не оправилась после родов'); }
    if (F.ail) {
      var A = G.AILS[F.ail.id], a = (A.all || 0) + w * (A.phys || 0) + f * (A.fine || 0);
      if (a > 0) { pen += a; why.push(A.name.toLowerCase()); }
    }
    pen = Math.min(0.45, pen);
    if (pen < 0.005) return { mult: 1, note: '' };
    var pct = Math.round(pen * 100);
    var note = F.preg && !F.preg.known
      ? 'Тебе нездоровится' + (F.ail ? ' (' + G.AILS[F.ail.id].name.toLowerCase() + ')' : '') + ', и работа шла тяжелее обычного (−' + pct + '%). Отчего бы это?'
      : 'Работа шла тяжелее обычного (−' + pct + '%): ' + (why.length ? why.join(', ') : 'ты носишь ребёнка') + '.';
    return { mult: 1 - pen, pct: pct, note: '<p class="muted preg-note">' + G.esc(note) + '</p>' };
  };
  /* тяжёлый труд во время беременности копит усталость — чаще недомогания */
  G.noteWork = function (jobId) {
    var F = G.S.family;
    if (F && F.preg) F.strain = Math.min(4, F.strain + (G.PHYS[jobId] || 0));
  };
  /* отдых снимает усталость и часто — недомогание */
  G.restFamily = function () {
    var F = G.S.family, out = '';
    if (!F) return out;
    if (F.preg || F.post) F.strain = 0;
    if (F.ail && (G.S.tools.banya || Math.random() < 0.6)) { out = 'Отлежалась — ' + G.AILS[F.ail.id].name.toLowerCase() + ' отступила.'; F.ail = null; }
    return out;
  };

  function newKid(F) {
    /* оберег от повитухи склоняет к желанному полу: 70 из 100 */
    var sex = F.sexWish ? (Math.random() < 0.7 ? F.sexWish : (F.sexWish === 'f' ? 'm' : 'f')) : (Math.random() < 0.5 ? 'f' : 'm');
    F.sexWish = null;
    var used = F.kids.map(function (k) { return k.name; });
    var pool = (sex === 'f' ? G.NAMES_F : G.NAMES_M).filter(function (n) { return used.indexOf(n) < 0; });
    var name = G.pick(pool.length ? pool : (sex === 'f' ? G.NAMES_F : G.NAMES_M));
    var k = { id: F.seq++, name: name, sex: sex, born: G.S.abs, skill: 0.25, busy: 0, done: 0, dowry: {}, dq: 0, married: null, tries: 0 };
    F.kids.push(k);
    return k;
  }

  /* Шанс зачатия за день. Цикл: 36 дней беременности + 30 дней кормления + ожидание.
     0.035 → ожидание ~29 дней, цикл ~95 дней ≈ 2 года; 0.008 → ~125 дней, цикл ~190 ≈ 4 года. */
  /* Доля беременностей, которые не донашивают (без учёта надрыва). Вместе с частотой зачатий даёт 8–12 детей за жизнь. */
  G.lossChance = function (age) { return age < 30 ? 0.44 : age < 35 ? 0.5 : age < 40 ? 0.58 : age < 45 ? 0.66 : 0.8; };
  G.conceiveChance = function (age) { return age >= 16 && age < 45 ? 0.035 : age >= 45 && age < 55 ? 0.008 : 0; };

  /* Пауза после родов: пока кормят грудью, не беременеют. Повитуха может научить кормить недолго. */
  G.nurseGap = function () { return G.S.family.shortNurse ? 10 : 30; };
  G.lockUntil = function () { var F = G.S.family; return F.lockUntil !== undefined ? F.lockUntil : F.lastBirth + 30; };
  /* может ли вообще ещё понести (без учёта паузы после родов) */
  G.fertile = function () {
    var F = G.S.family;
    return F.on && G.married() && !F.preg && F.kids.length < 12 && G.conceiveChance(G.heroAge()) > 0;
  };
  G.dayChance = function () { return G.conceiveChance(G.heroAge()) * G.blessMult(); };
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
      var d = G.pregDay(), m = G.pregMonth(), left = Math.max(1, 36 - d);
      if (!F.preg.known) {
        F.preg.known = true; F.preg.reveal = d;
        out.push('Повитуха пощупала живот, посмотрела глаза и улыбнулась: «Да ты, милая, тяжёлая! Уже ' + m + '-й месяц».');
      } else out.push('Повитуха пощупала живот: «Всё идёт как надо, ' + m + '-й месяц».');
      out.push('Родишь примерно через ' + G.days(left) + '. Тяжёлого не поднимай, мять и трепать отдай другим.');
      return out;
    }
    if (!F.on) return ['Беременности выключены в меню — повитухе нечего сказать.'];
    if (F.kids.length >= 12) return ['«Двенадцать детей подняла — больше Бог не даст. Отдыхай, матушка».'];
    var age = G.heroAge();
    if (G.conceiveChance(age) <= 0) return ['«Годы твои вышли — теперь жди внуков».'];
    G.rollNext();
    var now = S.abs, lock = G.lockUntil() - now;
    if (lock > 0) out.push(F.shortNurse
      ? 'Ребёнка ты кормишь недолго, на рожке. Ещё ' + G.days(lock) + ' — и снова сможешь понести.'
      : 'Пока кормишь грудью, не понесёшь — ещё ' + G.days(lock) + '. Если невтерпёж, отлучай дитя раньше, на рожок.');
    if (F.post > 0) out.push('После родов отлежись ещё ' + G.days(F.post) + '.');
    var n = F.nextC - now;
    var lo = Math.max(0, n - rint(1, 3)), hi = n + rint(1, 3);
    out.push(n <= 1 ? 'Повитуха пошептала над водой и сказала: «Скоро, совсем скоро — в ближайшие дни».'
      : 'Повитуха посчитала по луне и по приметам: «Понесёшь через ' + lo + '–' + hi + ' ' + G.plural(hi, 'день', 'дня', 'дней') + '».' + (G.blessMult() > 1 ? '' : ' Помолишься — будет скорее.'));
    if (age >= 45) out.push('«Годы уже не те — понести трудно, а доносить ещё труднее».');
    return out;
  };
  /* Заговор на скорое чадородие: травы, баня, заговор — понесёшь в ближайшие 10 дней, даже если ещё кормишь. */
  G.hastePrice = function () { var a = G.heroAge(); return a < 30 ? 300 : a < 40 ? 400 : 500; };
  G.haste = function () {
    var S = G.S, F = S.family;
    S.coins -= G.hastePrice();
    if (F.lockUntil === undefined || F.lockUntil > S.abs) F.lockUntil = S.abs;
    F.nextC = S.abs + Math.max(F.post, 1 + Math.floor(Math.random() * 10));
    F.nextFixed = true;
    return F.nextC - S.abs;
  };
  G.setSexWish = function (sex) { G.S.family.sexWish = sex; G.S.coins -= 5; G.unlock('povitukha'); };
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
    G.S.coins -= P.cost;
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
    if (G.heroAge() >= 55) return 'Своих детей уже не будет — теперь молятся о внуках.';
    if (F.kids.length >= 12) return 'Двенадцать детей — больше Бог не даст.';
    return null;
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
    var p = 0.1 + 0.75 * k.skill + 0.3 * (c.q - 0.6) - Math.max(0, age - 19) * 0.06;
    return G.clamp(p, 0.05, 0.95);
  };
  G.brideWord = function (p) {
    return p >= 0.75 ? 'завидная невеста — слава о её руках идёт по округе' : p >= 0.55 ? 'хорошая невеста' : p >= 0.35 ? 'невеста как невеста — рукодельем пока не славится' : 'про неё говорят: «за прялкой не сиживала»';
  };

  /* Один прожитый день семьи. Вызывается из passDays после смены даты. */
  G.familyDay = function (events) {
    var S = G.S, F = S.family;
    if (!F) return;
    S.abs++;
    F.strain *= 0.6;
    if (F.post > 0) F.post--;
    F.kids.forEach(function (k) { if (k.busy > 0) k.busy--; });

    /* недомогания */
    if (F.ail) { F.ail.left--; if (F.ail.left <= 0) F.ail = null; }
    if (F.preg && !F.ail) {
      var d = G.pregDay();
      var ch = (0.07 + 0.05 * Math.min(3, F.strain) + (d < 12 ? 0.04 : 0)) * (S.tools.banya ? 0.5 : 1);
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
      if (F.preg.loss === undefined && pd < 21 && F.strain > 1 && Math.random() < 0.012 * F.strain) F.preg.loss = pd;
      if (F.preg.loss !== undefined && pd >= F.preg.loss) {
        var knew = F.preg.known || pd >= F.preg.reveal, strained = F.strain > 1.5;
        F.preg = null; F.ail = null; F.strain = 0; F.post = knew ? 4 : 2; F.lastBirth = S.abs - 20; F.lockUntil = S.abs + 10; F.nextC = null;
        F.losses = (F.losses || 0) + 1;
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
      }
      if (F.preg && pd >= 36) {
        var hard = Math.random() < 0.15;
        var kid = newKid(F);
        F.preg = null; F.ail = null; F.strain = 0; F.lastBirth = S.abs; F.post = S.tools.banya ? (hard ? 5 : 3) : (hard ? 9 : 5); F.lockUntil = S.abs + G.nurseGap(); F.nextC = null;
        F.log.push({ y: S.year, t: 'Родил' + (kid.sex === 'f' ? 'ась дочь ' : 'ся сын ') + kid.name });
        G.unlock('deti');
        events.push({ title: kid.sex === 'f' ? 'Родилась дочь' : 'Родился сын', text: [
          'Имя дали — ' + kid.name + '.',
          hard ? 'Роды были трудными. Ещё долго — ' + G.days(F.post) + ' — тяжёлая работа будет тебе не по силам.' : 'Повитуха довольна: и мать, и дитя здоровы. Несколько дней тяжёлая работа будет даваться труднее.',
          kid.sex === 'f' ? 'С семи лет дочь сможет мять, трепать, чесать и прясть, а с двенадцати — копить приданое.' : 'С семи лет сын сможет полоть и теребить лён и вить верёвки.'] });
      }
    } else if (G.rollNext() && S.abs >= F.nextC && S.abs >= G.lockUntil() && F.post === 0) {
      /* зачатие: день заранее «выпадает» с ежедневным шансом (см. rollNext) — так повитуха может его предсказать */
      var age = G.heroAge();
      F.nextC = null; F.nextFixed = false;
      {
        var hidden = Math.random() < 0.25; /* в 75% случаев замечает уже в первом триместре */
        F.preg = { start: S.abs, known: false, hidden: hidden, reveal: hidden ? rint(12, 14) : rint(5, 9) };
        /* не всякая беременность донашивается: чаще всего теряют в первые месяцы */
        var lc = G.lossChance(age);
        if (age >= 33 && F.kids.length < 8) lc *= Math.max(0.3, 1 - (8 - F.kids.length) * 0.12);
        if (Math.random() < lc) F.preg.loss = Math.random() < 0.8 ? rint(3, 11) : rint(12, 20);
      }
    }

    /* дни рождения детей */
    F.kids.forEach(function (k) {
      if (k.married) return;
      var dd = S.abs - k.born;
      if (dd <= 0 || dd % YD) return;
      var a = dd / YD;
      if (a > G.KID_WORK_AGE) k.skill = Math.min(0.92, k.skill + 0.02);
      if (a === G.KID_WORK_AGE) events.push({ title: k.name + ': ' + G.ageWord(a), text: [k.sex === 'f'
        ? k.name + ' подросла. Теперь её можно звать в помощь: мять, трепать, чесать и прясть. Работает она сама, не тратя твоих дней, и умение её растёт с каждым делом.'
        : k.name + ' подрос. Теперь он может полоть и теребить лён и вить верёвки — сам, не тратя твоих дней.'] });
      if (a === G.DOWRY_AGE && k.sex === 'f') events.push({ title: k.name + ': ' + G.ageWord(a), text: ['Пора копить ' + G.dat(k.name) + ' приданое: холсты, белёные полотна, рушники и вышитую рубаху. Сундук — в карточке дочери во дворе.', 'К шестнадцати годам он должен быть полон. Чем лучше она сама прядёт и треплет, тем охотнее посватаются.'] });
      if (a === G.BRIDE_AGE && k.sex === 'f') events.push({ title: k.name + ': ' + G.ageWord(a), text: ['Дочь на выданье. Сваты ходят после Покрова — если сундук будет полон.'] });
    });

    /* внуки: замужние дочери рожают примерно раз в два года, пока им нет сорока пяти */
    F.kids.forEach(function (k) {
      if (!k.married || k.gnext === undefined || S.abs < k.gnext) return;
      if (G.kidAge(k) >= 45) { k.gnext = undefined; return; }
      var f = Math.random() < 0.5;
      k.grand = (k.grand || 0) + 1; k.gnext = S.abs + rint(85, 105);
      events.push({ title: f ? 'Родилась внучка' : 'Родился внук', text: ['У ' + G.gen(k.name) + ' ' + (f ? 'родилась дочка' : 'родился сын') + '. Внуков у тебя теперь — ' + G.grandTotal() + '.'] });
    });
    /* с пятидесяти пяти внуков приводят погостить по праздникам */
    var h0 = G.holiday();
    if (h0 && ['pokrov', 'maslenitsa', 'kupala'].indexOf(h0.id) >= 0 && G.heroAge() >= 55) {
      F.kids.forEach(function (k) {
        if (!k.married || !k.grand) return;
        var gift = G.pick([['tonkaya', 2, 'внучки напряли тебе тонкой пряжи'], ['kudel', 3, 'внуки натрепали и вычесали кудели'], ['verevka', 1, 'внук свил верёвку'], [null, 0, 'внуки принесли пирогов и гостинцев']]);
        if (gift[0]) G.add(gift[0], gift[1], 0.65);
        events.push({ title: 'Внуки в гостях', text: [k.name + ' привела ' + (k.grand === 1 ? 'внука' : 'внуков (' + k.grand + ')') + ' погостить к бабушке.', 'В подарок ' + gift[2] + (gift[0] ? ': +' + gift[1] + ' ' + G.RES[gift[0]].name.toLowerCase() + '.' : '.')] });
      });
    }

    /* Покров — сватовство */
    var hol = G.holiday();
    if (hol && hol.id === 'pokrov') {
      G.kidHome().forEach(function (k) {
        if (k.sex !== 'f' || G.kidAge(k) < G.BRIDE_AGE) return;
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
          events.push({ title: 'Свадьба: ' + k.name, text: ['Пришли сваты из соседней деревни и ударили по рукам. ' + k.name + ' выходит замуж!',
            'Её приданое разложили напоказ, и соседки одобрительно цокали языками. Жених заплатил кладку — ' + G.kop(gift) + '.',
            'Теперь ' + k.name + ' будет хозяйкой в своём доме и прясть станет уже на свою семью.'] });
        } else {
          events.push({ title: 'Сваты ушли ни с чем', text: ['Сваты приходили к ' + G.dat(k.name) + ', посидели, посмотрели приданое — да и ушли: невеста-де рукодельем не славится.',
            'Пусть больше прядёт и треплет — умение растёт с каждым делом, а через год сваты придут опять.'] });
        }
      });
    }
  };

  G.grandTotal = function () { return G.S.family.kids.reduce(function (a, k) { return a + (k.grand || 0); }, 0); };
  G.grandWord = function (n) { return n + ' ' + G.plural(n, 'внук', 'внука', 'внуков'); };

  /* положить вещь из амбара в сундук дочери */
  G.putDowry = function (k, r) {
    var need = G.DOWRY_GOAL[r] || 0;
    if ((k.dowry[r] || 0) >= need || !G.cnt(r)) return false;
    var t = G.take(r, 1);
    k.dowry[r] = (k.dowry[r] || 0) + 1; k.dq += t.q;
    return true;
  };
})();
