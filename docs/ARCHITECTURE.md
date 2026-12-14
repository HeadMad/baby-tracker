# Architecture & Detailed Guide

# CLAUDE.md — манифест проекта

`Малыш` — офлайн-трекер новорождённого (PWA). Все данные в `IndexedDB`, бэкенда нет.
Эталон архитектуры: <https://github.com/HeadMad/atomic-architecture>.
Этот файл — единственная точка входа для любого ИИ-агента. Читается первым.

---

## Ширина страницы не меняется от модалок

`UiModal` гасит прокрутку под окном через `overflow: hidden` у `body`. Полоса прокрутки при этом исчезает,
и страница без компенсации разом расширяется на её ширину (~15px на десктопе) — карточки дёргаются вбок
при каждом открытии и закрытии окна.

Компенсация сделана в одном месте — `html { scrollbar-gutter: stable }` в `resets.css`: жёлоб полосы
зарезервирован всегда, поэтому ширина страницы постоянна, и открытие модалки не двигает ни одной карточки
(и не сдвигает центрированный `#app-root`). На тач-устройствах полосы накладные, ширина жёлоба — ноль,
правило не делает ничего.

Компенсировать отступом на время модалки (`padding-right` на `html`) — не годится: содержимое сохраняет
ширину, но центрируется в суженном блоке и сдвигается на половину полосы (~7px). Проверено: ширина и левый
край карточек до и после открытия совпадают до сотой пикселя.

Блокировка считает вложенные окна (`locks` в `UiModal`): закрытие внутреннего не возвращает прокрутку,
пока открыто внешнее.

## 1. Протокол сессии (обязательно)

**Старт.** Прочитать ТОЛЬКО: `CLAUDE.md` → `.ai/STATE.md` → `.ai/MAP.md`.
Дальше точечно открыть 1–3 файла кода под текущую задачу (адрес берётся из `MAP.md`).

**Запрет на полный обзор.** Нельзя: `find`, `ls -R`, `git/trees?recursive=1`, чтение всех
файлов подряд, дамп дерева репозитория. Нельзя открывать `package-lock.json`,
`node_modules/`, `static/` (исключение — правка `sw.js`/`CNAME` по конкретной задаче).

**Память.** В каждый коммит включать обновлённый `.ai/STATE.md` (≤30 строк).
Появился/удалён файл — править `.ai/MAP.md`.

**Прогресс.** У пользователя нет доступа к песочнице агента. Результат существует только после
`git push`. Любое завершённое изменение — сразу `git commit` + `git push` в `main`.
Не копить правки «до конца задачи».

**Экономия контекста.** В чате отвечать кратко: что сделано, какие файлы, хеш коммита.
При правках показывать только изменённые блоки, не весь файл.

---

## 2. Стек

| Слой | Технология |
|---|---|
| Фреймворк | SvelteKit 2 + Svelte 5 — **строго руны**: `$state`, `$derived`, `$props`, `$effect` |
| Сборка | Vite 6 |
| Адаптер | `@sveltejs/adapter-static`, fallback `404.html` |
| Рендеринг | `prerender = true`, `ssr = false` |
| Хранение | `IndexedDB` (`baby_tracker` → `kv`), ключ `baby_tracker_db_v1` (обёртки — `js/Idb` и `js/Storage`, миграции — `js/Db`) |
| Стили | CSS-переменные: `tokens.css` → `themes.css` → `resets.css` → `global.css` |
| PWA | `static/manifest.webmanifest` + свой `static/sw.js` |
| Пути | **строго через `base`** из `$app/paths`; домен — `static/CNAME` |
| Синхронизация | опционально Supabase, по умолчанию выключена |

---

## 3. Атомарные контейнеры (правило №1)

Никаких одиночных файлов в общих каталогах. Одна сущность = папка:

```
Имя/
├── Имя.svelte          (или имя.js — для чистой логики)
├── Имя.schema.json     схема: props / functions / returns
└── index.js            реэкспорт: export { default } from './Имя.svelte'
```

Импорт — **только через `index.js` контейнера**:

```js
import UiCard from '$lib/svelte/ui/UiCard/index.js';    // ✅
import Card from '$lib/svelte/ui/UiCard/UiCard.svelte'; // ❌
```

Схемы: `type` = `component` | `utility` | `state-utility`; у компонентов `props[]`
(`name`, `type`, `required`, `description`, + `isBindable`, `isEvent`, `isSnippet`,
`arguments`, `defaultValue`); у логики `functions[]` с `parameters[]` и `returns{}`.
`required` — механически: `true`, если при деструктуризации нет дефолта.
`defaultValue` — только JSON.

Сквозной реэкспорт: `ui/index.js`, `features/index.js`, `pages/index.js`, `widgets/index.js`,
`state/index.js`, `js/index.js` — по одной строке на сущность.

---

## 4. Слои (импорт только вниз)

```
src/routes/            тонкие обёртки: только композиция
      ↓
src/lib/svelte/pages/      экран = widgets + features
      ↓
src/lib/svelte/widgets/    блок над несколькими features
      ↓
src/lib/svelte/features/   самостоятельный блок (карточка, модалка, меню)
      ↓
src/lib/svelte/ui/         примитивы: знают токены и свои пропсы, не знают домен
src/lib/js/                чистая логика: ни одного импорта из Svelte
src/lib/css/               токены и темы
```

| Слой | Знает про | Не знает про |
|---|---|---|
| `ui` | токены, свои пропсы | состояние, домен |
| `features` | `state`, `js`, `ui` | другие `features`, страницы |
| `widgets` | несколько `features` | конкретную страницу |
| `pages` | `widgets`, `features` | маршрутизацию |
| `routes` | `pages` | всё остальное |

`state/` — отдельная вертикаль: синглтоны, которые читают все слои; состояние **не импортирует**
компоненты. `js/` — без Svelte вообще, поэтому тестируемо; работа с хранилищем только через
`Storage` (IndexedDB + кэш в памяти) и как no-op вне браузера, чтобы пререндер не падал.

---

## 5. Svelte 5

- Только руны. Никаких `export let`, `$:`, `on:click`.
- Обработчики — атрибуты-свойства: `onclick`, `oninput`, `onchange`.
- Двусторонняя связь — `$bindable()` + `bind:value`. Чтобы **сообщить** родителю о смене
  значения, нужен отдельный колбэк-проп (`onChange` у `UiSwitch`, `onclose` у `UiSheet`) —
  `$bindable` событий не даёт.
- Производные — `$derived` / `$derived.by`; эффекты — `$effect` / `onMount`.
- `{@html}` — только дочерним узлом (`<g>{@html …}</g>`), не атрибутом.
- Сниппеты вместо слотов: `{#snippet aside()}…{/snippet}` + `{@render aside()}`.
- `<script module>` — для констант, общих на все экземпляры.
- Каталоги с `_`/`__` SvelteKit игнорирует.
- Логики в `+page.svelte` быть не должно — там импорт готовой страницы из `pages/`.

---

## 6. JS-модули

- `export default` — для сущности-контейнера (компонент, фабрика состояния).
- `export const/function` — для чистых модулей (`Date`, `Format`, `Db`, `Diary`, `Report`) +
  реэкспорт в `index.js` модуля.
- Фабрика + синглтон: `X.svelte.js` отдаёт `createX()`, `index.js` делает
  `export default createX()` — в приложении живёт ровно один экземпляр.
- Внешние входные данные всегда санитайзятся (`cleanEvent`, `migrate` в `Db`): бэкап из файла
  может содержать что угодно.

---

## 7. Стили

- Никаких магических чисел: только переменные из `tokens.css` (`--sp-*`, `--r-*`, `--fs-*`, `--z-*`).
- Цвета — только из `themes.css`, тема переключается через `html[data-theme]`.
- Цветовые классы привязаны к смыслу: `.tone-accent`, `.tone-lav`, `.tone-mint`,
  `.tone-danger`, `.tone-info`, `.tone-dim`.
- Локальные стили — в `<style>` компонента; глобальные — только каркас и примитивы в `global.css`.
- Тач-цели не меньше `--tap` (48px) / `--tap-sm` (44px).

---

## 8. Время и таймеры

Таймеры **никогда** не считаются инкрементом. Пишется абсолютная метка старта (ISO), а
отображение — разница с `clockState.now`:

```js
const elapsed = $derived(start ? Math.max(0, clockState.now - new Date(start).getTime()) : 0);
```

`clockState` — один `setInterval(1000)` на всё приложение с ресинхронизацией по `visibilitychange`.
Это спасает таймеры от «съезжания» при свёрнутом браузере и не плодит десяток интервалов.

---

## 9. PWA и деплой

- Манифест и `sw.js` лежат в `static/` и попадают в корень сборки.
- Service worker регистрируется только в проде (`import.meta.env.PROD`) со scope `${base}/`.
- Стратегии: навигация — network-first с откатом в кеш; `/_app/immutable/*` — cache-first
  (имена хешированные); остальное — stale-while-revalidate.
- При изменении `sw.js` **обязательно поднять `CACHE`-версию**, иначе у пользователей старый кеш.
- `.nojekyll` в `static/` обязателен: без него GitHub Pages съедает `_app/`.

```bash
npm install                 # зависимости (npm ci в CI)
npm run dev                 # dev-сервер
npm run check               # svelte-check: типы и a11y (то же, что в CI)
npm run build               # сборка в build/
npm run preview             # предпросмотр сборки
```

Пуш в `main` запускает `.github/workflows/deploy.yml`: джоба `checks` (`npm run check`) →
сборка → публикация на Pages. Ошибки типов валят прогон, предупреждения — нет.

---

## 10. Секреты

`.env` **никогда** не коммитится (он в `.gitignore`). В репозитории — только `.env.example`
с пустыми значениями. Токены не попадают ни в код, ни в workflow: для деплоя хватает
встроенного `GITHUB_TOKEN` с правами `pages: write`, `id-token: write`.

---

## 11. Коммиты

Conventional Commits: `тип(область): описание в императиве`.
Типы: `feat`, `fix`, `refactor`, `docs`, `chore`, `perf`, `test`, `ci`.
Если правка закрывает задачу — футер `Task: F-001`, чтобы changelog собирался по задачам.

---

## 12. Навигация

- Карта всех файлов `src/` — [`.ai/MAP.md`](./.ai/MAP.md).
- Текущее состояние, активная задача и следующий шаг — [`.ai/STATE.md`](./.ai/STATE.md).
- Документация по зонам — `docs/` (открывать только свою зону, см. `MAP.md`).


## Context & AI Sync Tool
To keep the AI context footprint minimal and verify the atomic architecture integrity across layers, run:
```bash
npm run ai:sync
```
This script automatically audits all atomic modules (checking for `index.js` and `*.schema.json`), extracts component descriptions, and regenerates the compact `.ai/MAP.md` index file.
