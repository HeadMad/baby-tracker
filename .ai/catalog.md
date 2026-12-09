# Каталог проекта

Единственный файл, по которому можно найти нужный модуль, не индексируя весь репозиторий.
Сначала ищите здесь по таблице «что меняю → где лежит», ниже — полный перечень файлов
с описаниями и ссылками на схемы контрактов.

**Правило:** любой новый файл попадает сюда в тот же коммит, что и сам файл.
Удалённый файл удаляется отсюда. Подробности — в [conventions.md](./conventions.md).

Легенда: 🧩 компонент · ⚙️ JS-модуль · 🎨 стили · 🛣 маршрут · 🗄 состояние · 📄 конфиг · 📦 статика

> **У каждой сущности есть схема** — `*.schema.json` рядом с файлом. Это не аннотация,
> а полный контракт по [спецификации atomic-architecture](https://github.com/HeadMad/atomic-architecture):
> пропсы с типами и дефолтами, зависимости, читаемые члены состояния, сигнатуры и
> возвращаемые значения. Формат и поля — в [conventions.md](./conventions.md#1-схемы).
> Ищете, что принимает компонент — откройте его схему, а не `.svelte`.

---

## Что меняю → где лежит

| Хочу | Открыть |
|---|---|
| Поменять вид кнопки/карточки/чипа | [ui/](#ui--атомы) |
| Добавить поле в карточку сна или кормления | [features/](#features--сценарии) |
| Поменять шапку с именем и возрастом ребёнка | [BabyHeader](#features--сценарии) |
| Поменять нижние вкладки | [AppTabBar](#features--сценарии) |
| Компоновку экрана ребёнка | [ChildPage](#pages--экраны) |
| Шторку белого шума | [NoiseSheet](#widgets--составные-блоки) + [NoiseState](#state--состояние) |
| Логику записи события | [TrackerState](#state--состояние) |
| Добавить коллекцию или тип события | [Db](#-чистая-логика-srclibjs) → [TrackerState](#state--состояние) |
| Склонения, длительности, «возраст» | [Format](#-чистая-логика-srclibjs) |
| Границы дня, `YYYY-MM-DD`, списки дней | [Date](#-чистая-логика-srclibjs) |
| Сводку по дню и дневник | [Diary](#-чистая-логика-srclibjs) → [DiaryPage](#pages--экраны) |
| Текст отчёта для педиатра | [Report](#-чистая-логика-srclibjs) |
| Формат хранения и миграцию базы | [Db](#-чистая-логика-srclibjs) |
| Цвета, отступы, радиусы | [tokens.css / themes.css](#-стили-srclibcss) |
| Глобальные классы-примитивы | [global.css](#-стили-srclibcss) |
| Добавить иконку | [Icons](#-чистая-логика-srclibjs) → [UiIcon](#ui--атомы) |
| Мета-теги, PWA-иконки в `<head>` | [app.html](#корень-проекта) |
| Манифест, кеш service worker | [static/](#-статика-static) |
| Базовый путь и деплой | [deploy.yml](#инфраструктура) + [svelte.config.js](#корень-проекта) |
| Понять контракт любого компонента или функции | `*.schema.json` рядом с файлом — см. [формат схем](./conventions.md#1-схемы) |
| Понять правила архитектуры | [AGENT.md](../AGENT.md) |

---

## Корень проекта

| Файл | Что это | Схема |
|---|---|---|
| [package.json](../package.json) | 📄 Зависимости и скрипты: `dev`, `build`, `preview`, `check`. Версия `0.1.0` | — |
| [svelte.config.js](../svelte.config.js) | 📄 Адаптер static с `fallback: '404.html'`, `paths.base` из `BASE_PATH`, алиас `$lib` | — |
| [vite.config.js](../vite.config.js) | 📄 Только плагин SvelteKit | — |
| [jsconfig.json](../jsconfig.json) | 📄 `checkJs: false`, `strict: false` — проект без типизации | — |
| [AGENT.md](../AGENT.md) | 📄 Правила архитектуры для агентов: слои, конвенции Svelte 5, гочи SvelteKit | — |
| [README.md](../README.md) | 📄 Для человека: запуск, сборка, деплой, свой домен | — |
| [.env.example](../.env.example) | 📄 Шаблон окружения. Реальный `.env` не коммитится | — |
| [.gitignore](../.gitignore) | 📄 Игнор: `node_modules`, `build`, `.svelte-kit`, `.env` | — |
| [src/app.html](../src/app.html) | 📄 HTML-оболочка: PWA-мета, `theme-color`, иконки, `data-theme="dark"` по умолчанию | — |

## 🛣 Маршруты `src/routes/`

Тонкие обёртки: логики нет, только рендер страницы из `$lib/svelte/pages`.

| Файл | Что это | Схема |
|---|---|---|
| [+layout.js](../src/routes/+layout.js) | 🛣 Флаги дерева: `prerender = true`, `ssr = false`, `trailingSlash = 'always'` | [+layout.js.schema.json](../src/routes/+layout.js.schema.json) |
| [+layout.svelte](../src/routes/+layout.svelte) | 🛣 Каркас: шапка, вкладки, тосты, шторки шума и напоминаний, регистрация SW | [+layout.schema.json](../src/routes/+layout.schema.json) |
| [+page.svelte](../src/routes/+page.svelte) | 🛣 `/` → `ChildPage` | [+page.schema.json](../src/routes/+page.schema.json) |
| [+page.svelte](../src/routes/mom/+page.svelte) | 🛣 `/mom/` → `MomPage` | [+page.schema.json](../src/routes/mom/+page.schema.json) |
| [+page.svelte](../src/routes/diary/+page.svelte) | 🛣 `/diary/` → `DiaryPage` | [+page.schema.json](../src/routes/diary/+page.schema.json) |
| [+page.svelte](../src/routes/settings/+page.svelte) | 🛣 `/settings/` → `SettingsPage` | [+page.schema.json](../src/routes/settings/+page.schema.json) |

## 🎨 Стили `src/lib/css/`

| Файл | Что это | Схема |
|---|---|---|
| [index.css](../src/lib/css/index.css) | 🎨 Единая точка входа, порядок важен: токены → темы → сброс → глобальные | — |
| [tokens.css](../src/lib/css/tokens.css) | 🎨 Переменные: `--sp-*`, `--r-*`, `--fs-*`, `--z-*`, `--tap*`, `--dur-*`, `--ease`. Магических чисел в компонентах нет | — |
| [themes.css](../src/lib/css/themes.css) | 🎨 Цвета двух тем через `html[data-theme]`, классы-смыслы `.tone-*` | — |
| [resets.css](../src/lib/css/resets.css) | 🎨 Сброс стилей браузера | — |
| [global.css](../src/lib/css/global.css) | 🎨 Каркас: `.app-main`, `.page-title`, `.tabbar`, `.toast`, `.stats`, `.chip` | — |

## ⚙️ Чистая логика `src/lib/js/`

Без единого импорта из Svelte — поэтому тестируется в Node и безопасна при пререндере.
Каждый модуль — папка с `index.js` (реэкспорт) и `*.schema.json`.

| Модуль | Что делает | Ключевые экспорты | Схема |
|---|---|---|---|
| **Date** | 📅 Даты и границы дня | `dateToStr`, `parseDate`, `addDays`, `startOfDay`, `endOfDay`, `todayStr`, `eventDay`, `isDateStr`, `validDate`, `clockStr`, `fmtT`, `dateRu`, `dayLab`, `fmtDateHuman`, `daysBetween`, `lastDays`, `toMs` | [date.schema.json](../src/lib/js/Date/date.schema.json) |
| **Format** | ⚙️ Форматирование | `plural` (склонения), `fmtClock`, `fmtDur`, `fmtDurTotal`, `ageLabel`, `num` | [format.schema.json](../src/lib/js/Format/format.schema.json) |
| **Id** | ⚙️ Идентификаторы | `uid()` | [id.schema.json](../src/lib/js/Id/id.schema.json) |
| **Storage** | 💾 localStorage-обёртка, no-op вне браузера | `readJson`, `writeJson`, `readText`, `writeText`, `removeKey` | [storage.schema.json](../src/lib/js/Storage/storage.schema.json) |
| **Db** | 🗄 Справочники и форма базы | `DB_KEY`, `DB_VERSION`, `COLL`, `DIAPER`, `CONSISTENCY`, `MEAL`, `REACTION`, `SYMPTOM`, `NOISE_KINDS`, `MODULES`, `defaultDb`, `cleanEvent`, `migrate` | [db.schema.json](../src/lib/js/Db/db.schema.json) |
| **Diary** | 📖 События дня и сводка | `collectDayEvents`, `daySummary` | [diary.schema.json](../src/lib/js/Diary/diary.schema.json) |
| **Report** | 🩺 Текст отчёта для педиатра | `buildDoctorReport` | [report.schema.json](../src/lib/js/Report/report.schema.json) |
| **Noise** | 🔊 Web Audio: белый/розовый/коричневый шум | `createNoiseEngine`, `chime` | [noise.schema.json](../src/lib/js/Noise/noise.schema.json) |
| **Icons** | 🎨 Реестр SVG в стиле Lucide | `ICONS`, `ICON_NAMES` | [icons.schema.json](../src/lib/js/Icons/icons.schema.json) |
| **Fold** | 🔽 Свёрнутые карточки модулей, память в localStorage | `readFolded`, `isFolded`, `setFolded` | [fold.schema.json](../src/lib/js/Fold/fold.schema.json) |
| — | [index.js](../src/lib/js/index.js) | Сквозной реэкспорт всех модулей | — |

## 🧩 Атомы `src/lib/svelte/ui/`

Знают только CSS-токены и свои пропсы. Ни состояния, ни домена.

| Компонент | Что это | Пропсы | Схема |
|---|---|---|---|
| **UiButton** | 🧩 Кнопка | `variant`, `icon`, `block`, `small`, `disabled`, `label`, `onclick`, `children` | [схема](../src/lib/svelte/ui/UiButton/UiButton.schema.json) |
| **UiCard** | 🧩 Карточка с шапкой; сворачивается только с `cardId` | `title`, `icon`, `flush`, `collapsible`, `cardId`, `className`, `children`, `aside` | [схема](../src/lib/svelte/ui/UiCard/UiCard.schema.json) |
| **UiChip** | 🧩 Кнопка-«таблетка» | `icon`, `label`, `tone`, `active`, `full`, `onclick` | [схема](../src/lib/svelte/ui/UiChip/UiChip.schema.json) |
| **UiIcon** | 🧩 SVG из реестра | `name`, `size`, `stroke`, `className` | [схема](../src/lib/svelte/ui/UiIcon/UiIcon.schema.json) |
| **UiSegmented** | 🧩 Сегментированный переключатель | `options`, `value`*, `ariaLabel` | [схема](../src/lib/svelte/ui/UiSegmented/UiSegmented.schema.json) |
| **UiSheet** | 🧩 Нижняя шторка | `open`*, `title`, `description`, `onclose`, `children`, `footer` | [схема](../src/lib/svelte/ui/UiSheet/UiSheet.schema.json) |
| **UiStepper** | 🧩 Числовой степпер | `value`*, `min`, `max`, `step`, `unit`, `onChange` | [схема](../src/lib/svelte/ui/UiStepper/UiStepper.schema.json) |
| **UiSwitch** | 🧩 Переключатель | `checked`*, `label`, `hint`, `disabled`, `onChange` | [схема](../src/lib/svelte/ui/UiSwitch/UiSwitch.schema.json) |
| **UiTimer** | 🧩 Живой таймер от метки старта | `start`, `size`, `muted` | [схема](../src/lib/svelte/ui/UiTimer/UiTimer.schema.json) |

`*` — пропс `$bindable`.

## 🧩 Сценарии `src/lib/svelte/features/`

Самодостаточные карточки: собирают ui-атомы и обращаются к состоянию напрямую.
Друг о друге не знают.

| Компонент | Что это | Пропсы | Схема |
|---|---|---|---|
| **SleepCard** | 🧩 Сон: старт/стоп с таймером | — | [схема](../src/lib/svelte/features/SleepCard/SleepCard.schema.json) |
| **FeedCard** | 🧩 Кормление: грудь/смесь, длительность | — | [схема](../src/lib/svelte/features/FeedCard/FeedCard.schema.json) |
| **DiaperCard** | 🧩 Подгузник: тип + консистенция | — | [схема](../src/lib/svelte/features/DiaperCard/DiaperCard.schema.json) |
| **BathCard** | 🧩 Купание | — | [схема](../src/lib/svelte/features/BathCard/BathCard.schema.json) |
| **MedsCard** | 🧩 Лекарства, для ребёнка и мамы | `owner` | [схема](../src/lib/svelte/features/MedsCard/MedsCard.schema.json) |
| **SymptomsCard** | 🧩 Симптомы ребёнка | — | [схема](../src/lib/svelte/features/SymptomsCard/SymptomsCard.schema.json) |
| **MealsCard** | 🧩 Приёмы пищи мамы | — | [схема](../src/lib/svelte/features/MealsCard/MealsCard.schema.json) |
| **WaterCard** | 🧩 Вода мамы | — | [схема](../src/lib/svelte/features/WaterCard/WaterCard.schema.json) |
| **NotesCard** | 🧩 Заметки списком: превью в строку, аккордеон, создание в нижней шторке | `title`, `cardId` | [схема](../src/lib/svelte/features/NotesCard/NotesCard.schema.json) |
| **BabyHeader** | 🧩 Шапка: имя, возраст, кнопки шума и напоминаний | `name`, `birthDate`, `noiseOn`, `showNoise`, `showBell`, `bellCount`, `onNoise`, `onBell` | [схема](../src/lib/svelte/features/BabyHeader/BabyHeader.schema.json) |
| **AppTabBar** | 🧩 Нижняя навигация со счётчиками | `badges` | [схема](../src/lib/svelte/features/AppTabBar/AppTabBar.schema.json) |

## 🧩 Составные блоки `src/lib/svelte/widgets/`

Собирают несколько features или владеют общим оверлеем.

| Компонент | Что это | Пропсы | Схема |
|---|---|---|---|
| **NoiseSheet** | 🧩 Шторка белого шума: вид, громкость, таймер | `open`* | [схема](../src/lib/svelte/widgets/NoiseSheet/NoiseSheet.schema.json) |
| **RemindersCard** | 🧩 Типовой модуль «Напоминания»: список прошедших и предстоящих, создание в нижней шторке (текст / дата, время, «Регулярно» / «Отмена», «Создать») | `instance`, `title`, `icon`, `cardId` | [схема](../src/lib/svelte/features/RemindersCard/RemindersCard.schema.json) |
| **ToastHost** | 🧩 Очередь тостов поверх всего | — | [схема](../src/lib/svelte/widgets/ToastHost/ToastHost.schema.json) |

## 🧩 Экраны `src/lib/svelte/pages/`

Раскладывают виджеты и карточки в структуру вкладки. Логики не содержат.

| Компонент | Что это | Схема |
|---|---|---|
| **ChildPage** | 🧩 Экран ребёнка: сон, кормление, подгузник, купание, симптомы | [схема](../src/lib/svelte/pages/ChildPage/ChildPage.schema.json) |
| **MomPage** | 🧩 Экран мамы: питание, вода, лекарства, заметки | [схема](../src/lib/svelte/pages/MomPage/MomPage.schema.json) |
| **DiaryPage** | 🧩 Дневник: сводка по дню, хронология, отчёт | [схема](../src/lib/svelte/pages/DiaryPage/DiaryPage.schema.json) |
| **SettingsPage** | 🧩 Настройки: ребёнок, тема, модули, бэкап | [схема](../src/lib/svelte/pages/SettingsPage/SettingsPage.schema.json) |

## 🗄 Состояние `src/lib/svelte/state/`

Синглтоны на рунах. Файл отдаёт фабрику `create()`, `index.js` — единственный экземпляр.
Состояние не импортирует компоненты: зависимость идёт только вниз.

| Модуль | Что это | Схема |
|---|---|---|
| **TrackerState** | 🗄 Центральный источник правды: база в `localStorage`, мутации всех событий, производные значения, экспорт/импорт бэкапа. Каждая мутация заканчивается одним `persist()` | [схема](../src/lib/svelte/state/TrackerState/trackerState.svelte.schema.json) |
| **ClockState** | 🗄 Единое «сейчас» для всех таймеров: один `setInterval(1000)` на приложение, ресинхронизация по `visibilitychange` | [схема](../src/lib/svelte/state/ClockState/clockState.svelte.schema.json) |
| **ToastState** | 🗄 Очередь всплывающих сообщений | [схема](../src/lib/svelte/state/ToastState/toastState.svelte.schema.json) |
| **NoiseState** | 🗄 Состояние звука: ленивый движок, идемпотентное включение, ключ `baby_tracker_noise_v1` | [схема](../src/lib/svelte/state/NoiseState/noiseState.svelte.schema.json) |

## 📦 Статика `static/`

Копируется в корень сборки как есть.

| Файл | Что это |
|---|---|
| [CNAME](../static/CNAME) | 📦 Домен `baby-tracker.headmad.ru`. Наличие файла переключает workflow на пустой `BASE_PATH` |
| [manifest.webmanifest](../static/manifest.webmanifest) | 📦 PWA-манифест: `standalone`, `start_url: .`, 3 иконки |
| [sw.js](../static/sw.js) | 📦 Service worker. **При правке поднимать `CACHE`** |
| [.nojekyll](../static/.nojekyll) | 📦 Без него Pages съедает `_app/` |
| [favicon.ico](../static/favicon.ico) | 📦 Иконка вкладки |
| `icons/` | 📦 `icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` |

## Инфраструктура

| Файл | Что это |
|---|---|
| [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) | ⚙️ Сборка и деплой на Pages. Определяет `BASE_PATH` по наличию `static/CNAME` |
| [.ai/README.md](./README.md) | 📄 Роутер этой документации |
| [.ai/catalog.md](./catalog.md) | 📄 Этот каталог |
| [.ai/conventions.md](./conventions.md) | 📄 Как вести схемы, задачи и коммиты |
| [.ai/tasks/README.md](./tasks/README.md) | 📋 Роутер задач |

---

## Счётчики

| Что | Сколько |
|---|---|
| Svelte-компонентов | 32 |
| JS-модулей (без `index.js`) | 14 |
| `index.js` (реэкспорты) | 45 |
| Схем `*.schema.json` | 46 (полные контракты) |
| CSS-файлов | 5 |
| Маршрутов | 6 |

Проверить расхождение:

```bash
find src -name '*.schema.json' | wc -l
```
