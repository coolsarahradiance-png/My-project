// Готовит данные клавиатуры из словаря и курса: keyboard/assets/lang.tsv. С ключом --fixtures – ещё и образцы для проверки.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const v = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { core, meta, wordsOf } = await v.ssrLoadModule('/src/core/lang.ts')
const { glossOf } = await v.ssrLoadModule('/src/core/gloss.ts')
const { allPhrases } = await v.ssrLoadModule('/src/course/course.ts')

const count = {}, forms = {}, all = new Set()
const inc = (o, k) => { o[k] = (o[k] ?? 0) + 1 }
for (const p of allPhrases) for (const w of wordsOf(p.parts)) {
  all.add(w); inc(forms, core.join(w).join(''))
  const [root, ...tail] = w.split('-')
  const verb = tail.some(t => t in core.verbSlots[3])
  inc(count, 'w' + root.replace('~', ''))
  for (const t of tail) inc(count, (verb ? 'v' : 'n') + t)
}
const short = s => s.replace(/\([^)]*\)/g, '').split(/[,;]/)[0].trim()
const out = [['T', Object.values(forms).reduce((a, b) => a + b, 0)]]
for (const w in core.D) if (!w.includes(' ')) out.push(['W', w, core.D[w][1], meta[w].level, count['w' + w] ?? 0, short(glossOf('w:' + w))])
core.verbSlots.forEach((s, i) => { for (const m in s) out.push(['V', i, m, count['v' + m] ?? 0, short(s[m])]) })
core.nounSlots.forEach((s, i) => { for (const m in s) out.push(['N', i, m, count['n' + m] ?? 0, short(s[m])]) })
for (const m in core.derivation) out.push(['D', m, short(core.derivation[m])])
for (const f in forms) out.push(['F', f, forms[f]])
mkdirSync('keyboard/assets', { recursive: true })
writeFileSync('keyboard/assets/lang.tsv', out.map(r => r.join('\t')).join('\n') + '\n')

if (process.argv.includes('--fixtures')) {
  let n = 7
  const rnd = k => { n = (n * 1664525 + 1013904223) >>> 0; return Math.floor(n / 2 ** 32 * k) }
  const pick = a => a[rnd(a.length)]
  const words = Object.keys(core.D).filter(w => !w.includes(' '))
  const rows = []
  const add = (kind, parts) => { const s = core.join(parts); rows.push([kind, parts, s.join(''), core.cy(parts), core.mongolian(parts)]) }
  for (const w of all) add('course', w)
  for (let i = 0; i < 3000; i++) {
    const root = i % 6 === 0 ? pick(['nem', 'βipʼa', 'mima']) : pick(words)
    const parts = [(i % 11 === 1 ? '~' : '') + root]
    if (i % 3) { // глагол
      const S = core.verbSlots, some = (k, p) => { if (rnd(100) < p) parts.push(pick(Object.keys(S[k]))) }
      some(0, 20); some(1, 20); some(2, 20)
      const t = pick(Object.keys(S[3])); parts.push(t)
      if (t === 'ða') { if (rnd(3) === 0) parts.push('ak') } else parts.push(pick(Object.keys(S[4]).filter(x => x !== 'ak')))
      some(5, 30); some(6, 20); some(7, 10); some(8, 15); some(9, 15)
    } else { if (parts[0][0] === '~') parts[0] = root; for (const s of core.nounSlots) if (rnd(4) === 0) parts.push(pick(Object.keys(s))) }
    add('random', parts.join('-'))
  }
  // Сырые последовательности звуков: есть ли у них разбор, решает ядро языка.
  const ph = Object.keys(core.derivation).length && ['p','t','k','m','n','ŋ','β','θ','ð','i','e','a','kʼ','tʼ','pʼ','tʰ','kʰ','pʰ','kʷ']
  for (let i = 0; i < 1200; i++) {
    const s = core.seg(pick(rows.slice(0, 2500))[2])
    const at = rnd(s.length), how = rnd(3)
    if (how === 0) s[at] = pick(ph); else if (how === 1) s.splice(at, 1); else s.splice(at, 0, pick(ph))
    // Ядро при разборе пропускает правильную склейку у неправильных глаголов, поэтому собираем слово обратно.
    const real = core.parse(s).some(q => core.join((q[0][1].startsWith('часто: ') ? '~' : '') + q.map(x => x[0]).join('-')).join('') === s.join(''))
    if (s.length) rows.push(['raw', real ? 1 : 0, s.join(''), '', ''])
  }
  mkdirSync('keyboard/build', { recursive: true })
  writeFileSync('keyboard/build/fixtures.tsv', rows.map(r => r.join('\t')).join('\n') + '\n')
  console.log('образцов', rows.length)
}
await v.close()
