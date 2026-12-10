<script>
	/**
	 * DiaryRow — строка ленты дневника с меню действий.
	 *
	 * Справа вертикальные три точки: примечание к записи (шторка с textarea, текст
	 * показывается мелким шрифтом под событием), редактирование (время и те поля,
	 * что есть у коллекции) и удаление через подтверждение.
	 *
	 * Данные не считает: событие приходит готовым из js/Diary, правки уходят в
	 * trackerState.updateRecord / removeRecord по имени коллекции.
	 */
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import UiMenu from '$lib/svelte/ui/UiMenu/index.js';
	import UiSheet from '$lib/svelte/ui/UiSheet/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';

	/** @type {{ event: object }} */
	let { event } = $props();

	/* Запись берём из стора по collection+id, а не из снимка ленты:
	   так после правки или смены заметки строка перерисовывается сразу. */
	const rec = $derived(trackerState.findRecord(event.collection, event.id));

	let menuOpen = $state(false);
	let noteOpen = $state(false);
	let noteDraft = $state('');
	let editOpen = $state(false);
	let confirmOpen = $state(false);

	/** Черновик правки: только те поля, что реально есть у записи */
	let draft = $state({});

	const isBottle = $derived(rec?.mode === 'bottle');
	const hasEnd = $derived(rec ? 'end' in rec : false);
	const timeKey = $derived(rec && 'start' in rec ? 'start' : 'time');

	const local = (iso) => {
		if (!iso) return '';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		const p = (n) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
	};

	const toIso = (value) => {
		const d = new Date(value);
		return Number.isNaN(d.getTime()) ? null : d.toISOString();
	};

	function openNote() {
		noteDraft = rec?.note || '';
		noteOpen = true;
	}

	function saveNote() {
		if (!rec) return;
		trackerState.updateRecord(event.collection, event.id, { note: noteDraft.trim() });
		noteOpen = false;
		toastState.push(noteDraft.trim() ? 'Примечание сохранено' : 'Примечание удалено', 'ok');
	}

	function openEdit() {
		if (!rec) return;
		const next = { [timeKey]: local(rec[timeKey]) };
		if (hasEnd && rec.end) next.end = local(rec.end);
		if (isBottle) next.volume = rec.volume ?? 0;
		if ('text' in rec) next.text = rec.text || '';
		if ('products' in rec) next.products = rec.products || '';
		draft = next;
		editOpen = true;
	}

	function saveEdit() {
		if (!rec) return;
		const patch = {};
		const startIso = toIso(draft[timeKey]);
		if (startIso) patch[timeKey] = startIso;
		if (hasEnd && draft.end) {
			const endIso = toIso(draft.end);
			if (endIso) patch.end = endIso;
		}
		if (isBottle) patch.volume = Math.max(0, Math.round(Number(draft.volume) || 0));
		if ('text' in rec) patch.text = String(draft.text ?? '').trim();
		if ('products' in rec) patch.products = String(draft.products ?? '').trim();
		trackerState.updateRecord(event.collection, event.id, patch);
		editOpen = false;
		toastState.push('Запись обновлена', 'ok');
	}

	function remove() {
		if (!rec) return;
		trackerState.removeRecord(event.collection, event.id);
		confirmOpen = false;
		toastState.push('Запись удалена', 'ok');
	}
</script>

<li>
	<span class="ic tone-{event.tone}"><UiIcon name={event.icon} size={16} /></span>

	<div class="body">
		<div class="head">
			<strong>{event.title}</strong>
			<span class="muted mono">{event.time}</span>
		</div>
		{#if event.detail}<span class="detail muted">{event.detail}</span>{/if}
		{#if rec?.note}<span class="note">{rec.note}</span>{/if}
	</div>

	{#if rec}
		<UiMenu bind:open={menuOpen} items={[
			{ label: rec.note ? 'Примечание: изменить' : 'Примечание', icon: 'note', onclick: openNote },
			{ label: 'Редактировать', icon: 'edit', onclick: openEdit },
			{ label: 'Удалить', icon: 'trash', danger: true, onclick: () => (confirmOpen = true) }
		]} align="end">
			{#snippet trigger({ toggle })}
				<button class="dots" onclick={toggle} aria-label="Действия с записью" aria-haspopup="menu" aria-expanded={menuOpen}>
					<UiIcon name="moreVertical" size={18} />
				</button>
			{/snippet}
		</UiMenu>
	{/if}
</li>

<UiSheet bind:open={noteOpen} title="Примечание к записи" description={event.title}>
	<textarea
		class="input sheet-note"
		bind:value={noteDraft}
		rows="4"
		maxlength="1000"
		placeholder="Что заметили: реакция, самочувствие, детали…"
	></textarea>
	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (noteOpen = false)}>Отменить</UiButton>
		<UiButton variant="primary" block icon="check" onclick={saveNote} disabled={noteDraft === (rec?.note || '')}>
			Сохранить
		</UiButton>
	</div>
</UiSheet>

<UiSheet bind:open={editOpen} title="Редактировать запись" description={event.title}>
	<label class="row">
		<span class="lbl">{timeKey === 'start' ? 'Начало' : 'Время'}</span>
		<input class="input" type="datetime-local" bind:value={draft[timeKey]} />
	</label>

	{#if hasEnd && rec?.end}
		<label class="row">
			<span class="lbl">Окончание</span>
			<input class="input" type="datetime-local" bind:value={draft.end} />
		</label>
	{/if}

	{#if isBottle}
		<label class="row">
			<span class="lbl">Объём, мл</span>
			<input class="input" type="number" min="0" max="500" step="10" bind:value={draft.volume} />
		</label>
	{/if}

	{#if 'text' in (rec || {})}
		<label class="row">
			<span class="lbl">Текст</span>
			<textarea class="input" rows="3" maxlength="2000" bind:value={draft.text}></textarea>
		</label>
	{/if}

	{#if 'products' in (rec || {})}
		<label class="row">
			<span class="lbl">Продукты</span>
			<input class="input" type="text" maxlength="200" bind:value={draft.products} />
		</label>
	{/if}

	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (editOpen = false)}>Отменить</UiButton>
		<UiButton variant="primary" block icon="check" onclick={saveEdit}>Сохранить</UiButton>
	</div>
</UiSheet>

<UiSheet bind:open={confirmOpen} title="Удалить запись?" description="Действие необратимо">
	<p class="confirm-txt">
		{event.title}{event.detail ? ` — ${event.detail}` : ''} · {event.time}
	</p>
	<div class="sheet-actions">
		<UiButton variant="ghost" block onclick={() => (confirmOpen = false)}>Отменить</UiButton>
		<UiButton variant="danger" block icon="trash" onclick={remove}>Удалить</UiButton>
	</div>
</UiSheet>

<style>
	li {
		display: flex;
		gap: var(--sp-5);
		padding: var(--sp-5) 0;
		border-top: 1px solid var(--border);
	}
	li:first-child {
		border-top: none;
		padding-top: 0;
	}
	.ic {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		flex-shrink: 0;
	}
	.body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--sp-4);
	}
	.head strong {
		font-size: var(--fs-md);
		font-weight: 600;
	}
	.detail {
		line-height: 1.45;
		overflow-wrap: anywhere;
	}
	/* примечание — мельче описания: это сноска к записи, а не её данные */
	.note {
		font-size: var(--fs-xs);
		line-height: 1.4;
		color: var(--dim);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		padding-left: var(--sp-3);
		border-left: 2px solid var(--border);
		margin-top: 2px;
	}
	.dots {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
		border-radius: var(--r-sm);
		display: grid;
		place-items: center;
		background: transparent;
		border: none;
		color: var(--dim);
		cursor: pointer;
	}
	.dots:active {
		background: var(--card2);
	}
	.tone-lav {
		color: var(--lav);
	}
	.tone-accent {
		color: var(--accent);
	}
	.tone-mint {
		color: var(--mint);
	}
	.tone-danger {
		color: var(--danger);
	}
	.tone-info {
		color: var(--info);
	}
	.tone-dim {
		color: var(--dim);
	}
	.row {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		margin-bottom: var(--sp-5);
	}
	.lbl {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
	}
	.sheet-note {
		width: 100%;
		resize: vertical;
		line-height: 1.45;
	}
	.sheet-actions {
		display: flex;
		gap: var(--sp-4);
		margin-top: var(--sp-5);
	}
	.confirm-txt {
		margin: 0;
		font-size: var(--fs-md);
		line-height: 1.45;
		overflow-wrap: anywhere;
	}
</style>
