<script>
	/**
	 * AvatarPicker — загрузка аватарки из файла.
	 *
	 * Файл не уходит на сервер и не хранится как есть: он ужимается в браузере до
	 * 256×256 (ImageModule.toAvatarDataUrl) и в профиль попадает data-url на 15–40 КБ.
	 * Поэтому картинка переживает перезагрузку, а localStorage не распухает.
	 *
	 * Пока идёт сжатие, показываем blob-превью выбранного файла — так нажатие
	 * отвечает сразу. Превью живёт только до конца обработки и освобождается:
	 * в базе остаётся data-url, а не ссылка на объект в памяти.
	 *
	 * Старую ссылку освобождаем при замене и при «Убрать», чтобы браузер не держал
	 * в памяти картинки, которыми уже никто не пользуется.
	 */
	import UiAvatar from '$lib/svelte/ui/UiAvatar/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import { toastState } from '$lib/svelte/state/index.js';
	import { checkAvatarFile, releaseAvatarUrl, toAvatarDataUrl, toAvatarUrl } from '$lib/js/Image/index.js';

	let { avatar = $bindable(''), icon = 'baby', tone = 'accent' } = $props();

	let input = $state(null);
	let busy = $state(false);

	async function pick(e) {
		const file = e.currentTarget.files?.[0];
		e.currentTarget.value = '';
		if (!file) return;

		const check = checkAvatarFile(file);
		if (!check.ok) {
			toastState.push(check.error, 'warn');
			return;
		}

		const previous = avatar;
		const preview = toAvatarUrl(file);
		if (preview) avatar = preview; // мгновенный отклик, пока ужимаем

		busy = true;
		const dataUrl = await toAvatarDataUrl(file);
		busy = false;

		if (!dataUrl) {
			releaseAvatarUrl(preview);
			avatar = previous; // откат: лучше старая картинка, чем пустое место
			toastState.push('Не удалось обработать картинку', 'warn');
			return;
		}

		avatar = dataUrl; // сначала показываем готовую миниатюру
		releaseAvatarUrl(preview); // и только потом гасим временные ссылки
		releaseAvatarUrl(previous);
	}

	function clear() {
		releaseAvatarUrl(avatar);
		avatar = '';
	}
</script>

<div class="picker">
	<UiAvatar {avatar} size={72} {icon} {tone} />

	<div class="actions">
		<UiButton variant="soft" icon="image" disabled={busy} onclick={() => input?.click()}>
			{busy ? 'Обрабатываем…' : avatar ? 'Заменить' : 'Загрузить фото'}
		</UiButton>
		{#if avatar && !busy}
			<UiButton variant="ghost" icon="x" onclick={clear}>Убрать</UiButton>
		{/if}
	</div>

	<p class="hint">
		Картинка ужимается до 256 пикселей и хранится только на этом устройстве. Без фото показывается иконка.
	</p>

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
