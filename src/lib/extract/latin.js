// Распознавание латинских анатомических терминов и пар «русское название — латинское».

export const ABBR = {
  m: 'musculus', mm: 'musculi', n: 'nervus', nn: 'nervi', a: 'arteria', aa: 'arteriae',
  v: 'vena', vv: 'venae', lig: 'ligamentum', ligg: 'ligamenta', r: 'ramus', rr: 'rami',
  proc: 'processus', for: 'foramen', gl: 'glandula', gll: 'glandulae', tub: 'tuberculum',
  art: 'articulatio', artt: 'articulationes', sut: 'sutura', ln: 'lymphonodus', lnn: 'lymphonodi',
  tr: 'truncus', sin: 'sinus', sulc: 'sulcus', lam: 'lamina', fasc: 'fascia', nucl: 'nucleus',
  cart: 'cartilago', can: 'canalis', inc: 'incisura', tuber: 'tuberositas',
};

const ABBR_RE = Object.keys(ABBR).sort((a, b) => b.length - a.length).join('|');
const CAP_STARTERS = 'Musculus|Musculi|Nervus|Nervi|Arteria|Vena|Os|Ossa|Foramen|Fossa|Sulcus|Canalis|Ligamentum|Fascia|Galea|Platysma|Linea|Tendo|Venter|Bursa|Vagina|Retinaculum|Hiatus|Trigonum|Regio|Lacuna|Anulus|Annulus|Arcus|Septum|Spatium|Tractus|Plexus|Ramus|Truncus|Processus|Tuberculum|Tuberositas|Incisura|Margo|Facies|Angulus|Caput|Collum|Corpus|Crista|Spina';
const WORD = '[a-zæœ]{2,}';
const NUM = '(?:I{1,3}|IV|V|VI{1,3}|IX|X|XI{1,2})';
// Латинский термин: [сокращение.] слово (слово|et|римское число)*
export const LATIN_RE = new RegExp(
  `(?<![A-Za-zА-Яа-яЁё])(?:(?:${ABBR_RE})\\.\\s?(?:${WORD}|${NUM})|(?:${CAP_STARTERS})\\b|${WORD})(?:[ \\u00a0-]+(?:(?:${ABBR_RE})\\.\\s?)?(?:${WORD}|${NUM}(?![A-Za-z])))*`,
  'g'
);

const NOT_LATIN = new Set(['pdf', 'docx', 'pptx', 'txt', 'the', 'and', 'of', 'ok', 'see', 'via', 'http', 'https', 'www', 'com']);

export function findLatin(text) {
  const res = [];
  LATIN_RE.lastIndex = 0;
  let m;
  while ((m = LATIN_RE.exec(text))) {
    let t = m[0].replace(/[\s-]+$/, '');
    const words = t.split(/[\s-]+/);
    if (words.length === 1 && NOT_LATIN.has(t.toLowerCase())) continue;
    const hasAbbr = new RegExp(`^(?:${ABBR_RE})\\.`).test(t);
    // одиночные короткие слова без сокращения — скорее всего не термин
    if (!hasAbbr && words.length === 1 && t.length < 4) continue;
    res.push({ text: t, start: m.index, end: m.index + t.length, hasAbbr, words: words.length });
  }
  return res;
}

export function isLatin(s) {
  const t = String(s).trim();
  return !!t && /^[A-Za-zæœ.\s-]+$/.test(t) && /[a-z]{2}/i.test(t);
}

const DELIM = /[.;:!?()«»"—–]|---|--|\s-\s|^/g;

function lastDelimIndex(s) {
  let idx = -1;
  const re = /[.;:!?()«»"—–\u2014]|\s-\s|(?:^|\s)(?:—|–)\s/g;
  let m;
  while ((m = re.exec(s))) idx = m.index + m[0].length;
  return idx;
}

// boldRanges: [[start,end], ...] в координатах text
export function termPairs(text, boldRanges = []) {
  const out = [];
  for (const L of findLatin(text)) {
    const before = text.slice(0, L.start);
    const inParens = /\(\s*$/.test(before);
    const afterComma = /,\s*$/.test(before);
    if (!inParens && !afterComma) continue;
    const cut = before.replace(/[(,]\s*$/, '');
    if (!/[А-Яа-яЁё]/.test(cut.slice(-60))) continue;
    // Жирный отрезок, заканчивающийся прямо перед разделителем.
    const br = boldRanges.find(([s, e]) => text.slice(s, e).trim() && Math.abs(e - cut.trimEnd().length) <= 1);
    let ru, flags = [];
    if (br) {
      ru = text.slice(br[0], br[1]).trim();
      // Жирный отрезок может содержать определение («Мышца (musculus) — орган»)
      if (inParens && ru.length > cut.length - br[0]) ru = cut.slice(br[0]).trim();
    } else {
      let start = lastDelimIndex(cut);
      ru = cut.slice(Math.max(0, start)).trim();
      if (/\sи\s/.test(ru) && !/\bet\b|^(mm|nn|aa|vv|ligg|rr)\./.test(L.text)) ru = ru.split(/\sи\s/).pop();
      const w = ru.split(/\s+/);
      if (w.length > 5) {
        ru = w.slice(-Math.min(4, Math.max(2, L.words))).join(' ');
        flags.push('boundary');
      }
    }
    ru = ru.replace(/^[,\s–—-]+|[,\s–—-]+$/g, '').replace(/^(и|а|но|или|это|—)\s+/i, '');
    if (!ru || !/[А-Яа-яЁё]/.test(ru) || ru.split(/\s+/).length > 7) continue;
    out.push({ ru, la: L.text, start: L.start, end: L.end, flags, inParens });
  }
  return out;
}

// Разбирает «Жевательная, m. masseter» → { ru: 'Жевательная', la: 'm. masseter' }
export function splitEntity(text) {
  const pairs = termPairs(text, [[0, text.search(/[,(]/) > 0 ? text.search(/[,(]/) : 0]]);
  if (pairs.length) {
    const p = pairs[0];
    const tail = text.slice(p.end).replace(/^[\s,)]+/, '').trim();
    return { ru: p.ru, la: p.la, rest: tail };
  }
  if (isLatin(text)) return { ru: '', la: text.trim(), rest: '' };
  return { ru: text.trim(), la: '', rest: '' };
}

export function expandLatin(s) {
  return String(s)
    .toLowerCase()
    .replace(/æ/g, 'ae').replace(/œ/g, 'oe')
    .replace(new RegExp(`\\b(${ABBR_RE})\\.\\s*`, 'g'), (_, a) => ABBR[a] + ' ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
