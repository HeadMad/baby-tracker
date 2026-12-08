<script>
	/**
	 * ParentEditModal — профиль родителя.
	 *
	 * Имя, аватарка и роль: мама, папа, бабушка, дедушка, няня, родственник.
	 * Роль не влияет на права — только на подпись в шапке. Так «мама» перестала
	 * быть единственным сценарием.
	 */
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiSelect from '$lib/svelte/ui/UiSelect/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import { trackerState, uiState, toastState } from '$lib/svelte/state/index.js';
	import { AVATARS, ROLES } from '$lib/js/Db/index.js';

	let { onclose = null } = $props();

	const editingId = $derived(uiState.editingId);
	const existing = $derived(editingId ? trackerState.parents.find((p) => p.id === editingId) : null);
	const isNew = $derived(!existing);

	let name = $state('');
	let role = $state('mom');
	let avatar = $state('👩');
	let touched = $state(false);

	$effect(() => {
		if (touched) return;
		name = existing?.name ?? '';
		role = existing?.role ?? 'mom';
		avatar = existing?.avatar || '👩';
	});

	const roleOptions = Object.entries(ROLES).map(([value, meta]) => ({ value, label: meta.label }));
	const canDelete = $derived(existing && trackerState.parents.length > 1);

	function save() {
		if (!name.trim()) {
			toastState.push('Введите имя', 'warn');
			return;
		}
		if (existing) {
			trackerState.updateParent(existing.id, { name, role, avatar });
			toastState.push('Профиль обновлён', 'ok');
		} else {
			const id = trackerState.addParent({ name, role, avatar });
			trackerState.setActiveParent(id);
			toastState.push(`Добавлен ${name.trim()}`, 'ok');
		}
		close();
	}

	function remove() {
		if (!existing) return;
		if (typeof confirm === 'function' && !confirm(`Удалить профиль «${existing.name}»?`)) return;
		const ok = trackerState.removeParent(existing.id);
		toastState.push(ok ? 'Профиль удалён' : 'Нельзя удалить последнего', ok ? 'info' : 'warn');
		if (ok) close();
	}

	function close() {
		onclose?.();
		uiState.close();
	}
</script>

<UiModal
	open={true}
	title={isNew ? 'Новый родитель' : 'Профиль родителя'}
	description={isNew ? 'Кто ещё будет вести записи — папа, бабушка, няня' : 'Имя, роль и аватарка'}
	onclose={close}
>
	<UiField label="Имя" bind:value={name} placeholder="Имя" maxlength={40} />
	<UiSelect label="Роль" bind:value={role} options={roleOptions} hint="Влияет только на подпись" />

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
