<script>
	/**
	 * ChildEditModal — профиль ребёнка.
	 *
	 * Одна форма на два действия: редактирование существующего и добавление
	 * нового. Имя, дата рождения (из неё считается возраст) и аватарка —
	 * она же заменяет иконку в шапке.
	 */
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import { trackerState, uiState, toastState } from '$lib/svelte/state/index.js';
	import { AVATARS } from '$lib/js/Db/index.js';

	let { onclose = null } = $props();

	const editingId = $derived(uiState.editingId);
	const existing = $derived(editingId ? trackerState.children.find((c) => c.id === editingId) : null);
	const isNew = $derived(!existing);

	let name = $state('');
	let birthDate = $state('');
	let avatar = $state(AVATARS[0]);
	let touched = $state(false);

	// подхватываем значения при открытии конкретного профиля
	$effect(() => {
		if (touched) return;
		name = existing?.name ?? '';
		birthDate = existing?.birthDate ?? '';
		avatar = existing?.avatar || AVATARS[0];
	});

	const canDelete = $derived(existing && trackerState.children.length > 1);

	function save() {
		if (!name.trim()) {
			toastState.push('Введите имя', 'warn');
			return;
		}
		if (existing) {
			trackerState.updateChild(existing.id, { name, birthDate, avatar });
			toastState.push('Профиль обновлён', 'ok');
		} else {
			const id = trackerState.addChild({ name, birthDate, avatar });
			trackerState.setActiveChild(id);
			toastState.push(`Добавлен ${name.trim()}`, 'ok');
		}
		close();
	}

	function remove() {
		if (!existing) return;
		if (typeof confirm === 'function' && !confirm(`Удалить профиль «${existing.name}» со всеми записями?`)) return;
		const ok = trackerState.removeChild(existing.id);
		toastState.push(ok ? 'Профиль удалён' : 'Нельзя удалить единственного ребёнка', ok ? 'info' : 'warn');
		if (ok) close();
	}

	function close() {
		onclose?.();
		uiState.close();
	}
</script>

<UiModal
	open={true}
	title={isNew ? 'Новый ребёнок' : 'Профиль ребёнка'}
	description={isNew ? 'Имя и дата рождения нужны для возраста и дневника' : 'Измените имя, дату рождения или аватарку'}
	onclose={close}
>
	<UiField label="Имя" bind:value={name} placeholder="Малыш" maxlength={40} />
	<UiField
		label="Дата рождения"
		type="date"
		bind:value={birthDate}
		max={new Date().toISOString().slice(0, 10)}
		hint="Возраст считается автоматически"
	/>

	<div class="picker">
		<span class="lbl">Аватарка</span>
		<div class="grid">
			{#each AVATARS as a (a)}
				<button class="av" class:on={avatar === a} onclick={() => { avatar = a; touched = true; }} aria-label={a}>
					<UiAvatar {avatar} size={36} tone="neutral" />
				</button>
			{/each}
		</div>
	</div>

	{#snippet footer()}
		{#if canDelete}
			<UiButton variant="ghost" icon="trash" onclick={remove}>Удалить</UiButton>
		{/if}
		<UiButton variant="primary" icon="check" onclick={save}>Сохранить</UiButton>
	{/snippet}
</UiModal>

<style>
	.picker {
		margin-bottom: var(--sp-6);
	}
	.lbl {
		display: block;
		font-size: var(--fs-sm);
		color: var(--dim);
		font-weight: 600;
		margin-bottom: var(--sp-3);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: var(--sp-3);
	}
	.av {
		border: 2px solid transparent;
		background: transparent;
		border-radius: 50%;
		padding: 2px;
		cursor: pointer;
		display: grid;
		place-items: center;
	}
	.av.on {
		border-color: var(--accent);
	}
</style>
