<script>
	/**
	 * NotesCard — заметки мамы.
	 *
	 * Сначала то, что уже записано, ниже — действие: список читается сверху вниз,
	 * а кнопка «Создать» всегда на своём месте, сколько бы заметок ни было.
	 *
	 * В списке видна только первая строка: по ленте длинных абзацев глазами не
	 * пробежать. Нажал — заметка раскрывается аккордеоном, и открыта всегда
	 * одна: иначе экран снова превращается в простыню, ради которой и делали
	 * превью.
	 *
	 * Новая заметка пишется в нижней шторке: поле не дёргает список, а «Отменить»
	 * и «Сохранить» стоят в одну строку — как в диалоге, а не колонкой.
	 *
	 * Заметки не привязаны к событию — это отдельная лента, поэтому карточка
	 * живёт своей жизнью и в дневник ничего не пишет.
	 */
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtDateHuman, eventDay, todayStr } from '$lib/js/Date/index.js';
	import { moduleInfo } from '$lib/js/Modules/index.js';
	import { slide } from 'svelte/transition';

	let { title = 'Заметки', cardId = '' } = $props();

	/** id раскрытой заметки; null — все свёрнуты */
	let openId = $state(null);

	/** открыта ли шторка; editingId — что правим, null — новая заметка */
	let sheetOpen = $state(false);
	let editingId = $state(null);
	let draft = $state('');

	const notes = $derived(
		[...trackerState.db.notes].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 20)
	);

	/** Первая строка — то, что видно в списке */
	const firstLine = (text) => String(text || '').split('\n')[0].trim();

	const dayLabel = (iso) => {
		const day = eventDay(iso);
		return day === todayStr() ? 'Сегодня' : fmtDateHuman(day);
	};

	function toggleNote(id) {
		openId = openId === id ? null : id;
	}

	function openCreate() {
		editingId = null;
		draft = '';
		sheetOpen = true;
	}

	function openEdit(note) {
		editingId = note.id;
		draft = note.text;
		sheetOpen = true;
	}

	/** Закрыть шторку и забыть недописанное — один и тот же жест для «Отменить» и фона */
	function reset() {
		sheetOpen = false;
		editingId = null;
		draft = '';
	}

	function save() {
		const text = draft.trim();
		if (!text) return;
		if (editingId) {
			trackerState.updateNote(editingId, text);
			toastState.push('Заметка обновлена', 'ok');
		} else {
			const id = trackerState.addNote(text);
			/* Заметка уже в дневнике — пять секунд, чтобы убрать случайную */
			toastState.pushUndo('Заметка сохранена', () => trackerState.removeNote(id));
		}
		reset();
	}

	function remove(note) {
		trackerState.removeNote(note.id);
		if (openId === note.id) openId = null;
		if (editingId === note.id) reset();
		toastState.push('Заметка удалена', 'info');
	}

	/** Курсор сразу в поле: шторку открывают, чтобы писать, а не чтобы посмотреть */
	function focusOnMount(node) {
		requestAnimationFrame(() => node.focus());
	}
</script>

<UiCard {title} icon="note" collapsible {cardId} info={moduleInfo('notes')}>
	{#if notes.length}
		<ul class="notes">
			{#each notes as note (note.id)}
				<li class="note" class:open={openId === note.id}>
					<button
						class="note-row"
						onclick={() => toggleNote(note.id)}
						aria-expanded={openId === note.id}
						type="button"
					>
						<span class="note-preview">{firstLine(note.text)}</span>
						<span class="note-day">{dayLabel(note.time)}</span>
						<span class="note-caret"><UiIcon name="chevronDown" size={16} /></span>
					</button>

					{#if openId === note.id}
						<div class="note-body" transition:slide={{ duration: 180 }}>
							<p class="note-text">{note.text}</p>
							<div class="note-tools">
								<button onclick={() => openEdit(note)} aria-label="Редактировать заметку" type="button">
									<UiIcon name="edit" size={16} />
									Редактировать
								</button>
								<button
									class="del"
									onclick={() => remove(note)}
									aria-label="Удалить заметку"
									type="button"
								>
									<UiIcon name="trash" size={16} />
									Удалить
								</button>
							</div>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="empty muted">Заметок пока нет — первая появится здесь после сохранения.</p>
	{/if}

	<UiButton variant="soft" icon="plus" block onclick={openCreate}>Создать</UiButton>
</UiCard>

<UiSheet
	bind:open={sheetOpen}
	title={editingId ? 'Редактировать заметку' : 'Новая заметка'}
	onclose={reset}
>
	<textarea
		class="input sheet-input"
		bind:value={draft}
		rows="4"
		maxlength="2000"
		placeholder="Реакция, совет врача, наблюдение…"
		use:focusOnMount
	></textarea>
	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={reset}>Отменить</UiButton>
		<UiButton variant="primary" block icon="check" onclick={save} disabled={!draft.trim()}>
			Сохранить
		</UiButton>
	</div>
</UiSheet>

<style>
	.notes {
		list-style: none;
		margin: 0 0 var(--sp-5);
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.note {
		border: 1px solid var(--border);
		border-radius: var(--r-md);
		background: var(--card2);
		overflow: hidden;
	}
	/* раскрытая — утопленная подложка: видно, что она перестала быть строкой списка */
	.note.open {
		background: var(--bg);
	}
	.note-row {
		width: 100%;
		/* строка списка — под палец, а не под курсор: 44px из токенов */
		min-height: var(--tap-sm);
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		padding: var(--sp-4) var(--sp-5);
		background: transparent;
		border: none;
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.note-preview {
		flex: 1;
		min-width: 0;
		font-size: var(--fs-md);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.note-day {
		font-size: var(--fs-xs);
		color: var(--dim);
		flex-shrink: 0;
	}
	.note-caret {
		display: grid;
		place-items: center;
		color: var(--dim);
		flex-shrink: 0;
		transition: transform var(--dur-base) var(--ease);
	}
	.note.open .note-caret {
		transform: rotate(180deg);
	}
	.note-body {
		padding: var(--sp-4) var(--sp-5) var(--sp-5);
		border-top: 1px solid var(--border);
	}
	.note-text {
		margin: 0 0 var(--sp-4);
		font-size: var(--fs-md);
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.note-tools {
		display: flex;
		gap: var(--sp-6);
	}
	.note-tools button {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 32px;
		padding: 0;
		background: transparent;
		border: none;
		color: var(--dim);
		font-size: var(--fs-sm);
		cursor: pointer;
	}
	.note-tools .del {
		color: var(--danger);
	}
	.empty {
		padding: var(--sp-4) 0 var(--sp-5);
	}
	.sheet-input {
		width: 100%;
		padding: var(--sp-5) var(--sp-6);
		line-height: 1.45;
		resize: vertical;
	}
	/* «Отменить» и «Сохранить» — в одну строку: шторка низкая, колонка кнопок
	   заставила бы листать её ради двух нажатий */
	.sheet-actions {
		display: flex;
		gap: var(--sp-4);
		margin-top: var(--sp-5);
	}
</style>
