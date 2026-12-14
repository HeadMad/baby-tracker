<script>
	/**
	 * ModuleBuilderPage — конструктор нового модуля блока (дети или родители).
	 *
	 * Отдельная страница, а не модалка: собирать модуль — это несколько решений подряд
	 * (вид, название, помощь, иконка), и в шторке поверх списка они теряются. Здесь же сверху
	 * видно, что получается: карточка-превью стоит первой и меняется на каждом шаге.
	 *
	 * Порядок блоков повторяет порядок вопросов: сначала «как это будет выглядеть», потом
	 * «что это за модуль», потом «как он называется и что писать под ?». Тип модуля — это
	 * вид из `MODULE_KINDS`, а не тип реестра: вид выбирает шаблон, тип приезжает вместе с ним,
	 * и поля настроек берутся оттуда же, откуда их берёт спойлер в списке модулей.
	 *
	 * Сохранение идёт через `trackerState`: модуль создаётся с настройками типа, а затем
	 * черновик накладывается сверху. Пустые строки не пишем — в настройках останется значение
	 * по умолчанию, и «помощь» без текста не превратится в пустое описание.
	 */
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import ModuleFields from '$lib/svelte/features/ModuleFields/index.js';
	import ModulePreview from '$lib/svelte/features/ModulePreview/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiRadio from '$lib/svelte/ui/UiRadio/index.js';
	import UiSection from '$lib/svelte/ui/UiSection/index.js';
	import { BLOCKS, MODULE_KINDS, builderFields, kindOf } from '$lib/js/Modules/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';

	let { block = 'child' } = $props();

	const blockMeta = $derived(BLOCKS[block] ?? BLOCKS.child);
	const route = $derived(block === 'parent' ? 'parents' : 'children');

	/* Какой вид собираем. «Напоминание» по умолчанию: его карточка уже есть, собрать можно сразу */
	let kind = $state('reminder');
	const view = $derived(kindOf(kind));
	const fields = $derived(builderFields(kind));
	const kindOptions = $derived(MODULE_KINDS.map((k) => ({ value: k.id, label: k.label })));

	/** Черновик настроек: значения по умолчанию из схемы вида (`builderFields`) плюс правки родителя */
	let draft = $state(defaultsOf('reminder'));

	function defaultsOf(id) {
		const out = {};
		for (const field of builderFields(id)) out[field.key] = field.default;
		/* Название приходит только от родителя: «Напоминания» по умолчанию — это имя типа,
		   а не имя модуля, и в списке настроек по нему модуль не отличить от типового */
		out.title = '';
		return out;
	}

	/** Смена вида — это другой тип, а значит и другой набор полей: черновик начинается заново */
	function pickKind(id) {
		if (id === kind) return;
		kind = id;
		draft = defaultsOf(id);
	}

	function patch(key, value) {
		draft = { ...draft, [key]: value };
	}

	const named = $derived(!!String(draft.title || '').trim());
	const canCreate = $derived(named && view.available);

	function create() {
		if (!canCreate) return;
		const id = trackerState.addModule(block, view.type);
		if (!id) return;
		const settings = {};
		for (const [key, value] of Object.entries(draft)) {
			if (typeof value === 'string') {
				if (!value.trim()) continue;
				settings[key] = value.trim();
				continue;
			}
			settings[key] = value;
		}
		trackerState.setModuleSettings(id, settings);
		goto(`${base}/settings/${route}/`);
	}

	/** Назад и после создания — в тот же список модулей: конструктор вырос из него */
	function back() {
		goto(`${base}/settings/${route}/`);
	}
</script>

<AppHeader title="Новый модуль" subtitle={blockMeta.label} {back} />

<div class="page-enter">
	<p class="lead muted">
		Модуль собирается здесь и появляется в блоке «{blockMeta.label}» — там его можно включить,
		выключить, настроить и переставить.
	</p>

	<UiSection title="Превью">
		<ModulePreview {kind} values={draft} />
	</UiSection>

	<UiSection title="Тип модуля">
		<UiRadio
			value={kind}
			options={kindOptions}
			hint={view.hint}
			name="module-kind"
			onChange={pickKind}
		/>
	</UiSection>

	<UiSection title="Название и помощь">
		<ModuleFields {fields} values={draft} onchange={patch} />
	</UiSection>

	<div class="actions">
		<UiButton variant="primary" icon="plus" block disabled={!canCreate} onclick={create}>
			Создать модуль
		</UiButton>
		{#if !view.available}
			<p class="hint muted">
				Карточки таймера пока нет — собранный модуль негде было бы показать. Превью выше
				показывает, как он будет выглядеть, когда карточка появится.
			</p>
		{:else if !named}
			<p class="hint muted">Без названия модуль не создать: по нему его ищут в списке настроек.</p>
		{/if}
	</div>
</div>

<style>
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-5);
		padding-top: var(--sp-4);
		padding-bottom: var(--sp-16);
	}
	.lead {
		font-size: var(--fs-md);
		line-height: var(--lh-relaxed);
		margin: 0;
	}
	/* Кнопка и её причина стоят вместе: подсказка объясняет именно эту кнопку, а не страницу */
	.actions {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.hint {
		font-size: var(--fs-xs);
		line-height: var(--lh-relaxed);
		margin: 0 var(--sp-2);
	}
</style>
