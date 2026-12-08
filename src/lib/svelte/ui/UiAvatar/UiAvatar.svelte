<script>
	/**
	 * UiAvatar — круглая аватарка ребёнка или родителя.
	 * Принимает эмодзи, ссылку на картинку или ничего (тогда иконка-заглушка).
	 */
	import UiIcon from '../UiIcon/index.js';

	let { avatar = '', size = 44, icon = 'baby', tone = 'accent', onclick = null } = $props();

	const isImage = $derived(typeof avatar === 'string' && /^(https?:|data:|\/)/.test(avatar));
	const emoji = $derived(isImage ? '' : String(avatar || '').trim());
	const fontSize = $derived(Math.round(size * 0.52));
</script>

{#if onclick}
	<button class="avatar tone-{tone}" style="--s:{size}px; --fs:{fontSize}px" onclick={onclick} aria-label="Профиль">
		{#if isImage}
			<img src={avatar} alt="" />
		{:else if emoji}
			<span aria-hidden="true">{emoji}</span>
		{:else}
			<UiIcon name={icon} size={Math.round(size * 0.5)} />
		{/if}
	</button>
{:else}
	<div class="avatar tone-{tone}" style="--s:{size}px; --fs:{fontSize}px">
		{#if isImage}
			<img src={avatar} alt="" />
		{:else if emoji}
			<span aria-hidden="true">{emoji}</span>
		{:else}
			<UiIcon name={icon} size={Math.round(size * 0.5)} />
		{/if}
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
		font-size: var(--fs);
		line-height: 1;
	}
	button.avatar {
		cursor: pointer;
		transition: transform var(--dur-fast) ease;
	}
	button.avatar:active {
		transform: scale(0.94);
	}
	.avatar img {
		width: 100%;
		height: 100%;
		object-fit: cover;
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
</style>
