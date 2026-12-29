// Только для приложения Android: шрифты берутся из папки fonts, а не из сети
window.OFFLINE = true;
// Цвета страницы требуют WebView 123 или новее
if (!CSS.supports('color', 'light-dark(red, red)')) addEventListener('DOMContentLoaded', () => {
  const p = document.createElement('p');
  p.style.cssText = 'margin:0;padding:14px;background:#c81e3a;color:#fff';
  p.textContent = 'На телефоне старый Android System WebView, поэтому приложение выглядит неправильно. Обновите его в Google Play.';
  document.body.prepend(p);
});
