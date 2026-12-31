import type { ItemId } from '../core/types'
import type { TopicContent } from './topics'

const c = (s: string): ItemId => `c:${s}`

export const topic1: TopicContent = {
  order: [
    c('βeβim naken'), c('kʼaðe nem-ni-ik'), c('nem-ni-ap βeβim'), 'f:nap', 'f:nik', c('kap kʼa'), c('βeβim-ni-ik'),
    'w:tʰe', 'w:θi', c('pan-ni-at kʰape-kʼa'), c('@-ni-at kʰape-pʼa'), c('βeβim θaki'), 'w:βeβim', 'w:naken', 'w:θaki',
    c('βeβim mekʼi'), 'w:mekʼi',
    c('tekʷe peŋ tekʷe'), 'w:ma', 'w:βaŋ', c('mapi-tʼi-βi-im kaðat'), c('anam-ða βeβim'),
  ],
  phrases: [
    ['tʰe, βeβim-ni-ik!', 'Да, спасибо!'],
    ['θi, βeβim-ni-ik.', 'Нет, спасибо.'],
    ['pan-ni-at kʰape-kʼa?', 'Как тебя зовут?'],
    ['tipan-ni-at kʰape-pʼa.', 'Меня зовут Типан.'],
    ['tʰe, ma.', 'Да, пожалуйста.'],
    ['βaŋ! βeβim-ni-ik!', 'Ого! Спасибо!'],
    ['βeβim naken! kʼaðe nem-ni-ik?', 'Добрый день! Как ты?'],
    ['nem-ni-ap βeβim. kap kʼa?', 'У меня всё хорошо. А ты?'],
    ['tʰe, tekʷe peŋ tekʷe!', 'Да, договорились!'],
  ],
  talk: [
    { who: 'friend', parts: 'βeβim naken! kʼaðe nem-ni-ik?', ru: 'Добрый день! Как ты?' },
    { who: 'me', parts: 'nem-ni-ap βeβim. kap kʼa?', ru: 'У меня всё хорошо. А ты?' },
    { who: 'friend', parts: 'nem-ni-ap βeβim, βeβim-ni-ik! pan-ni-at kʰape-kʼa?', ru: 'Хорошо, спасибо! Как тебя зовут?' },
    { who: 'me', parts: 'tipan-ni-at kʰape-pʼa. kap kʼa?', ru: 'Меня зовут Типан. А тебя?' },
    { who: 'friend', parts: 'temi-ni-at kʰape-pʼa. mapi-tʼi-βi-im kaðat!', ru: 'Меня зовут Тэми. Увидимся завтра!' },
    { who: 'me', parts: 'tʰe, tekʷe peŋ tekʷe!', ru: 'Да, договорились!' },
  ],
}

export const topic2: TopicContent = {
  order: [
    c('kʼine-ni-ap'), 'v:ap', 'w:kʼine', 'v:ni', 'v:ik', 'w:θimi', 'w:meθa', 'v:im', 'w:kap', 'w:kʼa', 'v:kʷa', 'w:ðeme',
    c('pʼaβi-ni-ap-kʼa'), 'w:pʼaβi', 'v:kʼa', 'v:pʼa', 'w:nakenna', 'w:tʼika', 'w:βina', 'w:nana', 'w:anam', 
    'w:nimpa', 'w:tʰepe', 'w:kʼeme',
  ],
  phrases: [
    ['kʼine-ni-ap', 'Я учусь.'], ['kʼine-ni-ik', 'Ты учишься.'],
    ['θimi-ni-ap', 'Я смеюсь.'], ['θimi-ni-ik', 'Ты смеёшься.'],
    ['meθa-ni-ap', 'Я работаю.'], ['meθa-ni-ik', 'Ты работаешь.'],
    ['ðeme-ni-ap', 'Я отдыхаю.'], ['ðeme-ni-ik', 'Ты отдыхаешь.'],
    ['tʼika-ni-ap', 'Я понимаю.'], ['tʼika-ni-ik', 'Ты понимаешь.'],
    ['βina-ni-ap', 'Я гуляю.'], ['βina-ni-ik', 'Ты гуляешь.'],
    ['anam-ni-ap', 'Я сплю.'], ['anam-ni-ik', 'Ты спишь.'],
    ['nimpa-ni-ap', 'Я думаю.'], ['nimpa-ni-ik', 'Ты думаешь.'],
    ['tʰepe-ni-ap', 'Я спешу.'], ['tʰepe-ni-ik', 'Ты спешишь.'],
    ['meθa-ni-ap nakenna', 'Сегодня я работаю.'], ['kʼine-ni-ap nakenna', 'Сегодня я учусь.'],
    ['ðeme-ni-ap nana', 'Сейчас я отдыхаю.'], ['βina-ni-ap nana', 'Сейчас я гуляю.'],
    ['kʼine-ni-ap kʼeme', 'Я снова учусь.'], ['θimi-ni-ik kʼeme', 'Ты снова смеёшься.'],
    ['kʼine-ni-im', 'Мы учимся.'], ['meθa-ni-im', 'Мы работаем.'], ['βina-ni-im', 'Мы гуляем.'], ['ðeme-ni-im', 'Мы отдыхаем.'],
    ['kʼine-ni-ap-kʷa', 'Я не учусь.'], ['meθa-ni-ap-kʷa', 'Я не работаю.'], ['meθa-ni-im-kʷa', 'Мы не работаем.'],
    ['tʼika-ni-ik-kʷa', 'Ты не понимаешь.'], ['anam-ni-ap-kʷa', 'Я не сплю.'],
    ['pʼaβi-ni-ap-kʼa', 'Я тебя люблю.'], ['pʼaβi-ni-ik-pʼa', 'Ты меня любишь.'],
    ['tʼika-ni-ap-kʼa', 'Я тебя понимаю.'], ['tʼika-ni-ik-pʼa', 'Ты меня понимаешь.'],
    ['tʼika-ni-ap-kʼa-kʷa', 'Я тебя не понимаю.'], ['tʼika-ni-ik-pʼa-kʷa', 'Ты меня не понимаешь.'],
    ['kʼine-ni-ap kap meθa-ni-ap', 'Я учусь и работаю.'], ['βina-ni-ap kap nimpa-ni-ap', 'Я гуляю и думаю.'],
    ['meθa-ni-ap. kap kʼa?', 'Я работаю. А ты?'], ['tʰe, tʼika-ni-ap.', 'Да, понимаю.'],
    ['θi, ðeme-ni-ap.', 'Нет, я отдыхаю.'],
  ],
  talk: [
    { who: 'friend', parts: 'βeβim naken! kʼaðe nem-ni-ik?', ru: 'Добрый день! Как ты?' },
    { who: 'me', parts: 'nem-ni-ap βeβim. kʼine-ni-ap nakenna. kap kʼa?', ru: 'Всё хорошо. Сегодня я учусь. А ты?' },
    { who: 'friend', parts: 'θi, ðeme-ni-ap-kʷa. meθa-ni-ap kap tʰepe-ni-ap.', ru: 'Нет, я не отдыхаю. Я работаю и спешу.' },
    { who: 'me', parts: 'tʼika-ni-ap-kʼa. ðeme-ni-ap nana.', ru: 'Я тебя понимаю. А я сейчас отдыхаю.' },
    { who: 'friend', parts: 'βaŋ! ðeme-ni-ik kap θimi-ni-ik!', ru: 'Ого! Ты отдыхаешь и смеёшься!' },
    { who: 'me', parts: 'tʰe! pʼaβi-ni-ap-kʼa!', ru: 'Да! Я тебя люблю!' },
  ],
}

export const topic3: TopicContent = {
  order: [
    'g:pred', 'w:epiŋ', 'w:ŋemi', 'w:pʼime', 'w:pʼemi', 'w:θa', 'v:at', 'w:θaka',
    c('nem-ni-ap eŋak-ŋa'), 'w:eŋak', 'n:ŋa', 'f:nat', 'w:kʷaŋe', 'w:tʰimekam', 'w:kimpetkam',
    c('nem-ni-ap ŋi-kʼat'), 'w:ŋi', 'n:kʼat', 'w:neθa', 'w:kʰape', 'n:pʼa', 'n:kʼa', 'w:pʼa', 'w:ðika', 'w:kʷetam', 'w:tʼemi', 'w:ŋapʼi', 'w:ðepe',
  ],
  phrases: [
    ['epiŋ-ni-ap', 'Я человек.'], ['epiŋ-ni-ik', 'Ты человек.'],
    ['ŋemi-ni-ap', 'Я устала.'], ['ŋemi-ni-ik', 'Ты устала.'],
    ['pʼime-ni-ap', 'Я рада.'], ['pʼime-ni-ik', 'Ты рада.'],
    ['pʼemi-ni-ik', 'Ты подруга.'], ['pʼemi-ni-ap', 'Я подруга.'],
    ['ŋemi-ni-ap, θa pʼime-ni-ap.', 'Я устала, но рада.'],
    ['θaka ŋemi-ni-ap', 'Я очень устала.'], ['θaka pʼime-ni-ap', 'Я очень рада.'],
    ['nem-ni-ik eŋak-ŋa', 'Ты дома.'],
    ['nem-ni-ap kʷaŋe-ŋa', 'Я в городе.'], ['nem-ni-ik kʷaŋe-ŋa', 'Ты в городе.'],
    ['nem-ni-ap tʰimekam-ŋa', 'Я в магазине.'], ['nem-ni-ik tʰimekam-ŋa', 'Ты в магазине.'],
    ['nem-ni-ap kimpetkam-ŋa', 'Я в кафе.'], ['nem-ni-ik kimpetkam-ŋa', 'Ты в кафе.'],
    ['nem-ni-ap ŋi-kʼat', 'У меня есть кошка.'], ['nem-ni-ik ŋi-kʼat', 'У тебя есть кошка.'],
    ['nem-ni-ap neθa-kʼat', 'У меня есть сестра.'], ['nem-ni-ik neθa-kʼat', 'У тебя есть сестра.'],
    ['nem-ni-ik pʼa-kʼat', 'Ты со мной.'],
    ['nem-ni-ap ðika-kʼat', 'У меня есть чай.'], ['nem-ni-ap kʷetam-kʼat', 'У меня есть книга.'],
    ['nem-ni-ap ŋapʼi-kʼat', 'У меня есть деньги.'], ['ðepe-ni-ap', 'Я занята.'], ['ðepe-ni-ik', 'Ты занята.'],
    ['kʼine-ni-at', 'Она учится.'], ['ŋemi-ni-at', 'Она устала.'], ['pʼime-ni-at', 'Она рада.'], ['epiŋ-ni-im', 'Мы люди.'],
    ['ŋemi-ni-ap-kʷa', 'Я не устала.'], ['nem-ni-at eŋak-ŋa', 'Она дома.'], ['nem-ni-at kʷaŋe-ŋa', 'Она в городе.'],
    ['nem-ni-ap-kʷa eŋak-ŋa', 'Я не дома.'], ['nem-ni-ap-kʷa ŋapʼi-kʼat', 'У меня нет денег.'], ['nem-ni-ap-kʷa ŋi-kʼat', 'У меня нет кошки.'],
    ['ŋemi-ni-at neθa-pʼa', 'Моя сестра устала.'], ['ŋemi-ni-at neθa-kʼa', 'Твоя сестра устала.'],
    ['nem-ni-at pʼemi-pʼa eŋak-ŋa', 'Моя подруга дома.'], ['nem-ni-at neθa-pʼa eŋak-ŋa', 'Моя сестра дома.'],
    ['tʼemi-ni-at kʷetam-pʼa', 'Моя книга интересная.'], ['tʼemi-ni-at kʷetam-kʼa', 'Твоя книга интересная.'],
    ['tʼemi-ni-at', 'Интересно!'],
    ['nem-ni-ap eŋak-ŋa nakenna', 'Сегодня я дома.'],
  ],
  talk: [
    { who: 'friend', parts: 'βeβim mekʼi! kʼaðe nem-ni-ik?', ru: 'Добрый вечер! Как ты?' },
    { who: 'me', parts: 'θaka ŋemi-ni-ap. nem-ni-ap eŋak-ŋa. kap kʼa?', ru: 'Очень устала. Я дома. А ты?' },
    { who: 'friend', parts: 'nem-ni-ap kimpetkam-ŋa. tʼemi-ni-at kʷetam-pʼa!', ru: 'Я в кафе. Моя книга интересная!' },
    { who: 'me', parts: 'βaŋ! nem-ni-ap ŋi-kʼat kap ðeme-ni-ap.', ru: 'Ого! А я с кошкой и отдыхаю.' },
    { who: 'friend', parts: 'ðepe-ni-ap nana, θa pʼime-ni-ap.', ru: 'Сейчас я занята, но рада.' },
    { who: 'me', parts: 'nem-ni-ap kʼa-kʼat, pʼemi!', ru: 'Я с тобой, подруга!' },
  ],
}
