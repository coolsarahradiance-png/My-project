import { core, russian } from '../core/lang'
import type { ItemId, Phrase } from '../core/types'
import { novelty } from '../engine/analyze'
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
  { id: 'have', topic: 3, title: 'У меня есть', after: ['n:kʼat'],
    text: '«У меня есть кошка» говорят как «я есть с кошкой». «С» – это {kʼat}.',
    examples: [['nem-ni-ap ŋi-kʼat', 'У меня есть кошка.'], ['nem-ni-ik ŋi-kʼat', 'У тебя есть кошка.']] },
  { id: 'have-not', topic: 3, title: 'У меня нет', after: ['f:nap', 'n:kʼat', 'v:kʷa', 'w:ŋapʼi'],
    text: 'Чтобы сказать «нет», добавь {kʷa} к слову «быть».',
    examples: [['nem-ni-ap-kʷa ŋapʼi-kʼat', 'У меня нет денег.'], ['nem-ni-ap-kʷa eŋak-ŋa', 'Я не дома.']] },
  { id: 'my', topic: 3, title: 'Мой и твой', after: ['n:pʼa', 'n:kʼa'],
    text: 'На имени {pʼa} значит «мой», а {kʼa} – «твой». Это те же звуки, что «меня» и «тебя» на глаголе.',
    examples: [['tʼemi-ni-at kʷetam-pʼa', 'Моя книга интересная.'], ['tʼemi-ni-at kʷetam-kʼa', 'Твоя книга интересная.']] },
  { id: 'order', topic: 3, title: 'Порядок слов', after: ['n:pʼa', 'f:nat', 'n:ŋa', 'w:neθa'],
    text: 'Сначала глагол, потом кто, потом где.',
    examples: [['nem-ni-at neθa-pʼa eŋak-ŋa', 'Моя сестра дома.'], ['ŋemi-ni-at neθa-pʼa', 'Моя сестра устала.']] },
]

export const ruleText = (r: Rule) =>
  r.text.replace(/\{([^}]+)\}/g, (_, s: string) => `-${core.cy(s)}`).replace(/\[([^\]]+)\]/g, (_, w: string) => russian(w))

export const examplePhrases = (r: Rule): Phrase[] => r.examples.map(([parts, ru]) => ({ parts, ru, source: `Правило: ${r.title}` }))

/** Первое правило, которое пора показать: всё из него уже встречалось. */
export function dueRule(topic: number, known: Known, shown: ReadonlySet<string>): Rule | null {
  return rules.find(r => r.topic === topic && !shown.has(r.id) && r.after.every(i => known.has(i))
    && examplePhrases(r).every(p => novelty(p, i => known.has(i)).length === 0)) ?? null
}
