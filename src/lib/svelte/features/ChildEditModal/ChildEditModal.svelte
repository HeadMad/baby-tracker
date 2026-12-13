<script>
	/**
	 * ChildEditModal — профиль ребёнка.
	 *
	 * Одна форма на два действия: редактирование и добавление. Имя, дата рождения
	 * (из неё считается возраст), пол и аватарка-картинка. Пол нужен не для
	 * красоты: от него зависят окончания в блоках — «Проснулся» или «Проснулась» (см. js/Gender). Эмодзи больше не выбираются:
	 * аватарка — это либо загруженное фото (blob-ссылка), либо иконка по умолчанию.
	 */
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiSegmented from '$lib/svelte/ui/UiSegmented/index.js';
	import AvatarPicker from '../AvatarPicker/index.js';
	import { trackerState, uiState, toastState } from '$lib/svelte/state/index.js';

	let { onclose = null } = $props();

	const editingId = $derived(uiState.editingId);
	const existing = $derived(editingId ? trackerState.children.find((c) => c.id === editingId) : null);
	const isNew = $derived(!existing);

	let name = $state('');
	let birthDate = $state('');
	let sex = $state('');
	let avatar = $state('');
	let touched = $state(false);

	// подхватываем значения при открытии конкретного профиля
	$effect(() => {
		if (touched) return;
		name = existing?.name ?? '';
		birthDate = existing?.birthDate ?? '';
		sex = existing?.sex ?? '';
		avatar = existing?.avatar ?? '';
	});

	const canDelete = $derived(existing && trackerState.children.length > 1);

	function save() {
		if (!name.trim()) {
			toastState.push('Введите имя', 'warn');
			return;
		}
		if (existing) {
			trackerState.updateChild(existing.id, { name, birthDate, sex, avatar });
			toastState.push('Профиль обновлён', 'ok');
		} else {
			const id = trackerState.addChild({ name, birthDate, sex, avatar });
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
	<AvatarPicker bind:avatar icon="baby" tone="accent" />

	<UiField label="Имя" bind:value={name} placeholder="Малыш" maxlength={40} />
	<UiField
		label="Дата рождения"
		type="date"
		bind:value={birthDate}
		max={new Date().toISOString().slice(0, 10)}
		hint="Возраст считается автоматически"
	/>

	<!-- Пол — это грамматика интерфейса, а не украшение: от него зависят окончания в блоках.
	     Пока не выбрано ничего, это пустая строка и нейтральная (мужская) форма в текстах -->
	<div class="sex">
		<span class="sex-label">Пол</span>
		<UiSegmented
			ariaLabel="Пол ребёнка"
			bind:value={sex}
			options={[
				{ value: 'm', label: 'Мальчик' },
				{ value: 'f', label: 'Девочка' }
			]}
		/>
		<span class="sex-hint">Влияет на окончания: «Проснулся» или «Проснулась»</span>
	</div>

	{#snippet footer()}
		{#if canDelete}
			<UiButton variant="ghost" icon="trash" onclick={remove}>Удалить</UiButton>
		{/if}
		<UiButton variant="primary" icon="check" onclick={save}>Сохранить</UiButton>
	{/snippet}
</UiModal>

<style>
	/* Пол: подпись как у UiField, чтобы форма читалась одним столбцом */
	.sex {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.sex-label {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
	}
	.sex :global(.seg) {
		width: 100%;
	}
	.sex :global(.seg button) {
		flex: 1;
	}
	.sex-hint {
		font-size: var(--fs-xs);
		color: var(--dim);
		line-height: 1.35;
	}
</style>
