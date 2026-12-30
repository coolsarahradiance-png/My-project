// Загружает файлы сайта подряд, как это делает страница: env(['tones', 'phono']) -> общая область видимости
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = files => {
  const read = f => fs.readFileSync(path.join(__dirname, '../site', f + '.js'), 'utf8'), out = [];
  const code = ['data/features', 'data/languages', 'data/phonemes', 'sounds', 'tones', 'data/scripts', 'data/signs', 'writing', ...files].map(read).join('\n;\n');
  for (const m of code.matchAll(/^(?:const|function|let) (\w+)/gm)) out.push(m[1]);
  for (const m of code.matchAll(/^const [^\n]*?\], (\w+) = |^const \w+ = [^\n]*?, ([A-Z_]+) = /gm)) out.push(m[1] || m[2]);
  return vm.runInNewContext(`var window = globalThis;${code};({${[...new Set(out)].join(',')}})`, { console, Intl });
};
