import { describe, it, expect } from 'vitest';
import { parsePastedText } from '../src/lib/parse/index.js';
import { extractFacts } from '../src/lib/extract/index.js';
import { termPairs, expandLatin } from '../src/lib/extract/latin.js';

const SRC = `# Мышцы головы
## Жевательные мышцы
Жевательная мышца, m. masseter, поднимает нижнюю челюсть.
| Мышца | Начало | Прикрепление | Функция |
| Височная мышца (m. temporalis) | височная ямка | венечный отросток | поднимает нижнюю челюсть |
| Жевательная мышца (m. masseter) | скуловая дуга | жевательная бугристость | То же |
Фасция — соединительнотканная оболочка мышцы.
Виды мышц головы:
- жевательные
- мимические
`;

describe('Разбор текста и извлечение фактов', () => {
  const doc = parsePastedText('test.txt', SRC);
  const facts = extractFacts(doc);
  const by = (k) => facts.filter((f) => f.kind === k).map((f) => ({ ...f.data, _f: f }));

  it('структура: заголовки, таблица, список', () => {
    const types = doc.blocks.map((b) => b.type);
    expect(types).toContain('h');
    expect(types).toContain('table');
    expect(types).toContain('list');
  });
  it('пары RU—LAT без искажений', () => {
    const terms = by('term');
    expect(terms.some((f) => f.ru.toLowerCase().includes('жевательная мышца') && f.la === 'm. masseter')).toBe(true);
  });
  it('атрибуты из таблицы, «То же» заменено значением выше', () => {
    const attrs = by('attr');
    const ins = attrs.find((f) => /temporalis/.test(f.entity) && /Прикрепление/i.test(f.attribute));
    expect(ins.value).toBe('венечный отросток');
    const func = attrs.find((f) => /masseter/.test(f.entity) && /Функция/i.test(f.attribute));
    expect(func.value).toBe('поднимает нижнюю челюсть');
  });
  it('определение и перечисление', () => {
    expect(by('def').some((f) => f.term === 'Фасция')).toBe(true);
    expect(by('list').some((f) => f.items.length === 2)).toBe(true);
  });
  it('у каждого факта есть ссылка на источник', () => {
    for (const f of facts) { expect(f.blockId).toBeTruthy(); expect(f.quote).toBeTruthy(); }
  });
});

describe('Латинские утилиты', () => {
  it('раскрытие сокращений', () => {
    expect(expandLatin('m. masseter')).toBe(expandLatin('musculus masseter'));
  });
  it('termPairs в скобках', () => {
    const p = termPairs('Височная мышца (m. temporalis) лежит в ямке');
    expect(p[0].la).toBe('m. temporalis');
  });
});
