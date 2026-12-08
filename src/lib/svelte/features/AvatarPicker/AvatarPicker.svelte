<script>
	/**
	 * AvatarPicker — загрузка аватарки из файла.
	 *
	 * Аватарка пока локальная: файл не уходит на сервер, из него делается blob-ссылка
	 * (URL.createObjectURL) и она сохраняется в профиле. Так же будет и дальше до
	 * Supabase Storage — поменяется только источник ссылки.
	 *
	 * Старую ссылку освобождаем при замене и при «Убрать», чтобы браузер не держал
	 * в памяти картинки, которыми уже никто не пользуется.
	 */
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import { toastState } from '$lib/svelte/state/index.js';
	import { checkAvatarFile, releaseAvatarUrl, toAvatarUrl } from '$lib/js/Image/index.js';

	let { avatar = $bindable(''), icon = 'baby', tone = 'accent' } = $props();

	let input = $state(null);

	function pick(e) {
		const file = e.currentTarget.files?.[0];
		e.currentTarget.value = '';
		if (!file) return;

		const check = checkAvatarFile(file);
		if (!check.ok) {
			toastState.push(check.error, 'warn');
			return;
		}

		const url = toAvatarUrl(file);
		if (!url) {
			toastState.push('Не удалось прочитать файл', 'warn');
			return;
		}

		releaseAvatarUrl(avatar);
		avatar = url;
	}

	function clear() {
		releaseAvatarUrl(avatar);
		avatar = '';
	}
</script>

<div class="picker">
	<UiAvatar {avatar} size={72} {icon} {tone} />

	<div class="actions">
		<UiButton variant="soft" icon="image" onclick={() => input?.click()}>
			{avatar ? 'Заменить' : 'Загрузить фото'}
		</UiButton>
		{#if avatar}
			<UiButton variant="ghost" icon="x" onclick={clear}>Убрать</UiButton>
		{/if}
	</div>

	<p class="hint">Картинка хранится только на этом устройстве. Без фото показывается иконка.</p>

	<input bind:this={input} type="file" accept="image/*" onchange={pick} hidden />
</div>

<style>
	.picker {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--sp-4);
		margin-bottom: var(--sp-6);
	}
	.actions {
		display: flex;
		gap: var(--sp-3);
		flex-wrap: wrap;
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--dim);
		line-height: 1.4;
	}
</style>
