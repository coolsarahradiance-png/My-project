
/**
 * Русская сторона сообщений: как читается перевод. Здесь нет ни одной формы языка,
 * только русские слова для частей из ngimannit.json. Проверяется тестом.
 */
export interface Who { id: string; label: string; suffix: string; parts?: string; nom: string; dat: string; gen: string; person: 0 | 1 | 2 | 3 | 4 | 5; sex: 'f' | 'm' | 'p' }
const who = (id: string, suffix: string, person: Who['person'], sex: Who['sex'], nom: string, dat: string, gen: string, parts?: string): Who =>
  ({ id, label: nom, suffix, person, sex, nom, dat, gen, ...(parts ? { parts } : {}) })
export const WHO: Who[] = [
  who('i', 'ap', 0, 'f', 'я', 'мне', 'меня'), who('you', 'ik', 1, 'f', 'ты', 'тебе', 'тебя'),
  who('she', 'at', 2, 'f', 'она', 'ей', 'неё'), who('he', 'at', 2, 'm', 'он', 'ему', 'него'),
  who('we', 'im', 3, 'p', 'мы', 'нам', 'нас'), who('youall', 'ikak', 4, 'p', 'вы', 'вам', 'вас'), who('they', 'atak', 5, 'p', 'они', 'им', 'них'),
  who('friend', 'at', 2, 'f', 'моя подруга', 'моей подруге', 'моей подруги', 'pʼemi-pʼa'),
  who('sister', 'at', 2, 'f', 'моя сестра', 'моей сестре', 'моей сестры', 'neθa-pʼa'),
  who('brother', 'at', 2, 'm', 'мой брат', 'моему брату', 'моего брата', 'tʼami-pʼa'),
  who('mother', 'at', 2, 'f', 'моя мама', 'моей маме', 'моей мамы', 'θana-pʼa'),
  who('father', 'at', 2, 'm', 'мой папа', 'моему папе', 'моего папы', 'tʰapi-pʼa'),
]

/** о – прямой предмет, д – кому, к – движение (куда), п – «о чём». */
export interface Verb { w: string; inf: string; forms: string[]; past: string; flags: string }
const VERBS_RAW = `
kʼine учиться учусь учишься учатся
meθa работать работаю работаешь работают
ðeme отдыхать отдыхаю отдыхаешь отдыхают
βina гулять гуляю гуляешь гуляют
anam спать сплю спишь спят
kimpet есть ем ешь едят о ела
takʰem пить пью пьёшь пьют о
θapa готовить готовлю готовишь готовят о
teβi читать читаю читаешь читают о
kʷeta писать пишу пишешь пишут о
kʷime играть играю играешь играют
pʰimi петь пою поёшь поют о
itʰe танцевать танцую танцуешь танцуют
nakʰa рисовать рисую рисуешь рисуют о
θimi смеяться смеюсь смеёшься смеются
ðimpe плакать плачу плачешь плачут
nimpa думать думаю думаешь думают п
kita мечтать мечтаю мечтаешь мечтают п
ŋipʰaŋ говорить говорю говоришь говорят п
tʼika понимать понимаю понимаешь понимают о
pʼaβi любить люблю любишь любят о
mapi видеть вижу видишь видят о
niŋat слышать слышу слышишь слышат о
nina знать знаю знаешь знают о
ŋine помнить помню помнишь помнят о
takʼi забывать забываю забываешь забывают о
tʰaβe ждать жду ждёшь ждут о
tʰeka встречать встречаю встречаешь встречают о
ŋika искать ищу ищешь ищут о
nape находить нахожу находишь находят о
tʰime покупать покупаю покупаешь покупают о
teme делать делаю делаешь делают о
βipʼa идти иду идёшь идут к шла
nikʰe ехать еду едешь едут к
ketʼema возвращаться возвращаюсь возвращаешься возвращаются к
keki уходить ухожу уходишь уходят к
apni приходить прихожу приходишь приходят к
neβa жить живу живёшь живут
tiβi вставать встаю встаёшь встают
makʼam просыпаться просыпаюсь просыпаешься просыпаются
tʰepe спешить спешу спешишь спешат к
teta опаздывать опаздываю опаздываешь опаздывают
kiŋe спорить спорю споришь спорят п
kaðe спрашивать спрашиваю спрашиваешь спрашивают о
iki обнимать обнимаю обнимаешь обнимают о
tʰake приглашать приглашаю приглашаешь приглашают о
tʼiðe благодарить благодарю благодаришь благодарят о
patʼe помогать помогаю помогаешь помогают д
kʼakʰina верить верю веришь верят д
kʰimin молчать молчу молчишь молчат
ŋameŋ надеяться надеюсь надеешься надеются
ŋetʰepe волноваться волнуюсь волнуешься волнуются
mipipa удивляться удивляюсь удивляешься удивляются
ðekʼi соглашаться соглашаюсь соглашаешься соглашаются
kampe убирать убираю убираешь убирают о
natʼin мыть мою моешь моют о
niθi отправлять отправляю отправляешь отправляют о
kʷatʼan путешествовать путешествую путешествуешь путешествуют
ipa бегать бегаю бегаешь бегают
tikʼi плавать плаваю плаваешь плавают
ðaki звонить звоню звонишь звонят`
const swap = (you: string, end: string, endS: string) => you.endsWith('ся') ? you.slice(0, -4) + endS : you.slice(0, -2) + end
export const VERBS: Verb[] = VERBS_RAW.trim().split('\n').map(line => {
  const [w, inf, i, you, they, ...rest] = line.split(' ') as [string, string, string, string, string, ...string[]]
  const flags = rest.find(x => x.length === 1) ?? ''
  const past = rest.find(x => x.length > 1) ?? (inf.endsWith('ся') ? `${inf.slice(0, -4)}лась` : `${inf.slice(0, -2)}ла`)
  const forms = w === 'kimpet' ? [i, you, 'ест', 'едим', 'едите', they]
    : [i, you, swap(you, 'т', 'тся'), swap(you, 'м', 'мся'), swap(you, 'те', 'тесь'), they]
  return { w, inf, forms, past, flags }
})
/** «училась» → «учился», «учились»; «шла» → «шёл», «шли». */
export function pastOf(f: string, sex: Who['sex']): string {
  if (sex === 'f') return f
  if (f === 'шла') return sex === 'm' ? 'шёл' : 'шли'
  if (f.endsWith('лась')) return f.slice(0, -4) + (sex === 'm' ? 'лся' : 'лись')
  return f.slice(0, -2) + (sex === 'm' ? 'л' : 'ли')
}

export interface Opt { id: string; ru: string }
export interface ObjPron extends Opt { suffix: string; dat: string; not: string[] }
/** Кого: одна часть на глаголе. `not` – кто так сказать о себе не может. */
export const PRON: ObjPron[] = [
  { id: 'me', suffix: 'pʼa', ru: 'меня', dat: 'мне', not: ['i', 'we'] }, { id: 'thee', suffix: 'kʼa', ru: 'тебя', dat: 'тебе', not: ['you', 'youall'] },
  { id: 'her', suffix: 'βe', ru: 'её', dat: 'ей', not: [] }, { id: 'us', suffix: 'nit', ru: 'нас', dat: 'нам', not: ['i', 'we'] },
  { id: 'youall', suffix: 'kʰe', ru: 'вас', dat: 'вам', not: ['you', 'youall'] }, { id: 'them', suffix: 'pʰe', ru: 'их', dat: 'им', not: [] },
]

/** Имя: части, именительный, винительный (кого, что), родительный (нет чего). */
export interface Thing extends Opt { parts: string; acc: string; gen: string; use: string }
const things = `
ðika чай чай чая
kape кофе кофе кофе
pate вода воду воды
tʰepa хлеб хлеб хлеба
kʼemi яблоко яблоко яблока
pʰami суп суп супа
kʰime шоколад шоколад шоколада
ŋite молоко молоко молока
kʷine сыр сыр сыра
kʼatini торт торт торта
kimpetem еда еду еды
kʷetam книга книгу книги
mapim фильм фильм фильма
niŋatem музыка музыку музыки о
pʰimim песня песню песни
ŋiman слово слово слова
kaðem вопрос вопрос вопроса
tʰatʰamem сообщение сообщение сообщения
θiðipem фотография фотографию фотографии
ketʼam новость новость новости
ðakim телефон телефон телефона
ipap ключ ключ ключа
tʼapan сумка сумку сумки
mimam подарок подарок подарка
temi цветок цветок цветка
kapʼam билет билет билета
βekʰim машина машину машины
nikiŋ время время времени е
ŋapʼi деньги деньги денег е
akʼi план план плана
kitam мечта мечту мечты
ŋi кошка кошку кошки
kʰa собака собаку собаки
pʼemi подруга подругу подруги е
neθa сестра сестру сестры е
tʼami брат брата брата е
mikʼe ребёнок ребёнка ребёнка
θenip гость гостя гостя
ŋaβe море море моря о
kʷaŋe город город города о
ðaŋi зима зиму зимы о
kʼimkʼi дождь дождь дождя о`
export const THINGS: Thing[] = [
  ...things.trim().split('\n').map((l): Thing => { const [w, ru, acc, gen, use] = l.split(' ') as [string, string, string, string, string?]; return { id: w, parts: w, ru, acc, gen, use: use ?? 'ое' } }),
  ...([['friend', 'pʼemi-pʼa', 'мою подругу'], ['sister', 'neθa-pʼa', 'мою сестру'], ['brother', 'tʼami-pʼa', 'моего брата'], ['mother', 'θana-pʼa', 'мою маму'], ['father', 'tʰapi-pʼa', 'моего папу']] as const)
    .map(([id, parts, acc]): Thing => ({ id, parts, ru: acc, acc, gen: '', use: 'о' })),
]

export interface Place extends Opt { parts: string }
const places: [id: string, at: string, atParts: string, to: string][] = [
  ['eŋak', 'дома', 'eŋak-ŋa', 'домой'], ['kʼeθen', 'в парке', 'kʼeθen-ŋa', 'в парк'], ['kimpetkam', 'в кафе', 'kimpetkam-ŋa', 'в кафе'],
  ['tʰimekam', 'в магазине', 'tʰimekam-ŋa', 'в магазин'], ['kʷaŋe', 'в городе', 'kʷaŋe-ŋa', 'в город'], ['meθakam', 'на работе', 'meθakam-ŋa', 'на работу'],
  ['kʼinekam', 'на учёбе', 'kʼinekam-ŋa', 'на учёбу'], ['kʷetaŋkam', 'в библиотеке', 'kʷetaŋkam-ŋa', 'в библиотеку'], ['ŋaβe', 'у моря', 'ŋaβe-pim', 'на море'],
  ['mikʷe', 'на улице', 'mikʷe-ŋa', 'на улицу'], ['kʼiθeta', 'в деревне', 'kʼiθeta-ŋa', 'в деревню'], ['pitit', 'на вокзале', 'pitit-ŋa', 'на вокзал'],
  ['mapiŋkam', 'в кинотеатре', 'mapiŋkam-ŋa', 'в кинотеатр'], ['tipekʰi', 'в лесу', 'tipekʰi-ŋa', 'в лес'],
]
export const AT: Place[] = places.map(([id, ru, parts]) => ({ id, ru, parts }))
export const TO: Place[] = places.map(([id, , , ru]) => ({ id, ru, parts: `${id}-mi` }))
export const WITH: Place[] = ([
  ['me', 'со мной', 'pʼa-kʼat'], ['thee', 'с тобой', 'kʼa-kʼat'], ['us', 'с нами', 'nit-kʼat'], ['together', 'вместе', 'ena'],
  ['friend', 'с моей подругой', 'pʼemi-pʼa-kʼat'], ['sister', 'с моей сестрой', 'neθa-pʼa-kʼat'], ['brother', 'с моим братом', 'tʼami-pʼa-kʼat'],
  ['mother', 'с моей мамой', 'θana-pʼa-kʼat'], ['father', 'с моим папой', 'tʰapi-pʼa-kʼat'], ['cat', 'с кошкой', 'ŋi-kʼat'], ['dog', 'с собакой', 'kʰa-kʼat'],
] as const).map(([id, ru, parts]) => ({ id, ru, parts }))
export const ABOUT: Place[] = ([
  ['me', 'обо мне', 'pʼa-θip'], ['thee', 'о тебе', 'kʼa-θip'], ['ŋaβe', 'о море', 'ŋaβe-θip'], ['mapim', 'о фильме', 'mapim-θip'], ['kʷetam', 'о книге', 'kʷetam-θip'],
  ['meθam', 'о работе', 'meθam-θip'], ['mepʰik', 'о счастье', 'mepʰik-θip'], ['eŋak', 'о доме', 'eŋak-θip'], ['tʼikim', 'о лете', 'tʼikim-θip'],
  ['θeteθa', 'о погоде', 'θeteθa-θip'],
  ['friend', 'о моей подруге', 'pʼemi-pʼa-θip'],
] as const).map(([id, ru, parts]) => ({ id, ru, parts }))
/** `tense` – с каким временем слово не спорит. */
export const WHEN: (Place & { tense: string })[] = ([
  ['now', 'сейчас', 'nana', 'now'], ['today', 'сегодня', 'nakenna', 'now past will'], ['tomorrow', 'завтра', 'kaðat', 'now will'], ['yesterday', 'вчера', 'pʼeðe', 'past'],
  ['morning', 'утром', 'θaki-ŋa', 'now past will'], ['evening', 'вечером', 'mekʼi-ŋa', 'now past will'], ['summer', 'летом', 'tʼikim-ŋa', 'now past will'], ['winter', 'зимой', 'ðaŋi-ŋa', 'now past will'],
  ['later', 'потом', 'tʼine', 'now past will'], ['soon', 'скоро', 'neti', 'now will'], ['often', 'часто', 'tiŋi', 'now past will'], ['sometimes', 'иногда', 'βitʰi', 'now past will'],
  ['always', 'всегда', 'ike', 'now past will'],
] as const).map(([id, ru, parts, tense]) => ({ id, ru, parts, tense }))

export interface State3 { w: string; f: string; m: string; p: string }
/** Какая я сейчас. */
export const FEEL: State3[] = `
ŋemi устала устал устали
pʼime рада рад рады
ŋaða свободна свободен свободны
ðepe занята занят заняты
pʰina больна болен больны
βaki здорова здоров здоровы
pʼene права прав правы
θatʼe готова готов готовы
etep уверена уверен уверены
pipʰeŋ спокойна спокоен спокойны
ŋekʰin одинока одинок одиноки
θaŋe грустная грустный грустные
kʷaβi красивая красивый красивые
ðeβa умная умный умные
θiki смешная смешной смешные`.trim().split('\n').map(l => { const [w, f, m, p] = l.split(' ') as [string, string, string, string]; return { w, f, m, p } })
/** О чём-то вокруг: «вкусно», «холодно». `neg` – как сказать «не». */
export const THIS: { w: string; ru: string; neg: string }[] = ([
  ['kʰimi', 'вкусно'], ['tʼemi', 'интересно'], ['ŋipe', 'скучно'], ['θiki', 'смешно'], ['kʷaβi', 'красиво'], ['tʼaka', 'трудно'], ['mepʼi', 'легко'],
  ['ðiβa', 'тепло'], ['ketʼip', 'холодно'], ['kʼimkʼi', 'идёт дождь', 'дождь не идёт'], ['pʰine', 'идёт снег', 'снег не идёт'],
  ['pʼene', 'это правда', 'это неправда'], ['ðeŋa', 'далеко'], ['ami', 'близко'], ['kʷiteti', 'это важно', 'это не важно'],
] as [string, string, string?][]).map(([w, ru, neg]) => ({ w, ru, neg: neg ?? `не ${ru}` }))

