<script>
	/**
	 * Старый маршрут /mom/ — оставлен ради закладок и ссылок из прошлых версий.
	 * Экран «Мама» стал экраном «Родители»: ролей много, мама — одна из них.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';

	onMount(() => {
		goto(`${base}/parent/`, { replaceState: true });
	});
</script>

<svelte:head>
	<title>Родители — трекер новорождённого</title>
	<meta http-equiv="refresh" content="0; url=/parent/" />
</svelte:head>

<p class="muted" style="padding: 40px 20px; text-align: center;">Переходим в раздел «Родители»…</p>
