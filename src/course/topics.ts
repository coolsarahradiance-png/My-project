import type { ItemId } from '../core/types'
import { topic1, topic2, topic3 } from './topics-1-3'
import { topic4, topic5, topic6 } from './topics-4-6'
import { topic7, topic8, topic9, topic10 } from './topics-7-10'
import { topic11, topic12, topic13, topic14, topic15 } from './topics-11-15'
import { topic16, topic17, topic18, topic19, topic20 } from './topics-16-20'

export interface Line { who: 'friend' | 'me'; parts: string; ru: string }
export interface TopicContent {
  /** Порядок знакомства. */
  order: ItemId[]
  /** Фразы, составленные для курса: [части, перевод]. */
  phrases: [parts: string, ru: string][]
  /** Разговор в конце темы: всё в нём уже знакомо. */
  talk: Line[]
}
export interface Topic {
  id: number
  title: string
  /** Суффиксы и приёмы, которые открывает тема. */
  grammar: ItemId[]
  content?: TopicContent
}
const g = (s: string) => s.split(/\s+/) as ItemId[]

export const topics: Topic[] = [
  { id: 1, title: 'Привет, спасибо, да, нет, имя', grammar: g('f:nap f:nik'), content: topic1 },
  { id: 2, title: 'Я и ты, мы; не; меня и тебя', grammar: g('v:ap v:ni v:ik v:im v:kʷa v:kʼa v:pʼa'), content: topic2 },
  { id: 3, title: '«Я человек», «я дома», «у меня есть», мой и твой', grammar: g('g:pred v:at f:nat n:ŋa n:kʼat n:pʼa n:kʼa'), content: topic3 },
  { id: 4, title: 'Хочу и не хочу', grammar: g('v:ŋe'), content: topic4 },
  { id: 5, title: 'Вопросы', grammar: g('v:te'), content: topic5 },
  { id: 6, title: 'Кого и что', grammar: g('v:βe d:m'), content: topic6 },
  { id: 7, title: 'Он, мы, вы, они', grammar: g('v:ikak v:atak v:nit v:kʰe v:pʰe f:nim f:nikak f:natak'), content: topic7 },
  { id: 8, title: 'Мой, твой, этот, много', grammar: g('n:na n:ak v:me i:mima:mi'), content: topic8 },
  { id: 9, title: 'Где, куда, откуда, с кем', grammar: g('n:mi n:tip n:nam n:kit n:pim n:θip n:pʼi n:ðam d:kam'), content: topic9 },
  { id: 10, title: 'Слияние звуков; его, наш, ваш', grammar: g('n:pa n:nit n:kʰe n:kʷa d:piŋ'), content: topic10 },
  { id: 11, title: 'Было; их', grammar: g('n:pʰa v:a v:ðe v:ki'), content: topic11 },
  { id: 12, title: 'Будет, давай, сделай', grammar: g('v:βi v:θe v:ða v:ak v:tʼi'), content: topic12 },
  { id: 13, title: 'Могу и надо', grammar: g('v:tʼa v:kʰi'), content: topic13 },
  { id: 14, title: 'Числа, время, дни', grammar: g('g:count n:ðem'), content: topic14 },
  { id: 15, title: 'Новые слова из старых', grammar: g('d:θa d:tʼak d:ðaŋ d:kʷe d:mik'), content: topic15 },
  { id: 16, title: 'Три неправильных глагола', grammar: g('i:nem:me i:mima:man i:βipʼa:ŋe i:βipʼa:βi'), content: topic16 },
  { id: 17, title: 'Потому что, если, что, когда', grammar: g('v:mati v:pʼat v:kem v:mem v:ŋi n:nek n:tʰam'), content: topic17 },
  { id: 18, title: 'Сравнение, говорят, возможно', grammar: g('g:compare g:superlative v:tʰa v:θap r:redup v:ke'), content: topic18 },
  { id: 19, title: '«Который», другой «он», свой', grammar: g('g:relative v:atʼe v:tʼe n:ði v:ði n:ðek v:ta v:pʰi'), content: topic19 },
  { id: 20, title: 'Если бы, чтобы, хотя', grammar: g('g:would v:θea v:ðin v:ŋap v:tem v:tʰi v:men v:kip v:kʼi v:pʼe'), content: topic20 },
]
