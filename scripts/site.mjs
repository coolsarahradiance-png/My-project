// Кладёт готовую сборку в docs/: оттуда её раздаёт GitHub Pages. Файлы .md не трогает.
import { cpSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
for (const f of readdirSync('docs')) if (!f.endsWith('.md')) rmSync(`docs/${f}`, { recursive: true })
cpSync('dist', 'docs', { recursive: true })
writeFileSync('docs/.nojekyll', '')
