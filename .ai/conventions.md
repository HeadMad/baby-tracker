# Соглашения

Четыре вещи, которые агент обязан соблюдать. Нарушение любого пункта — повод не мержить.

Эталон архитектуры: <https://github.com/HeadMad/atomic-architecture>,
спецификации схем — в его папке `SCHEMA/`:
[components](https://github.com/HeadMad/atomic-architecture/blob/main/SCHEMA/svelte/components.md) ·
[state-modules](https://github.com/HeadMad/atomic-architecture/blob/main/SCHEMA/svelte/state-modules.md) ·
[pure-utilities](https://github.com/HeadMad/atomic-architecture/blob/main/SCHEMA/js/pure-utilities.md).

---

## 1. Схемы

Схема — не сопроводительный комментарий, а **полный контракт файла**. Правило проекта:
по одной схеме можно понять и восстановить исходник, не открывая код. Если для этого
приходится заглядывать в `.js` — схема недописана.

**Имя:** имя исходника с заменой расширения на `.schema.json`.

```
UiButton.svelte          → UiButton.schema.json
trackerState.svelte.js   → trackerState.svelte.schema.json
+layout.svelte           → +layout.schema.json
+layout.js               → +layout.js.schema.json
diary.js                 → diary.schema.json
```

`index.js` схемы не требует — он всегда реэкспорт.

### Три типа схем

| `type` | Для чего | Обязательные поля |
|---|---|---|
| `component` | `.svelte` — все компоненты и маршруты | `name`, `type`, `svelteVersion`, `description`, `props` |
| `utility` | `.js` — чистая логика без Svelte | `name`, `type`, `framework`, `description`, `functions` или `constants` |
| `state-utility` | `.svelte.js` — состояние на рунах | `name`, `type`, `svelteVersion`, `description`, `parameters`, `returns` |

### `component`

```json
{
  "name": "UiSegmented",
  "type": "component",
  "svelteVersion": 5,
  "description": "Сегментированный переключатель из 2–4 вариантов.",
  "imports": [{ "name": "UiIcon", "from": "../UiIcon/index.js" }],
  "props": [
    {
      "name": "value",
      "type": "string",
      "required": true,
      "isBindable": true,
      "description": "Выбранное значение. Требует $bindable."
    }
  ],
  "reads": ["options"],
  "writes": []
}
```

Поле пропса:

| Поле | Обязательное | Что значит |
|---|---|---|
| `name` | да | Имя пропса |
| `type` | да | `string`, `number`, `boolean`, `function`, `array`, `object`, `Snippet` |
| `required` | да | `true`, если **при деструктуризации нет значения по умолчанию**. Это механическое правило, а не «логически необходим»: сниппет `aside` без дефолта — `required: true` |
| `description` | — | Назначение. Не «что делает», а «зачем существует» |
| `defaultValue` | — | Значение по умолчанию. Только если это JSON-значение. Для функций и `$bindable(...)` не пишется — дефолт описывается словами в `description` |
| `isBindable` | — | Только при `$bindable()`. Если стоит — родитель обязан использовать `bind:` |
| `isEvent` | — | Только для обработчиков `on*` |
| `isSnippet` | — | Только для `Snippet` |
| `arguments` | — | При `isEvent` / `isSnippet`: [{ name, type, description }] |

### `utility` для модуля-пространства имён

Эталон предполагает «1 функция = 1 файл» с `export default`. В этом проекте модули
чистой логики — пространства имён с несколькими именованными экспортами (`Date` содержит
17 функций). Поэтому для них используется массив `functions`, где каждый элемент —
полный контракт в формате эталона: `name`, `description`, `parameters`, `returns`.

```json
{
  "name": "FormatModule",
  "type": "utility",
  "framework": "vanilla-js",
  "description": "Форматирование чисел и длительностей (ru-RU).",
  "imports": [],
  "functions": [
    {
      "name": "plural",
      "description": "Выбрать форму слова по числу.",
      "parameters": [
        { "name": "n", "type": "number", "description": "Число" },
        { "name": "one", "type": "string", "description": "Форма для 1" }
      ],
      "returns": { "type": "string", "description": "Подходящая форма" }
    }
  ],
  "constants": [
    { "name": "DB_KEY", "type": "string", "value": "baby_tracker_db_v1", "description": "Ключ базы" }
  ]
}
```

Поле параметра: `name`, `type`, `optional` (есть дефолт), `default`, `description`.

Для модуля с одной функцией используется плоский вид эталона — `parameters` + `returns`
на верхнем уровне, без `functions`.

### `state-utility`

```json
{
  "name": "createToastState",
  "type": "state-utility",
  "svelteVersion": 5,
  "description": "Очередь всплывающих подтверждений.",
  "parameters": [],
  "returns": {
    "type": "object",
    "properties": {
      "items": { "type": "array", "description": "Реактивный массив активных тостов" },
      "push": { "type": "function", "description": "Показать тост, вернуть id",
                "arguments": [{ "name": "message", "type": "string" }] }
    }
  },
  "sideEffects": ["setTimeout(2600) на каждый push"],
  "singleton": "./index.js → default"
}
```

В `returns.properties` перечисляется **каждый** член возвращаемого объекта, включая
геттеры — иначе по схеме не восстановить, что модуль вообще отдаёт наружу.

### Расширения сверх эталона

Эталон покрывает не всё, что нужно для восстановления файла. Поля ниже — наши, они
идут после полей эталона и не конфликтуют с ними:

| Поле | Где | Зачем |
|---|---|---|
| `imports` | все типы | Без списка зависимостей файл не восстановить |
| `reads` / `writes` | component | Какие члены состояния компонент читает и какие мутации вызывает |
| `rendered` | component | Корневая разметка одной строкой: что и из чего рендерится |
| `functions` | utility | Модуль-пространство имён вместо одной функции |
| `constants` | utility | Экспортируемые константы, справочники и их ключи |
| `sideEffects` | все | Таймеры, запись в хранилище, AudioContext |
| `singleton` | state-utility | Указание, что `index.js` отдаёт единственный экземпляр |
| `storage` | state-utility | Ключ и форма того, что модуль пишет в localStorage |

`framework` у `+layout.js` равен `sveltekit` — эталон допускает только `vanilla-js`,
но конфиг маршрутов не является чистой утилитой. Это единственное отступление от
перечисления значений поля.

### Проверка

```bash
# каждый .svelte и .js (кроме index.js) имеет схему
find src -type f \( -name '*.svelte' -o -name '*.js' \) | grep -v index.js | while read f; do
  d=$(dirname "$f"); n=$(basename "$f"); n="${n%.*}"
  [ -f "$d/$n.schema.json" ] || echo "нет схемы: $f"
done

# все схемы — валидный JSON с полями своего типа
python3 - <<'EOF'
import json, glob
REQ = {'component': ['name','type','svelteVersion','description','props'],
       'utility': ['name','type','framework','description'],
       'state-utility': ['name','type','svelteVersion','description','returns']}
for f in glob.glob('src/**/*.schema.json', recursive=True):
    s = json.load(open(f, encoding='utf-8'))
    for k in REQ[s['type']]:
        if k not in s: print(f'{f}: нет {k}')
EOF

# пропсы в схеме совпадают с $props() в исходнике
# (скрипт сверки — в задаче R-002, раздел «Итог»)
```

---

## 2. Каталог

[catalog.md](./catalog.md) — единственный индекс проекта. Обновляется **в том же коммите**,
что и изменение файлов.

| Что произошло | Что сделать с каталогом |
|---|---|
| Создан контейнер | Добавить строку с описанием и ссылкой на схему |
| Создан файл в существующем контейнере | Дописать в строку контейнера |
| Файл переименован | Поправить ссылку |
| Файл удалён | Удалить строку целиком |
| Изменился набор пропсов | Обновить схему обязательно, каталог — если менялась таблица пропсов |
| Появился новый слой или папка | Добавить раздел и строку в оглавление |

Проверка битых ссылок:

```bash
python3 - <<'EOF'
import re, os, glob
for md in glob.glob('.ai/**/*.md', recursive=True) + ['AGENT.md','README.md']:
    for m in re.finditer(r'\]\(([^)]+)\)', open(md, encoding='utf-8').read()):
        l = m.group(1)
        if l.startswith(('http','#','mailto')): continue
        t = os.path.normpath(os.path.join(os.path.dirname(md), l.split('#')[0]))
        if not os.path.exists(t): print(f'{md}: битая ссылка → {l}')
EOF
```

---

## 3. Задачи

Файловый роутинг: **статус — это папка**. Задача существует ровно в одном месте.

```
.ai/tasks/
├── backlog/<тип>/   предстоит
├── active/<тип>/    в работе
└── done/<тип>/      выполнено
```

Типы и префиксы идентификаторов:

| Папка | Префикс | Что это |
|---|---|---|
| `feature/` | `F-` | Новая функциональность |
| `bug/` | `B-` | Поведение расходится с ожидаемым |
| `refactor/` | `R-` | Перестройка без изменения поведения |
| `docs/` | `D-` | Документация, схемы, комментарии |
| `infra/` | `I-` | Сборка, деплой, CI, зависимости |

**Имя файла:** `{ID}-{короткий-слаг}.md` — латиницей, через дефис.

**Правила:**

- Один файл — одна задача. Не сливать «заодно поправлю».
- Взял в работу → `git mv` в `active/<тип>/`. Закончил → `git mv` в `done/<тип>/`.
  Перенос файла, а не правка поля `status`. Поле в шапке должно совпадать с папкой.
- В `active/` держать одну-две задачи. Больше — значит ничего не доводится до конца.
- Закрывая задачу, дописать `## Итог`: что реально сделано, чем проверено, хеши коммитов.
  Расхождение с критериями готовности — это не «сделано», а «сделано частично».
- Задача без критериев готовности — это заметка, а не задача.

Проверка целостности:

```bash
grep -rl "^status: backlog" .ai/tasks/active .ai/tasks/done
grep -rl "^status: active"  .ai/tasks/backlog .ai/tasks/done
grep -rl "^status: done"    .ai/tasks/backlog .ai/tasks/active
```

Три команды должны молчать.

---

## 4. Коммиты

Уже действует: [Conventional Commits](https://www.conventionalcommits.org/).

```
тип(область): краткое описание в императиве
```

Типы: `feat`, `fix`, `refactor`, `docs`, `chore`, `perf`, `test`, `ci`.

**Правило проекта:** коммит ссылается на задачу футером `Task: F-001` — так changelog
собирается по задачам, а не по файлам.

```
feat(diary): отчёт для педиатра в буфер обмена

Task: F-007
```

Автоматизация релизов пока не сделана —
задача [I-003](./tasks/backlog/infra/I-003-soglashenie-o-kommitah-i-relizah.md).
