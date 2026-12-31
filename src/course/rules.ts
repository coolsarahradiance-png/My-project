import { core, russian } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { novelty } from '../engine/analyze'
import { rules11to20 } from './rules-11-20'
import { rules4to10 } from './rules-4-10'
import type { Known } from '../engine/select'

/**
 * Карточка правила. Не больше двух предложений и двух примеров,
 * показывается только после того, как всё из `after` уже встретилось.
 * В тексте {ap} – суффикс, [nap] – слово: они выводятся русской записью.
 */
export interface Rule {
  id: string
  topic: number
  title: string
  text: string
  examples: [parts: string, ru: string][]
  after: ItemId[]
}

export const rules: Rule[] = [
  { id: 'stress', topic: 1, title: 'Ударение', after: ['c:kʼaðe nem-ni-ik'],
    text: 'Ударение падает на второй слог. Если слог один, ударение на нём.',
    examples: [['βeβim naken', 'Добрый день!'], ['kʼaðe nem-ni-ik', 'Как ты?']] },
  { id: 'be', topic: 1, title: 'Я есть, ты есть', after: ['f:nap', 'f:nik'],
    text: '[nap] значит «я есть», [nik] – «ты есть». Отдельное слово «я» или «ты» не нужно.',
    examples: [['nem-ni-ap βeβim', 'У меня всё хорошо.'], ['kʼaðe nem-ni-ik', 'Как ты?']] },
  { id: 'adjective', topic: 1, title: 'Какой', after: ['w:βeβim', 'c:βeβim mekʼi'],
    text: 'Слово «какой» стоит перед именем. Мужского и женского рода нет: [βeβim] – и «добрый», и «доброе».',
    examples: [['βeβim naken', 'Добрый день!'], ['βeβim mekʼi', 'Добрый вечер!']] },

  { id: 'thanks', topic: 1, title: 'Почему «спасибо» такое длинное', after: ['c:βeβim-ni-ik', 'w:βeβim'],
    text: '«Спасибо» дословно – «ты хорошая»: [βeβim] «хороший», {ni} «сейчас», {ik} «ты».',
    examples: [['βeβim-ni-ik', 'Спасибо! (ты добра)']] },
  { id: 'soften', topic: 1, title: 'Звуки подстраиваются', after: ['c:βeβim-ni-ik', 'w:βeβim', 'w:θi'],
    text: 'На стыке частей соседние звуки сближаются: м перед н становится н. Поэтому [βeβim] + {ni} звучит «вэви́нни».',
    examples: [['βeβim naken', 'Добрый день!'], ['βeβim-ni-ik', 'Спасибо! (ты добра)']] },
  { id: 'signs', topic: 1, title: 'Знаки ъ и х', after: ['c:kap kʼa', 'c:pan-ni-at kʰape-kʼa'],
    text: 'Знак ъ после согласной – короткий щелчок, а х – выдох. Это разные звуки, и слова из-за них разные.',
    examples: [['kap kʼa', 'А ты?'], ['pan-ni-at kʰape-kʼa', 'Как тебя зовут?']] },
  { id: 'name', topic: 1, title: 'Кто твоё имя', after: ['c:pan-ni-at kʰape-kʼa', 'c:@-ni-at kʰape-pʼa'],
    text: 'Дословно спрашивают «кто твоё имя»: [pan] «кто», [kʰape] «имя». На имени {kʼa} значит «твоё», {pʼa} – «моё».',
    examples: [['pan-ni-at kʰape-kʼa', 'Как тебя зовут?'], ['tipan-ni-at kʰape-pʼa', 'Меня зовут Типан.']] },
  { id: 'see-you', topic: 1, title: 'Из чего «увидимся»', after: ['c:mapi-tʼi-βi-im kaðat'],
    text: '[mapi] «видеть» + {tʼi} «друг друга» + {βi} «будет» + {im} «мы». Один глагол говорит целую фразу.',
    examples: [['mapi-tʼi-βi-im kaðat', 'Увидимся завтра!']] },
  { id: 'sleep-well', topic: 1, title: 'Просьба: -за', after: ['c:anam-ða βeβim'],
    text: '«Спокойной ночи» дословно – «спи хорошо». {ða} на глаголе – просьба одному человеку.',
    examples: [['anam-ða βeβim', 'Спокойной ночи! (спи хорошо)']] },

  { id: 'verb', topic: 2, title: 'Как собран глагол', after: ['v:ap', 'w:kʼine', 'v:ni'],
    text: 'Сначала корень, потом время, потом кто: къинэ + ни + ап. Части всегда идут в этом порядке.',
    examples: [['kʼine-ni-ap', 'Я учусь.']] },
  { id: 'person', topic: 2, title: 'Кто: я и ты', after: ['v:ap', 'v:ik'],
    text: '{ap} – «я», {ik} – «ты». Меняется только этот конец, остальное то же.',
    examples: [['kʼine-ni-ap', 'Я учусь.'], ['kʼine-ni-ik', 'Ты учишься.']] },
  { id: 'we', topic: 2, title: 'Мы', after: ['v:im'],
    text: '{im} значит «мы». Он стоит там же, где {ap} и {ik}.',
    examples: [['kʼine-ni-im', 'Мы учимся.'], ['meθa-ni-im', 'Мы работаем.']] },
  { id: 'not', topic: 2, title: 'Не', after: ['v:kʷa'],
    text: '{kʷa} значит «не» и ставится в конец глагола.',
    examples: [['meθa-ni-ap', 'Я работаю.'], ['meθa-ni-ap-kʷa', 'Я не работаю.']] },
  { id: 'me-you', topic: 2, title: 'Меня и тебя', after: ['v:kʼa', 'v:pʼa'],
    text: '{pʼa} – «меня», {kʼa} – «тебя». Сначала кто, потом кого.',
    examples: [['tʼika-ni-ap-kʼa', 'Я тебя понимаю.'], ['tʼika-ni-ik-pʼa', 'Ты меня понимаешь.']] },
  { id: 'when-word', topic: 2, title: 'Место слова «когда»', after: ['w:nakenna', 'w:nana'],
    text: 'Глагол стоит первым, а «сегодня» и «сейчас» – в конце.',
    examples: [['meθa-ni-ap nakenna', 'Сегодня я работаю.'], ['ðeme-ni-ap nana', 'Сейчас я отдыхаю.']] },

  { id: 'now', topic: 2, title: 'Зачем -ни', after: ['v:ni', 'v:ik', 'w:θimi'],
    text: '{ni} – настоящее время: это происходит сейчас. Кто делает, всегда приклеивается после времени.',
    examples: [['θimi-ni-ap', 'Я смеюсь.'], ['θimi-ni-ik', 'Ты смеёшься.']] },
  { id: 'no-i', topic: 2, title: 'Где слово «я»', after: ['v:ap', 'w:meθa', 'w:kap', 'w:kʼa'],
    text: '«Я» и «ты» уже сидят внутри глагола. Отдельное [kʼa] «ты» нужно, только когда глагола нет.',
    examples: [['meθa-ni-ap', 'Я работаю.'], ['meθa-ni-ap. kap kʼa?', 'Я работаю. А ты?']] },
  { id: 'two-ands', topic: 2, title: 'Два разных «и»', after: ['c:tekʷe peŋ tekʷe', 'w:kap', 'w:meθa'],
    text: '[peŋ] соединяет имена, [kap] – глаголы. «Договорились» – это «рука и рука», поэтому там [peŋ].',
    examples: [['tekʷe peŋ tekʷe', 'Договорились! (рука и рука)'], ['kʼine-ni-ap kap meθa-ni-ap', 'Я учусь и работаю.']] },
  { id: 'object', topic: 2, title: 'Когда нужно «тебя»', after: ['v:kʼa', 'w:tʼika', 'v:pʼa'],
    text: '«Меня» или «тебя» добавляют, когда ясно, о ком речь. Если важно само действие, глагол стоит без них.',
    examples: [['tʼika-ni-ap', 'Я понимаю.'], ['tʼika-ni-ap-kʼa', 'Я тебя понимаю.']] },
  { id: 'full-order', topic: 2, title: 'Весь глагол по порядку', after: ['v:kʷa', 'v:kʼa', 'w:tʼika'],
    text: 'Корень, время, кто, кого, «не»: тъика + ни + ап + къа + куа. Этот порядок не меняется никогда.',
    examples: [['tʼika-ni-ap-kʼa', 'Я тебя понимаю.'], ['tʼika-ni-ap-kʼa-kʷa', 'Я тебя не понимаю.']] },
  { id: 'this-day', topic: 2, title: 'Как устроено «сегодня»', after: ['w:naken', 'w:nakenna'],
    text: '[nakenna] складывается из [naken] «день» и {na} «этот». Получается «этот день».',
    examples: [['βeβim naken', 'Добрый день!'], ['kʼine-ni-ap nakenna', 'Сегодня я учусь.']] },

  { id: 'pred', topic: 3, title: 'Я – кто или какая', after: ['g:pred', 'w:epiŋ', 'w:ŋemi'],
    text: 'Отдельного слова «есть» здесь нет. Имя само получает окончания глагола: {ni} и {ap}.',
    examples: [['epiŋ-ni-ap', 'Я человек.'], ['ŋemi-ni-ap', 'Я устала.']] },
  { id: 'she', topic: 3, title: 'Он и она', after: ['v:at', 'f:nat'],
    text: '{at} значит и «он», и «она». «Быть» с ним звучит [nat].',
    examples: [['ŋemi-ni-at', 'Она устала.'], ['nem-ni-at eŋak-ŋa', 'Она дома.']] },
  { id: 'very', topic: 3, title: 'Очень', after: ['w:θaka'],
    text: '[θaka] «очень» стоит прямо перед своим словом.',
    examples: [['θaka ŋemi-ni-ap', 'Я очень устала.'], ['θaka pʼime-ni-ap', 'Я очень рада.']] },
  { id: 'in', topic: 3, title: 'Где', after: ['n:ŋa', 'w:kʷaŋe'],
    text: '{ŋa} значит «в» и приклеивается к имени сзади. Место стоит после глагола.',
    examples: [['nem-ni-ap eŋak-ŋa', 'Я дома.'], ['nem-ni-ap kʷaŋe-ŋa', 'Я в городе.']] },
  { id: 'but', topic: 3, title: 'Но', after: ['w:θa'],
    text: '[θa] «но» стоит между двумя мыслями. Каждая остаётся целой, со своим «кто».',
    examples: [['ŋemi-ni-ap, θa pʼime-ni-ap.', 'Я устала, но рада.']] },
  { id: 'nose', topic: 3, title: 'Почему энга́ннга', after: ['w:eŋak', 'n:ŋa', 'f:nat'],
    text: '[eŋak] «дом» + {ŋa} «в» звучит «энга́ннга»: к перед носовым звуком сам становится носовым. Части прежние, изменился только звук.',
    examples: [['nem-ni-ap eŋak-ŋa', 'Я дома.'], ['nem-ni-at eŋak-ŋa', 'Она дома.']] },
  { id: 'place', topic: 3, title: 'Место: -кам', after: ['w:tʰimekam', 'w:kimpetkam'],
    text: 'Магазин – это [tʰime] «покупать» + {kam} «место». Кафе – [kimpet] «есть» + то же {kam}.',
    examples: [['nem-ni-ap tʰimekam-ŋa', 'Я в магазине.'], ['nem-ni-ap kimpetkam-ŋa', 'Я в кафе.']] },
  { id: 'have', topic: 3, title: 'У меня есть', after: ['n:kʼat'],
    text: '«У меня есть кошка» говорят как «я есть с кошкой». «С» – это {kʼat}.',
    examples: [['nem-ni-ap ŋi-kʼat', 'У меня есть кошка.'], ['nem-ni-ik ŋi-kʼat', 'У тебя есть кошка.']] },
  { id: 'with', topic: 3, title: 'Со мной и у меня', after: ['w:pʼa', 'n:kʼat', 'w:neθa'],
    text: '{kʼat} всегда значит «с». «Ты со мной» и «у меня есть сестра» устроены одинаково: кто-то есть с кем-то.',
    examples: [['nem-ni-ik pʼa-kʼat', 'Ты со мной.'], ['nem-ni-ap neθa-kʼat', 'У меня есть сестра.']] },
  { id: 'book', topic: 3, title: 'Книга – «написанное»', after: ['w:kʷetam', 'n:kʼat', 'n:pʼa', 'w:tʼemi'],
    text: '[kʷetam] «книга» – это [kʷeta] «писать» + {m} «то, что получилось». Перед к её м звучит как нг: «куэта́нгкъат».',
    examples: [['tʼemi-ni-at kʷetam-pʼa', 'Моя книга интересная.'], ['nem-ni-ap kʷetam-kʼat', 'У меня есть книга.']] },
  { id: 'have-not', topic: 3, title: 'У меня нет', after: ['f:nap', 'n:kʼat', 'v:kʷa', 'w:ŋapʼi'],
    text: 'Чтобы сказать «нет», добавь {kʷa} к слову «быть».',
    examples: [['nem-ni-ap-kʷa ŋapʼi-kʼat', 'У меня нет денег.'], ['nem-ni-ap-kʷa eŋak-ŋa', 'Я не дома.']] },
  { id: 'my', topic: 3, title: 'Мой и твой', after: ['n:pʼa', 'n:kʼa'],
    text: 'На имени {pʼa} значит «мой», а {kʼa} – «твой». Это те же звуки, что «меня» и «тебя» на глаголе.',
    examples: [['tʼemi-ni-at kʷetam-pʼa', 'Моя книга интересная.'], ['tʼemi-ni-at kʷetam-kʼa', 'Твоя книга интересная.']] },
  { id: 'order', topic: 3, title: 'Порядок слов', after: ['n:pʼa', 'f:nat', 'n:ŋa', 'w:neθa'],
    text: 'Сначала глагол, потом кто, потом где.',
    examples: [['nem-ni-at neθa-pʼa eŋak-ŋa', 'Моя сестра дома.'], ['ŋemi-ni-at neθa-pʼa', 'Моя сестра устала.']] },
  ...rules4to10,
  ...rules11to20,
]

export const ruleText = (r: Rule) =>
  r.text.replace(/\{([^}]+)\}/g, (_, s: string) => `-${core.cy(s)}`).replace(/\[([^\]]+)\]/g, (_, w: string) => russian(w))

export const examplePhrases = (r: Rule): Phrase[] => r.examples.map(([parts, ru]) => ({ parts, ru, source: `Правило: ${r.title}` }))

/** Первое правило, которое пора показать: всё из него уже встречалось. */
export function dueRule(upTo: number, known: Known, shown: ReadonlySet<string>): Rule | null {
  return rules.find(r => r.topic <= upTo && !shown.has(r.id) && r.after.every(i => known.has(i))
    && examplePhrases(r).every(p => novelty(p, i => known.has(i)).length === 0)) ?? null
}
