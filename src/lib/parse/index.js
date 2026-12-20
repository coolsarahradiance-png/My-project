// Точка входа обработки файлов: определяет формат, извлекает блоки, нормализует документ.
import { finalizeDoc } from './model.js';
import { parseText, parseTxt } from './txt.js';
import { uid } from '../util.js';

export const ACCEPT = '.pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,.bmp';

export function detectType(name, mime = '') {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'pptx') return 'pptx';
  if (ext === 'txt' || ext === 'md' || mime.startsWith('text/')) return 'txt';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext) || mime.startsWith('image/')) return 'image';
  if (ext === 'doc' || ext === 'ppt') return 'legacy';
  return 'unknown';
}

export async function parseFile(file, { onProgress = () => {}, sample = null } = {}) {
  const type = detectType(file.name, file.type);
  const buf = await file.arrayBuffer();
  let raw;
  onProgress('Извлечение текста…', 0.05);
  switch (type) {
    case 'docx': {
      const { parseDocx } = await import('./docx.js');
      raw = await parseDocx(buf);
      break;
    }
    case 'pptx': {
      const { parsePptx } = await import('./pptx.js');
      raw = await parsePptx(buf);
      break;
    }
    case 'pdf': {
      const { parsePdf } = await import('./pdf.js');
      raw = await parsePdf(buf, onProgress);
      if (raw.needOcr?.length) {
        const { ocrImage, ocrToBlocks } = await import('./ocr.js');
        let k = 0;
        for (const { page, imageId } of raw.needOcr) {
          onProgress(`OCR страницы ${page}`, ++k / raw.needOcr.length);
          const res = await ocrImage(raw.images[imageId], { sample, onProgress });
          if (res.text.trim()) {
            const idx = raw.blocks.findIndex((b) => b.type === 'image' && b.imageId === imageId);
            raw.blocks.splice(idx + 1, 0, ...ocrToBlocks(res, page));
          }
        }
        raw.warnings.push(`Отсканированных страниц: ${raw.needOcr.length}. Текст распознан автоматически и помечен для проверки.`);
      }
      break;
    }
    case 'txt':
      raw = await parseTxt(buf);
      break;
    case 'image': {
      const { parseImage } = await import('./ocr.js');
      raw = await parseImage(buf, file.type || 'image/png', { sample, onProgress });
      break;
    }
    case 'legacy':
      throw new Error('Старые форматы .doc/.ppt не поддерживаются. Сохраните файл как .docx/.pptx или PDF.');
    default:
      throw new Error('Неизвестный формат файла: ' + file.name);
  }
  onProgress('Структурирование…', 0.9);
  const doc = finalizeDoc({
    id: uid('d'),
    name: file.name,
    type,
    size: file.size,
    addedAt: Date.now(),
    ...raw,
  });
  delete doc.needOcr;
  return doc;
}

export function parsePastedText(name, text) {
  return finalizeDoc({
    id: uid('d'),
    name,
    type: 'txt',
    size: text.length,
    addedAt: Date.now(),
    blocks: parseText(text),
    images: {},
    warnings: [],
    pageInfo: 'section',
  });
}
