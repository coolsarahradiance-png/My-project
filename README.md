# Нгиманнит

Приложение для изучения вымышленного языка ŋimannit. Полное задание – в `docs/zadanie.md`, принятые решения – в `docs/resheniya.md`.

- `data/ngimannit.json`, `src/core/core.js` – источник правды о языке, их не меняем.
- `src/core/lang.ts` – удобная обёртка над ядром.
- `src/course/` – темы, составленные фразы, разговоры, поправки к готовым фразам.
- `src/engine/` – подбор: что показать дальше, чтобы ново было только одно.
- `src/engine/lesson.ts` – занятие: какое задание следующее и что делать с ответом; `check.ts` – проверка ответа и подсказки, `memory.ts` – повторение по ts-fsrs, `extra.ts` – пропуски, догадки и похожие пары.
- `src/message/` – «Написать подруге» (`compose.ts`, `tables.ts`) и «Понять сообщение» (`read.ts`); `src/engine/dictionary.ts` – поиск и семья слова, `src/engine/own.ts` – слова, добавленные вручную.
- `src/core/added.ts` – слова о погоде, добавленные по просьбе автора.
- `src/engine/script.ts` – дорожка монгольского письма.
- `src/ui/` – экраны, `src/storage.ts` – прогресс в IndexedDB, `src/voice.ts` – записи голоса, тоже только на телефоне.
- `keyboard/` – отдельная клавиатура для Android с автоисправлением; собирается через `keyboard/build.sh`.

Команды: `npm install`, `npm run dev` (запуск), `npm test` (проверки), `npm run build` (сборка), `npm run site` (сборка и готовый сайт в `docs/` для GitHub Pages).
