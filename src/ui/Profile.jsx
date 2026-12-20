// Профиль: уровень, достижения, настройки, резервная копия.
import { useState, useRef } from 'preact/hooks';
import { Icon } from './icons.jsx';
import { useStore, Modal, Bar } from './common.jsx';
import { levelFromXp, ACHIEVEMENTS, currentStreak } from '../lib/game.js';
import { updateSettings, exportBackup, importBackup, resetProgress, toast } from '../lib/store.js';
import { MAX_INTERVAL_DAYS, MASTERED_S, TARGET_RETENTION } from '../lib/srs.js';

export function ProfileView() {
  const s = useStore();
  const p = s.profile;
  const lvl = levelFromXp(p.xp);
  const S = p.settings;
  const [backup, setBackup] = useState(null);
  const [reset, setReset] = useState(false);
  const fileRef = useRef();
  const got = Object.keys(p.achievements).length;

  const doExport = () => {
    const json = exportBackup();
    const name = `anatomy-quest-${new Date().toISOString().slice(0, 10)}.json`;
    // В Android-приложении сохраняем через системный диалог (WebView не скачивает blob-ссылки).
    if (window.AndroidBridge && window.AndroidBridge.saveFile) {
      try { window.AndroidBridge.saveFile(name, json); } catch { /* покажем текст ниже */ }
      setBackup(json);
      return;
    }
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch { /* загрузка может быть запрещена в песочнице */ }
    setBackup(json);
  };

  return (
    <div>
      <div class="page-head"><h1>Профиль</h1></div>
      <div class="card" style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
        <div class="mode-ic" style={{ '--c': 'var(--xp)', width: 72, height: 72, borderRadius: 20 }}><Icon name="crown" /></div>
        <div class="grow">
          <div class="tiny muted" style={{ fontWeight: 900, textTransform: 'uppercase' }}>Уровень {lvl.level}</div>
          <h2 style={{ fontSize: 26 }}>{lvl.title}</h2>
          <Bar value={lvl.progress} cls="xp" />
          <div class="small muted" style={{ marginTop: 4 }}>{p.xp} XP · до следующего уровня {lvl.next - p.xp} XP</div>
        </div>
      </div>
      <div class="grid3" style={{ marginBottom: 20 }}>
        <div class="kpi"><b style={{ color: 'var(--flame)' }}>{currentStreak(p)}</b><span>дней подряд (рекорд {p.streak.best})</span></div>
        <div class="kpi"><b>{p.counters.free}</b><span>верных свободных ответов</span></div>
        <div class="kpi"><b>{p.counters.latin}</b><span>латинских терминов без ошибок</span></div>
        <div class="kpi"><b>{p.counters.longReviews}</b><span>вспомнено после перерыва ≥ 7 дней</span></div>
      </div>

      <h2 class="section-title">Достижения · {got}/{ACHIEVEMENTS.length}</h2>
      <div class="grid2" style={{ marginBottom: 26 }}>
        {ACHIEVEMENTS.map((a) => (
          <div class={'ach' + (p.achievements[a.id] ? ' got' : '')} key={a.id}>
            <div class="ic"><Icon name={p.achievements[a.id] ? 'trophy' : 'lock'} /></div>
            <div><b>{a.title}</b><div class="small muted">{a.desc}</div></div>
          </div>
        ))}
      </div>

      <h2 class="section-title">Настройки</h2>
      <div class="card col" style={{ gap: 18, marginBottom: 20 }}>
        <Setting label="Дневная цель (XP)" hint="Серия засчитывается за каждый день с занятием; цель — дополнительная мотивация.">
          <div class="row">{[30, 50, 100, 150].map((n) => <button key={n} class={'chip' + (S.dailyGoal === n ? ' on' : '')} onClick={() => updateSettings({ dailyGoal: n })}>{n}</button>)}</div>
        </Setting>
        <Setting label="Длина сессии повторения" hint="Сколько фактов брать в режимы «Повторение», «Запоминание», «Слабые места».">
          <div class="row">{[10, 20, 30, 50].map((n) => <button key={n} class={'chip' + (S.sessionLen === n ? ' on' : '')} onClick={() => updateSettings({ sessionLen: n })}>{n}</button>)}</div>
        </Setting>
        <Setting label="Длинные ответы — из кирпичиков" hint="Ответ длиннее выбранного числа слов собирается из слов-кирпичиков (среди них есть лишние). Короче — вводится с клавиатуры.">
          <div class="row">{[[3, 'от 4 слов'], [4, 'от 5 слов'], [6, 'от 7 слов'], [0, 'выключить']].map(([n, t]) => <button key={n} class={'chip' + (S.bricksOver === n ? ' on' : '')} onClick={() => updateSettings({ bricksOver: n })}>{t}</button>)}</div>
        </Setting>
        <Setting label="Время на задание в «Интенсиве»">
          <div class="row">{[10, 15, 25].map((n) => <button key={n} class={'chip' + (S.intensiveTime === n ? ' on' : '')} onClick={() => updateSettings({ intensiveTime: n })}>{n} с</button>)}</div>
        </Setting>
        <Setting label="Звуки ответов">
          <button class={'chip' + (S.sound ? ' on' : '')} onClick={() => updateSettings({ sound: !S.sound })}>{S.sound ? 'Включены' : 'Выключены'}</button>
        </Setting>
      </div>

      <h2 class="section-title">Как работает повторение</h2>
      <div class="card small" style={{ marginBottom: 20 }}>
        <p style={{ marginTop: 0 }}>У каждого факта своя модель памяти (алгоритм FSRS): <b>стабильность</b> — через сколько дней вероятность вспомнить упадёт до {Math.round(TARGET_RETENTION * 100)}%, и <b>сложность</b>. После ответа учитываются и правильность, и ваша самооценка:</p>
        <ul>
          <li>ошибка всегда засчитывается как «Не вспомнил» — факт возвращается через несколько минут в той же сессии и снова завтра;</li>
          <li>выбор из вариантов и соединение пар укрепляют память слабее, чем свободный ввод; подсказка ограничивает оценку до «С трудом»;</li>
          <li>факт считается <b>освоенным</b>, когда стабильность ≥ {MASTERED_S} дней после нескольких успешных повторений;</li>
          <li>максимальный интервал — {MAX_INTERVAL_DAYS} дней: даже освоенный материал периодически проверяется, исключить его из повторения одним верным ответом нельзя.</li>
        </ul>
      </div>

      <h2 class="section-title">Данные</h2>
      <div class="card col">
        <div class="small muted">Прогресс и материалы сохраняются автоматически {s.storageKind === 'indexeddb' ? 'в браузере (IndexedDB)' : s.storageKind === 'localstorage' ? 'в localStorage браузера' : 'только в памяти — сохранение недоступно, используйте резервную копию'}{s.cloud === 'on' ? ' и в облачном хранилище Claude (без изображений)' : ''}.</div>
        <div class="row">
          <button class="btn ghost sm" onClick={doExport}><Icon name="copy" /> Резервная копия</button>
          <button class="btn ghost sm" onClick={() => fileRef.current.click()}><Icon name="upload" /> Восстановить из файла</button>
          <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={async (e) => { const f = e.target.files[0]; if (!f) return; try { await importBackup(await f.text()); toast('Данные восстановлены'); } catch (err) { toast(err.message, 'error'); } e.target.value = ''; }} />
          <button class="btn ghost sm" onClick={() => setReset(true)}><Icon name="trash" /> Сбросить прогресс</button>
        </div>
      </div>
      {backup && (
        <Modal title="Резервная копия" onClose={() => setBackup(null)}>
          <p class="small">Если файл не скачался автоматически, скопируйте текст и сохраните его в файл .json.</p>
          <textarea id="backup-text" rows={8} readOnly value={backup.length > 200000 ? backup.slice(0, 200000) + '…' : backup} />
          <div class="row" style={{ justifyContent: 'flex-end', marginTop: 10 }}>
            <button class="btn" onClick={async () => { try { await navigator.clipboard.writeText(backup); toast('Скопировано'); } catch { toast('Не удалось скопировать — выделите текст вручную', 'error'); } }}>Скопировать всё</button>
          </div>
        </Modal>
      )}
      {reset && (
        <Modal title="Сбросить прогресс?" onClose={() => setReset(false)}>
          <p>История ответов, уровни освоения фактов, XP и достижения будут удалены. Загруженные материалы останутся.</p>
          <div class="row" style={{ justifyContent: 'flex-end' }}>
            <button class="btn ghost" onClick={() => setReset(false)}>Отмена</button>
            <button class="btn bad" onClick={() => { resetProgress(); setReset(false); }}>Сбросить</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Setting({ label, hint, children }) {
  return (
    <div class="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <div style={{ maxWidth: 360 }}><b>{label}</b>{hint && <div class="tiny muted">{hint}</div>}</div>
      {children}
    </div>
  );
}
