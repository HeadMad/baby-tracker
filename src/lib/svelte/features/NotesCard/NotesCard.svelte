<script>
	import UiCard from '$lib/svelte/ui/UiCard/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, toastState } from '$lib/svelte/state/index.js';
	import { fmtDateHuman, eventDay, todayStr } from '$lib/js/Date/index.js';

	let { title = 'Заметки', onSettings = null } = $props();

	let text = $state('');
	let editingId = $state(null);

	const notes = $derived(
		[...trackerState.db.notes].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 20)
	);

	function save() {
		if (!text.trim()) return;
		if (editingId) {
			trackerState.updateNote(editingId, text);
			editingId = null;
			toastState.push('Заметка обновлена', 'ok');
		} else {
			trackerState.addNote(text);
			toastState.push('Заметка сохранена', 'ok');
		}
		text = '';
	}

	function edit(note) {
		editingId = note.id;
		text = note.text;
	}

	function remove(note) {
		trackerState.removeNote(note.id);
		if (editingId === note.id) {
			editingId = null;
			text = '';
		}
		toastState.push('Заметка удалена', 'info');
	}

	const dayLabel = (iso) => {
		const day = eventDay(iso);
		return day === todayStr() ? 'Сегодня' : fmtDateHuman(day);
	};
</script>

<UiCard title={title} icon="note" {onSettings}>
	<textarea
		class="input note-input"
		bind:value={text}
		rows="3"
		placeholder="Что важно запомнить: реакция, совет врача, наблюдение…"
	></textarea>
	<div class="note-actions">
		<UiButton variant="primary" icon="check" block small onclick={save} disabled={!text.trim()}>
			{editingId ? 'Обновить' : 'Сохранить заметку'}
		</UiButton>
		{#if editingId}
			<UiButton
				variant="ghost"
				small
				block
				onclick={() => {
					editingId = null;
					text = '';
				}}>Отмена</UiButton
			>
		{/if}
	</div>

	{#if notes.length}
		<ul class="notes">
			{#each notes as note (note.id)}
				<li class="note">
					<div class="note-head">
						<span class="note-day">{dayLabel(note.time)}</span>
						<div class="note-tools">
							<button onclick={() => edit(note)} aria-label="Редактировать">
								<UiIcon name="edit" size={15} />
							</button>
							<button onclick={() => remove(note)} aria-label="Удалить">
								<UiIcon name="trash" size={15} />
							</button>
						</div>
					</div>
					<p class="note-text">{note.text}</p>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">Заметок пока нет.</p>
	{/if}
</UiCard>

<style>
	.note-input {
		padding: var(--sp-5) var(--sp-6);
		resize: vertical;
		line-height: 1.45;
		margin-bottom: var(--sp-5);
	}
	.note-actions {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	.notes {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
		margin-top: var(--sp-6);
	}
	.note {
		padding: var(--sp-5) var(--sp-6);
		border-radius: var(--r-md);
		background: var(--card2);
		border: 1px solid var(--border);
	}
	.note-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--sp-2);
	}
	.note-day {
		font-size: var(--fs-xs);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		color: var(--dim);
	}
	.note-tools {
		display: flex;
		gap: var(--sp-2);
	}
	.note-tools button {
		width: 32px;
		height: 32px;
		display: grid;
		place-items: center;
		border-radius: var(--r-sm);
		color: var(--dim);
	}
	.note-text {
		font-size: var(--fs-md);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
