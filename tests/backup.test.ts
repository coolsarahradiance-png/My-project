import { expect, it } from 'vitest'
import { pack, unpack } from '../src/backup'
import { answer, finish, newState, start, type State } from '../src/engine/lesson'
import { live, seeded } from './helpers'

const { s: done } = live(3, 0, 15)
const back = (s: unknown) => unpack(JSON.stringify({ app: 'ngimannit', saved: '', state: s }))

it('прогресс всего курса возвращается из файла без потерь', () => {
  expect(unpack(pack(done))!.state).toEqual(done)
  expect(unpack(`\n${pack(done)}  `)!.state).toEqual(done)
})
it('начатое занятие закрывается, ответы из него остаются, и заниматься можно дальше', () => {
  const rng = seeded(4)
  let s: State = start(newState(), 100, rng)
  for (let i = 0; i < 5; i++) s = answer(s, true, 9000, 100, rng)
  const b = unpack(pack(s))!
  expect(b.state).toEqual(finish(s))
  expect(start(b.state, 101, rng).session!.current).toBeTruthy()
})
it('старый прогресс без новых полей тоже читается', () => {
  const { own: _, view: _v, letters: _l, ...old } = finish(done)
  expect(back(old)!.state.own).toEqual([])
})
it('чужой или повреждённый файл не принимается', () => {
  for (const t of ['', 'привет', '{}', '[]', 'null', '{"app":"ngimannit"}', pack(done).slice(0, 5000), JSON.stringify({ app: 'другое', state: done })]) expect(unpack(t)).toBeNull()
  expect(back({ ...done, items: { 'w:kʼine': { rung: 9 } } })).toBeNull()
  expect(back({ ...done, minutes: 'много' })).toBeNull()
  expect(back({ ...done, items: null })).toBeNull()
})
it('незнакомые слова пропускаются, записи голоса – только звук', () => {
  const first = Object.values(done.items)[0]
  expect(Object.keys(back({ ...done, items: { ...done.items, 'w:нетакого': first } })!.state.items)).toEqual(Object.keys(done.items))
  const v = unpack(pack(done, { a: 'data:audio/webm;codecs=opus;base64,AAAA', b: 'data:text/html;base64,AAAA' }))!.voice
  expect(Object.keys(v!)).toEqual(['a'])
})
