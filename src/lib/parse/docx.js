import { htmlToBlocks } from './html.js';

export async function parseDocx(buf) {
  const mammoth = (await import('mammoth')).default || (await import('mammoth'));
  const res = await mammoth.convertToHtml(
    { arrayBuffer: buf, ...(typeof Buffer !== 'undefined' ? { buffer: Buffer.from(buf) } : {}) },
    {
      styleMap: [
        "p[style-name='Title'] => h1:fresh",
        "p[style-name='Subtitle'] => h2:fresh",
        "p[style-name='Quote'] => blockquote:fresh",
        "p[style-name='Заголовок'] => h1:fresh",
        "r[style-name='Table Head'] => strong",
      ],
    }
  );
  const ctx = { images: {} };
  const blocks = htmlToBlocks(res.value, ctx);
  const warnings = res.messages
    .filter((m) => m.type === 'error')
    .map((m) => m.message);
  return { blocks, images: ctx.images, warnings, pageInfo: 'section' };
}
