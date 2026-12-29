// Персонаж — речевое облачко. Настроение показывает диакритический знак над головой.
const MARK = {
  hi: '<path d="M66 16h.1M96 16h.1" fill="none" stroke-width="18"/>',
  joy: '<path d="M60 8 81 25 102 8" fill="none" stroke-width="11"/>',
  sad: '<path d="M70 24 94 8" fill="none" stroke-width="11"/>',
  think: '<path d="M56 19q12-16 25-5t25-5" fill="none" stroke-width="10"/>',
};
const EYES = {
  hi: '<circle cx="62" cy="76" r="15" fill="#fff"/><circle cx="102" cy="76" r="15" fill="#fff"/><circle cx="66" cy="77" r="8"/><circle cx="106" cy="77" r="8"/>',
  joy: '<path d="M48 80q14-20 28 0M88 80q14-20 28 0" fill="none" stroke-width="7"/>',
  sad: '<circle cx="62" cy="80" r="13" fill="#fff"/><circle cx="102" cy="80" r="13" fill="#fff"/><circle cx="60" cy="85" r="7"/><circle cx="100" cy="85" r="7"/>',
  think: '<circle cx="62" cy="76" r="15" fill="#fff"/><circle cx="102" cy="76" r="15" fill="#fff"/><circle cx="67" cy="69" r="8"/><circle cx="107" cy="69" r="8"/>',
};
const MOUTH = {
  hi: '<path d="M72 100q10 9 20 0" fill="none" stroke-width="6"/>',
  joy: '<path d="M64 95h36q-3 24-18 24T64 95z"/><path d="M74 111q8-6 16 0-3 8-8 8t-8-8z" fill="#fff" stroke="none"/>',
  sad: '<path d="M71 109q11-11 22 0" fill="none" stroke-width="6"/>',
  think: '<path d="M76 103h15" fill="none" stroke-width="6"/>',
};
export const mascot = (mood = 'hi') => `<svg class="m" viewBox="0 0 164 178" aria-hidden="true"><g fill="#2b1230" stroke="#2b1230" stroke-linecap="round" stroke-linejoin="round">
<path class="limb" d="M66 144v20h-12M102 144v20h12" fill="none" stroke-width="8"/>
<path d="M46 34h72a36 36 0 0 1 36 36v40a36 36 0 0 1-36 36H56L24 164l6-24A36 36 0 0 1 10 108V70a36 36 0 0 1 36-36z" fill="#ff6b8b" stroke="none"/>
<path d="M118 34a36 36 0 0 1 36 36v40a36 36 0 0 1-36 36H56l-12 7q60-2 76-20t12-58-14-41z" fill="#d63d62" opacity=".35" stroke="none"/>
<g stroke-width="0">${EYES[mood]}</g>${MOUTH[mood]}<g class="limb">${MARK[mood]}</g></g></svg>`;

const I = (d, fill) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
export const icon = {
  path: I('<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.500 19H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.500"/>'),
  words: I('<path d="M5 4h11a3 3 0 0 1 3 3v13H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8.500h6"/>'),
  review: I('<path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5"/>'),
  me: I('<circle cx="12" cy="8" r="4"/><path d="M4 21q1-7 8-7t8 7"/>'),
  star: I('<path d="m12 2 3 6.600 7 .8-5.200 4.900 1.400 7.200L12 17.900 5.800 21.500l1.400-7.200L2 9.400l7-.8z"/>', 1),
  check: I('<path d="m4 13 5 5L20 6" stroke-width="3.600"/>'),
  lock: I('<path d="M6 10V8a6 6 0 0 1 12 0v2h1v11H5V10zm3 0h6V8a3 3 0 0 0-6 0z"/>', 1),
  cup: I('<path d="M6 3h12v2h4v3a5 5 0 0 1-5 5 6 6 0 0 1-3.500 2.700V18H17v3H7v-3h3.500v-2.300A6 6 0 0 1 7 13a5 5 0 0 1-5-5V5h4zm0 4H4v1a3 3 0 0 0 2 2.800zm12 0v3.800A3 3 0 0 0 20 8V7z"/>', 1),
  bulb: I('<path d="M9 18h6M10 21.500h4M8.500 15a6.500 6.500 0 1 1 7 0v0h-7z"/>'),
  erase: I('<path d="M9 5h12v14H9l-6-7zM12.500 9.500l5 5M17.500 9.500l-5 5"/>'),
  close: I('<path d="M5 5l14 14M19 5 5 19"/>'),
  sound: I('<path d="M4 9v6h4l5 4V5L8 9zM16.500 9q2 3 0 6M19 6q4 6 0 12"/>'),
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="#e63e66"><path d="M12 21C5 16 2 12.500 2 8.500A5.300 5.300 0 0 1 12 6a5.300 5.300 0 0 1 10 2.500c0 4-3 7.500-10 12.500z"/></svg>',
  fire: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500q1.500 4 5 7T20.500 15a8.500 8 0 0 1-17 0q0-4 3-7 1 2 2.500 2.500Q9 5 12 1.500z" fill="#ff8a1f"/><path d="M12 12q4 3 4 6a4 4 0 0 1-8 0q0-3 4-6z" fill="#ffd84d"/></svg>',
  xp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.500 1 4 14h6.500L9 23l11-14h-7z" fill="#e8a900"/></svg>',
};
