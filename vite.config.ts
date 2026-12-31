import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Дописывает в sw.js список файлов сборки: по нему телефон сохраняет приложение для работы без интернета. */
function offline(): Plugin {
  let dir = 'dist'
  return {
    name: 'offline', apply: 'build',
    configResolved(c) { dir = c.build.outDir },
    closeBundle() {
      // Старый формат шрифтов .woff нужен только очень старым браузерам, места он занимает много.
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(f => f.isFile() && f.name !== 'sw.js' && !f.name.endsWith('.woff'))
        .map(f => join(f.parentPath, f.name).slice(join(dir, '/').length).replaceAll('\\', '/')).sort()
      const hash = createHash('sha256')
      for (const f of files) hash.update(f).update(readFileSync(join(dir, f)))
      const sw = readFileSync('src/sw.js', 'utf8').replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12))).replace("['__FILES__']", JSON.stringify(files))
      writeFileSync(join(dir, 'sw.js'), sw)
    },
  }
}

// base: './' – чтобы приложение открывалось из любой папки сайта
export default defineConfig({ base: './', plugins: [react(), offline()], build: { chunkSizeWarningLimit: 1200 } })
