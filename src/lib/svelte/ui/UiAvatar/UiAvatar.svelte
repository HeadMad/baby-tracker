<script>
	/**
	 * UiAvatar — круглая аватарка ребёнка или родителя.
	 *
	 * Принимает только картинку: blob-ссылку (загрузка из файла, пока локально),
	 * data-url или http. Эмодзи больше не используются как аватарки — если картинки
	 * нет или она не загрузилась, рисуется SVG-иконка из реестра.
	 *
	 * У blob-ссылки есть срок жизни: после перезагрузки страницы она мертва.
	 * Поэтому у <img> стоит onerror → переключаемся на иконку, а не показываем
	 * битую картинку.
	 */
	import UiIcon from '../UiIcon/index.js';
	import { isImage } from '$lib/js/Image/index.js';

	let { avatar = '', size = 44, icon = 'baby', tone = 'accent', onclick = null } = $props();

	/** Ссылка не открылась (умерший blob, битый файл) — показываем иконку */
	let broken = $state(false);

	// новая ссылка = новая попытка показать картинку
	$effect(() => {
		avatar;
		broken = false;
	});

	const showImage = $derived(isImage(avatar) && !broken);
	const iconSize = $derived(Math.round(size * 0.5));
</script>

{#snippet inner()}
	{#if showImage}
		<img src={avatar} alt="" onerror={() => (broken = true)} />
	{:else}
		<UiIcon name={icon} size={iconSize} />
	{/if}
{/snippet}

{#if onclick}
	<button
		class="avatar tone-{tone}"
		style="--s:{size}px"
		onclick={onclick}
		aria-label="Профиль"
	>
		{@render inner()}
	</button>
{:else}
	<div class="avatar tone-{tone}" style="--s:{size}px">
		{@render inner()}
	</div>
{/if}

<style>
	.avatar {
		width: var(--s);
		height: var(--s);
		border-radius: 50%;
		display: grid;
		place-items: center;
		flex-shrink: 0;
		overflow: hidden;
		border: none;
		padding: 0;
		background: var(--accent-soft);
		color: var(--accent);
		line-height: 1;
	}
	.avatar img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.tone-accent {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.tone-mint {
		background: color-mix(in srgb, var(--mint) 18%, transparent);
		color: var(--mint);
	}
	.tone-lav {
		background: color-mix(in srgb, var(--lav) 18%, transparent);
		color: var(--lav);
	}
	.tone-neutral {
		background: var(--card2);
		color: var(--dim);
	}
	button.avatar {
		cursor: pointer;
		transition: transform var(--dur-fast) ease;
	}
	button.avatar:active {
		transform: scale(0.96);
	}
</style>
