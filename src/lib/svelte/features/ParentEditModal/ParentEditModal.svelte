<script>
	/**
	 * ParentEditModal — профиль взрослого.
	 *
	 * Имя, статус и аватарка. Статус — свободный текст, а не список: «Мама», «Папа»,
	 * «Бабушка», «Няня», «Крёстная» — перечислением всё равно не угадать. Пустой
	 * статус — нормальное состояние: под именем в шапке просто ничего не подписывается.
	 * Прав статус не даёт, это подпись.
	 */
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import AvatarPicker from '../AvatarPicker/index.js';
	import { trackerState, uiState, toastState } from '$lib/svelte/state/index.js';

	let { onclose = null } = $props();

	const editingId = $derived(uiState.editingId);
	const existing = $derived(editingId ? trackerState.parents.find((p) => p.id === editingId) : null);
	const isNew = $derived(!existing);

	let name = $state('');
	let status = $state('');
	let avatar = $state('');
	let touched = $state(false);

	$effect(() => {
		if (touched) return;
		name = existing?.name ?? '';
		status = existing?.status ?? '';
		avatar = existing?.avatar ?? '';
	});

	const canDelete = $derived(existing && trackerState.parents.length > 1);

	function save() {
		if (!name.trim()) {
			toastState.push('Введите имя', 'warn');
			return;
		}
		if (existing) {
			trackerState.updateParent(existing.id, { name, status, avatar });
			toastState.push('Профиль обновлён', 'ok');
		} else {
			const id = trackerState.addParent({ name, status, avatar });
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
	description={isNew ? 'Кто ещё будет вести записи — папа, бабушка, няня' : 'Имя, статус и аватарка'}
	onclose={close}
>
	<AvatarPicker bind:avatar icon="mom" tone="mint" />

	<UiField label="Имя" bind:value={name} placeholder="Имя" maxlength={40} />
	<UiField
		label="Статус"
		bind:value={status}
		placeholder="Мама, папа, бабушка, няня"
		maxlength={24}
		hint="Подпись под именем в шапке. Можно оставить пустым"
	/>

	{#snippet footer()}
		{#if canDelete}
			<UiButton variant="ghost" icon="trash" onclick={remove}>Удалить</UiButton>
		{/if}
		<UiButton variant="primary" icon="check" onclick={save}>Сохранить</UiButton>
	{/snippet}
</UiModal>
