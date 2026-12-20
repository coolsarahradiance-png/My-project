// Распознавание текста на изображениях страниц/конспектов.
// Порядок: Claude (если страница открыта как артефакт и пользователь разрешил) → Tesseract.js → без текста.
import { parseText } from './txt.js';

function dataUrlToBlob(url) {
  const [head, b64] = url.split(',');
  const mime = head.match(/data:([^;]+)/)?.[1] || 'image/png';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

const CLAUDE_PROMPT = `Перепиши ДОСЛОВНО весь текст с изображения страницы учебного материала по анатомии.
Правила:
- ничего не добавляй, не сокращай, не исправляй и не поясняй;
- сохраняй латинские термины в точности как на изображении;
- заголовки помечай "# ", пункты списков — "- ", таблицы — строками с разделителем " | ";
- нечитаемое слово замени на [?].
Выведи только текст.`;

export async function ocrImage(dataUrl, { sample, onProgress = () => {} } = {}) {
  // 1. Claude (vision), если доступен.
  if (sample) {
    try {
      const limits = await sample.limits?.();
      if (!limits || limits.images) {
        onProgress('Распознавание текста (Claude)…', 0.3);
        const r = await sample(CLAUDE_PROMPT, { images: [dataUrlToBlob(dataUrl)], modelTier: 'default' });
        const text = (r?.text || '').trim();
        if (text) return { text, engine: 'claude', confidence: null };
      }
    } catch (e) {
      console.warn('Claude OCR недоступен', e);
    }
  }
  // 2. Tesseract.js (работает при обычном запуске приложения, загружает языковые модели из сети).
  try {
    onProgress('Загрузка модуля OCR…', 0.1);
    const T = await import('tesseract.js');
    const worker = await T.createWorker(['rus', 'lat', 'eng'], 1, {
      logger: (m) => m.status === 'recognizing text' && onProgress('Распознавание текста…', m.progress),
    });
    const { data } = await worker.recognize(dataUrl);
    await worker.terminate();
    return { text: data.text || '', engine: 'tesseract', confidence: data.confidence };
  } catch (e) {
    console.warn('Tesseract недоступен', e);
    return { text: '', engine: 'none', confidence: 0, error: e.message };
  }
}

export function ocrToBlocks(res, page = 1) {
  const flags = ['ocr'];
  if (res.engine === 'claude') flags.push('ocr-ai');
  if (res.confidence != null && res.confidence < 80) flags.push('ocr-low');
  const blocks = parseText(res.text, { page, flags });
  for (const b of blocks) if (b.text && b.text.includes('[?]')) b.flags = [...flags, 'unreadable'];
  return blocks;
}

export async function parseImage(buf, mime, opts = {}) {
  const b64 = btoa(new Uint8Array(buf).reduce((s, c) => s + String.fromCharCode(c), ''));
  const url = `data:${mime};base64,${b64}`;
  const images = { img0: url };
  const blocks = [{ type: 'image', imageId: 'img0', caption: 'Исходное изображение', page: 1 }];
  const warnings = [];
  const res = await ocrImage(url, opts);
  if (res.text.trim()) {
    blocks.push(...ocrToBlocks(res, 1));
    warnings.push(
      res.engine === 'claude'
        ? 'Текст распознан Claude по изображению. Все факты помечены для сверки с оригиналом.'
        : `Текст распознан OCR (уверенность ${Math.round(res.confidence)}%). Проверьте факты, помеченные как требующие проверки.`
    );
  } else {
    warnings.push('Текст на изображении распознать не удалось. Изображение можно использовать для заданий на идентификацию (разметьте структуры вручную) или вставить текст вручную.');
  }
  return { blocks, images, warnings, pageInfo: 'page' };
}
