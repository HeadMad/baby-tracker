<script>
	/**
	 * ParentEditModal — профиль владельца устройства.
	 *
	 * Взрослый в приложении один, поэтому модалка умеет только редактировать: ни «добавить»,
	 * ни «удалить» здесь нет — второй профиль создавать некуда, а без единственного родителя
	 * приложение остаётся без владельца записей.
	 *
	 * Имя, статус и аватарка. Статус — свободный текст, а не список: «Мама», «Папа», «Бабушка»,
	 * «Няня» — перечислением всё равно не угадать. Пустой статус — нормальное состояние:
	 * под именем в шапке просто ничего не подписывается.
	 */
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import AvatarPicker from '../AvatarPicker/index.js';
	import { trackerState, uiState, toastState } from '$lib/svelte/state/index.js';

	let { onclose = null } = $props();

	const parent = $derived(trackerState.parent);

	let name = $state('');
	let status = $state('');
	let avatar = $state('');

	/* Поля заполняются от профиля и дальше живут сами: зависимость только от parent,
	   поэтому ввод не затирается, пока модалка открыта */
	$effect(() => {
		name = parent?.name ?? '';
		status = parent?.status ?? '';
		avatar = parent?.avatar ?? '';
	});

	function save() {
		if (!name.trim()) {
			toastState.push('Введите имя', 'warn');
			return;
		}
		trackerState.updateParent({ name, status, avatar });
		toastState.push('Профиль обновлён', 'ok');
		close();
	}

	function close() {
		onclose?.();
		uiState.close();
	}
</script>

<UiModal
	open={true}
	title="Профиль"
	description="Имя, статус и аватарка — подпись в шапке"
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
		<UiButton variant="primary" icon="check" onclick={save}>Сохранить</UiButton>
	{/snippet}
</UiModal>
