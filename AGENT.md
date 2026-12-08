---
name: baby-tracker
description: Офлайн-трекер новорождённого на SvelteKit 5 (PWA). Атомарная архитектура HeadMad.
---

# AGENT.md — правила работы с репозиторием

Этот файл читается первым при каждом новом заходе в проект. Он фиксирует архитектурные
правила, структуру и договорённости. **Перед крупной правкой перечитай раздел «Правила слоёв»
и сверься с картой файлов в конце.**

Эталон архитектуры: <https://github.com/HeadMad/atomic-architecture>.
Ниже — выжимка правил, которые мы реально применяем в этом репозитории.

---

## 1. Что это за проект

`Малыш` — трекер новорождённого для молодых родителей. Полностью офлайн: все данные лежат
в `localStorage` устройства, никакого бэкенда нет. Собирается в статику и деплоится на
GitHub Pages, устанавливается как PWA.

Стек:

| Слой | Технология |
|---|---|
| Фреймворк | SvelteKit 2 + Svelte 5 (руны: `$state`, `$derived`, `$props`, `$effect`) |
| Сборка | Vite 6 |
| Адаптер | `@sveltejs/adapter-static` (fallback `404.html`) |
| Рендеринг | `prerender = true`, `ssr = false` — статическая оболочка + гидрация на клиенте |
| Хранение | `localStorage`, ключ `baby_tracker_db_v1` |
| Стили | CSS-переменные (`tokens.css` → `themes.css` → `resets.css` → `global.css`) |
| PWA | `static/manifest.webmanifest` + собственный `static/sw.js` |

---

## 2. Правило №1: папка — атомарный контейнер

**Никаких одиночных файлов в общих каталогах.** Каждая самостоятельная сущность (компонент,
JS-модуль, CSS-модуль) живёт в персональной папке, имя которой совпадает с именем сущности:

```
ИмяСущности/                          # PascalCase для Svelte, camelCase для JS
├── ИмяСущности.svelte                # исходник сущности
├── index.js                          # ОБЯЗАТЕЛЬНАЯ точка входа (реэкспорт по умолчанию)
├── ИмяСущности.schema.json           # контракт: пропсы / сигнатуры / назначение
└── ИмяСущности__helper.js            # приватные зависимости ТОЛЬКО этой сущности
```

- `index.js` содержит строго реэкспорт: `export { default } from './X.svelte';`
- `__helper` / приватные подкомпоненты **не** реэкспортируются наружу.
- Имя схемы = имя исходника с заменой расширения на `.schema.json`
  (`noiseState.svelte.js` → `noiseState.svelte.schema.json`).

### Схема — полный контракт, а не аннотация

Схема пишется по спецификации <https://github.com/HeadMad/atomic-architecture> (`SCHEMA/`).
Цель: **по одной схеме можно восстановить исходник, не открывая код.**

| Что | Правило |
|---|---|
| `type` | Строго `component`, `utility` или `state-utility` |
| Компонент | `props[]` с полями `name`, `type`, `required`, `description`, плюс `isBindable`, `isEvent`, `isSnippet`, `arguments`, `defaultValue` где применимо |
| Чистая логика | `functions[]` — каждая функция с `parameters[]` и `returns{}` |
| Состояние | `returns.properties` — каждый член возвращаемого объекта, включая геттеры |
| `required` | Механически: `true`, если при деструктуризации нет значения по умолчанию |
| `defaultValue` | Только JSON-значения. Дефолт-функция описывается словами в `description` |

Полные таблицы полей и примеры — в [`.ai/conventions.md`](.ai/conventions.md).
Текущий проект: **69 схем на 69 файлов**, включая все маршруты.

## 3. Правило №2: сквозные реэкспорты по слоям

Каждый каталог-группа имеет свой `index.js`, который собирает вложенные контейнеры **одной
строкой на сущность**:

```js
// src/lib/svelte/ui/index.js
export { default as UiButton } from './UiButton/index.js';
export { default as UiCard } from './UiCard/index.js';
```

Импорт в компонентах идёт **только через `index.js` контейнера**, не через файл напрямую:

```js
import UiCard from '$lib/svelte/ui/UiCard/index.js';   // ✅
import Card from '$lib/svelte/ui/UiCard/UiCard.svelte'; // ❌
```

---

## 4. Правила слоёв

Порядок зависимостей — строго сверху вниз. Слой **не может** импортировать то, что выше него.

```
src/routes/          маршруты: тонкие обёртки, только композиция
      ↓
src/lib/svelte/pages/       экран = композиция widgets + features
      ↓
src/lib/svelte/widgets/     составной блок над несколькими features
      ↓
src/lib/svelte/features/    самодостаточный сценарий (карточка «Кормление»)
      ↓
src/lib/svelte/ui/          атомы дизайн-системы
      ↓
src/lib/js/                 чистая логика без Svelte
```

| Слой | Знает про | Не знает про |
|---|---|---|
| `ui` | CSS-токены, свои пропсы | состояние, домен |
| `features` | `state`, `js`, `ui` | другие features, страницы |
| `widgets` | несколько features | конкретную страницу |
| `pages` | widgets, features | маршрутизацию |
| `routes` | pages | всё остальное |

**Состояние** (`src/lib/svelte/state/`) — отдельная вертикаль: синглтоны, которые читают все
слои. Состояние не импортирует компоненты.

**Чистый JS** (`src/lib/js/`) — без единого импорта из Svelte. Это делает его тестируемым и
переиспользуемым. Все операции с `localStorage` проходят через `Storage` и являются no-op вне
браузера, поэтому пререндер не падает.

---

## 5. Правила Svelte 5, принятые в проекте

- Только руны. Никаких `export let`, `$:` , `on:click`.
- Обработчики — свойства-атрибуты: `onclick`, `oninput`, `onchange`.
- Двусторонняя связь — `$bindable()` + `bind:value`. Если компоненту нужно **сообщить**
  родителю о смене значения (а не только изменить его), добавляется отдельный колбэк-проп
  (`onChange` у `UiSwitch`, `onclose` у `UiSheet`) — `$bindable` сам по себе событий не даёт.
- Производные значения — `$derived` / `$derived.by`. Побочные эффекты — только `$effect` или
  `onMount`.
- `{@html}` нельзя использовать как атрибут — только как дочерний узел (`<g>{@html …}</g>`).
- Сниппеты вместо слотов: `{#snippet aside()}…{/snippet}` + `{@render aside()}`.
- `<script module>` — для констант, общих на все экземпляры компонента.

## 6. Правила SvelteKit, принятые в проекте

- `src/routes/+layout.js`: `prerender = true`, `ssr = false`, `trailingSlash = 'always'`
  (последний нужен, чтобы GitHub Pages отдавал `/mom/index.html` по адресу `/mom/`).
- Все пути к статике — через `base` из `$app/paths`, никогда не хардкодить `/`:
  `${base}/sw.js`, `${base}/manifest.webmanifest`.
- `base` задаётся **только** переменной окружения `BASE_PATH` при сборке:
  - `BASE_PATH=/baby-tracker` → `https://headmad.github.io/baby-tracker/`
  - `BASE_PATH=` (пусто) → кастомный домен
- Компоненты, нужные **одной** странице, кладём в `__components/` внутри сегмента маршрута —
  SvelteKit игнорирует каталоги с `_`/`__`.
- Логики в `+page.svelte` быть не должно: маршрут импортирует готовую страницу из
  `$lib/svelte/pages/`.

## 7. Правила JS-модулей

- `export default` — для сущности-контейнера (компонент, фабрика состояния).
- `export const/function` — для чистых модулей (Date, Format, Db, Diary, Report), плюс
  сквозной реэкспорт в `index.js` модуля.
- Фабрика + синглтон: `X.svelte.js` отдаёт `createX()`, а `index.js` делает `export default createX()`
  — в приложении живёт ровно один экземпляр состояния.
- Внешние входные данные всегда санитайзятся (`cleanEvent`, `migrate` в `Db`) — бэкап из файла
  может содержать что угодно.

## 8. Стили

- Никаких магических чисел: только переменные из `tokens.css` (`--sp-*`, `--r-*`, `--fs-*`, `--z-*`).
- Цвета — только из `themes.css` (тема переключается через `html[data-theme]`).
- Цветовые классы привязаны к смыслам: `.tone-accent`, `.tone-lav`, `.tone-mint`, `.tone-danger`,
  `.tone-info`, `.tone-dim`.
- Локальные стили — в `<style>` самого компонента. Глобальные — только каркас и примитивы
  в `src/lib/css/global.css`.
- Тач-цели не меньше `--tap` (48px) / `--tap-sm` (44px).

---

## 9. Время и таймеры

Таймеры **никогда** не считаются инкрементом. Пишется абсолютная метка старта (ISO), а
отображение — разница с `clockState.now`:

```js
const elapsed = $derived(start ? Math.max(0, clockState.now - new Date(start).getTime()) : 0);
```

`clockState` — один `setInterval(1000)` на всё приложение, с ресинхронизацией по
`visibilitychange`. Это гарантирует, что таймеры не «съезжают» при сворачивании браузера, и
что десяток одновременных таймеров не создаёт десяток интервалов.

## 10. PWA

- Манифест и `sw.js` лежат в `static/` и попадают в корень сборки.
- Service worker регистрируется только в продакшене (`import.meta.env.PROD`) со scope `${base}/`.
- Стратегии: навигация — network-first с откатом в кеш; `/_app/immutable/*` — cache-first
  (имена хешированные); остальное — stale-while-revalidate.
- **При изменении `sw.js` обязательно поднять `CACHE`-версию**, иначе у пользователей
  останется старый кеш.
- `.nojekyll` в `static/` обязателен: без него GitHub Pages съедает `_app/`.

---

## 11. Команды

```bash
npm install                # зависимости (npm ci в CI)
npm run dev                # dev-сервер
npm run check              # svelte-check: типы и a11y (то же, что в CI)
npm run build              # сборка в build/
BASE_PATH=/baby-tracker npm run build   # сборка под github.io/<repo>/
npm run preview            # локальный предпросмотр сборки
```

Деплой — автоматический: пуш в `main` запускает `.github/workflows/deploy.yml`,
который собирает проект и публикует `build/` на GitHub Pages.

Перед сборкой идёт джоба `checks` с `npm run check`. Она гоняется и на pull request
(там сборка и деплой пропускаются). Ошибки типов валят прогон, предупреждения — нет.

## 12. Секреты

`.env` **никогда** не коммитится (он в `.gitignore`). В репозитории лежит только
`.env.example` с пустыми значениями. Токены и ключи не попадают ни в код, ни в workflow:
для деплоя используется встроенный `GITHUB_TOKEN` с правами `pages: write`, `id-token: write`.

---

## 13. Карта репозитория

```
src/
├── app.html                      PWA-мета, иконки, тема по умолчанию
├── routes/
│   ├── +layout.js               prerender/ssr/trailingSlash
│   ├── +layout.svelte           шапка, вкладки, тосты, шторки, регистрация SW
│   ├── +page.svelte             → ChildrenPage(/)   экран «Дети»
│   ├── parent/+page.svelte      → ParentsPage (/parent/) экран «Родители»
│   ├── mom/+page.svelte         редирект на /parent/ (старые закладки)
│   ├── diary/+page.svelte       → DiaryPage   (/diary/)
│   └── settings/+page.svelte    → SettingsPage(/settings/) конструктор модулей
└── lib/
    ├── css/                     tokens, themes, resets, global
    ├── js/                      чистая логика
    │   ├── Date/                YYYY-MM-DD, границы дня, lastDays
    │   ├── Format/              длительности, склонения, возраст
    │   ├── Id/                  uid()
    │   ├── Storage/             localStorage-обёртка (no-op вне браузера)
    │   ├── Db/                  справочники v3, дети/родители, раскладка, cleanEvent, migrate
    │   ├── Image/               файл → data-url аватарки (256×256, canvas)
    │   ├── Modules/             реестр модулей: блоки, типы, схемы настроек, иконки
    │   ├── Theme/               тёмная/светлая/системная тема
    │   ├── Diary/               события дня + сводка
    │   ├── Report/              текстовый отчёт для педиатра
    │   ├── Noise/               Web Audio: белый/розовый/коричневый шум
    │   └── Icons/               реестр SVG (стиль Lucide)
    └── svelte/
        ├── ui/                  UiButton UiCard UiChip UiIcon UiSegmented
        │                        UiSheet UiStepper UiSwitch UiTimer
        │                        UiAvatar UiModal UiMenu UiField UiSelect
        ├── features/            карточки модулей: SleepCard FeedCard DiaperCard
        │                        BathCard MedsCard SymptomsCard MealsCard WaterCard
        │                        NotesCard RemindersCard GenericCard
        │                        шапка: AppHeader BellMenu HeaderModules
        │                        профили: AvatarPicker ChildEditModal
        │                        ParentEditModal AuthModal
        │                        конструктор модулей: ModuleList ModuleRow
        │                        ModuleRenderer ModuleSettingsForm ModuleSettingsHost
        │                        навигация: AppTabBar
        ├── widgets/             NoiseSheet HeaderModuleHost ToastHost
        ├── pages/               ChildrenPage ParentsPage DiaryPage SettingsPage
        └── state/               trackerState, uiState, clockState, toastState, noiseState
```

## 14. Чек-лист перед коммитом

- [ ] Новая сущность лежит в своей папке, рядом `index.js` и `schema.json`.
- [ ] Новый модуль добавлен в реестр `js/Modules` и в `ModuleRenderer`, иначе он не появится на странице.
- [ ] Иконки и аватарки — только SVG из `js/Icons` или картинка. Эмодзи в интерфейсе не используем.
- [ ] Импорты идут через `index.js`, слой не тянет то, что выше него.
- [ ] Нет хардкода `/` в путях к статике — только `${base}/…`.
- [ ] Стили — на токенах, тач-цели ≥ 44px.
- [ ] `npm run build` проходит без ошибок.
- [ ] `.env` не попал в `git status`.
- [ ] При правке `sw.js` поднята версия `CACHE`.
- [ ] В [`.ai/catalog.md`](.ai/catalog.md) добавлены новые файлы, удалены несуществующие, ссылки живые.
- [ ] У нового `.svelte`/`.js` есть схема; у изменённого — обновлена.
- [ ] Задача взята из `.ai/tasks/backlog/`, проведена через `active/` и закрыта в `done/`.

---

## 15. `.ai/` — документация для агентов

Папка [`.ai/`](.ai/README.md) избавляет от необходимости индексировать репозиторий при каждом
заходе. Всё построено на файловом роутинге: **место файла в дереве и есть его состояние**.

```
.ai/
├── README.md          роутер: куда идти за чем
├── catalog.md         каталог: каждый файл + описание + ссылка на схему
├── conventions.md     правила схем, задач и коммитов
└── tasks/
    ├── README.md      роутер задач
    ├── _template.md   шаблон новой задачи
    ├── backlog/<тип>/  📋 предстоит
    ├── active/<тип>/   🚧 в работе
    └── done/<тип>/     ✅ выполнено
```

Типы задач и префиксы: `feature` → `F-`, `bug` → `B-`, `refactor` → `R-`, `docs` → `D-`,
`infra` → `I-`. Файл задачи: `{ID}-{слаг-latinicey}.md`.

### Что обязательно при любой правке

**1. Начинать с каталога.** Открыть [`.ai/catalog.md`](.ai/catalog.md) и найти нужные файлы.
Читать проект целиком не нужно и не следует.

**2. Схема — часть файла.** Создал `.svelte` или `.js` — создай рядом `*.schema.json`.
Поменял набор пропсов — обнови схему. Правило простое: файл без схемы в этом проекте
не существует. Подробности формата — в [`.ai/conventions.md`](.ai/conventions.md).

**3. Каталог обновляется тем же коммитом.** Новый файл — новая строка с описанием и ссылкой
на схему. Удалённый файл — строка удаляется. Переименованный — правится ссылка. Каталог,
который врёт, хуже его отсутствия: агент пойдёт по ссылке в пустоту.

**4. Задачи не держатся в голове.** Работа начинается с файла в `backlog/<тип>/`, который
переносится в `active/<тип>/` (`git mv`, не правка поля). Закончил — `done/<тип>/` плюс
раздел `## Итог`. Задачи нет — заводится по шаблону до начала работы. В `active/` держать
не больше двух файлов.

**5. Коммит ссылается на задачу** футером `Task: F-001` — так changelog потом собирается
по задачам, а не по файлам.

### Проверка целостности

```bash
# файлы без схем
find src -type f \( -name '*.svelte' -o -name '*.js' \) | grep -v index.js | while read f; do
  d=$(dirname "$f"); n=$(basename "$f"); n="${n%.*}"
  [ -f "$d/$n.schema.json" ] || echo "нет схемы: $f"
done

# статус в шапке задачи должен совпадать с папкой
grep -rl '^status: backlog' .ai/tasks/active .ai/tasks/done
grep -rl '^status: active'  .ai/tasks/backlog .ai/tasks/done
grep -rl '^status: done'    .ai/tasks/backlog .ai/tasks/active
```

Обе команды должны молчать.
