<script>
	/**
	 * ShareAcceptPage — страница принятия приглашения 「поделиться ребёнком」.
	 *
	 * Токен берётся из ?t=, метаданные — через Edge Function share-child (peek),
	 * затем снимок ребёнка импортируется в локальную базу (accept).
	 */
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import AppHeader from '$lib/svelte/features/AppHeader/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState } from '$lib/svelte/state/index.js';
	import { sharePeek, shareAccept } from '$lib/js/Auth/index.js';
	import { rememberAcceptedShare, wasAcceptedShare } from '$lib/js/Share/index.js';

	const token = $derived(page.url.searchParams.get('t') || '');

	let loading = $state(true);
	let meta = $state(null);
	let error = $state('');
	let busy = $state(false);
	let done = $state(null);
	let lastToken = null;

	$effect(() => {
		const t = token;
		if (!t || t === lastToken) return;
		lastToken = t;
		load(t);
	});

	async function load(t) {
		loading = true;
		meta = null;
		error = '';
		done = null;
		const res = await sharePeek(t);
		loading = false;
		if (!res.ok) {
			error = res.error;
			return;
		}
		meta = res.share;
	}

	async function accept() {
		if (busy || !meta) return;
		busy = true;
		error = '';
		const res = await shareAccept(token);
		if (!res.ok) {
			error = res.error;
			busy = false;
			return;
		}
		const imported = trackerState.importSharedChild(res.payload);
		busy = false;
		if (!imported.ok) {
			error = imported.error || 'Не удалось добавить ребёнка';
			return;
		}
		if (meta.id) rememberAcceptedShare(meta.id);
		done = imported;
	}

	function dateText(iso) {
		if (!iso) return '';
		try {
			return new Date(iso).toLocaleDateString('ru-RU', {
				day: 'numeric',
				month: 'long',
				year: 'numeric'
			});
		} catch {
			return '';
		}
	}
</script>

<AppHeader title="Приглашение" back={() => goto(`${base}/`)} />

<div class="page-enter">
	{#if loading}
		<section class="card">
			<div class="hero-icon"><UiIcon name="share" size={26} /></div>
			<h2>Открываем приглашение…</h2>
		</section>
	{:else if done}
		<section class="card">
			<div class="hero-icon ok"><UiIcon name="check" size={28} /></div>
			<h2>{done.name} добавлен</h2>
			<p class="muted">
				Перенесено записей: {done.total}. Ребёнок уже выбран в приложении.
			</p>
			<a class="btn btn-primary btn-block" href={`${base}/`}>Открыть трекер</a>
		</section>
	{:else if meta}
		<section class="card">
			<div class="hero-icon"><UiIcon name="share" size={26} /></div>
			<h2>{meta.childName}</h2>
			<p class="muted">Приглашение от: {meta.label}</p>

			<div class="facts">
				<span>Записей: <b>{meta.total}</b></span>
				{#if meta.expiresAt}
					<span>Действует до {dateText(meta.expiresAt)}</span>
				{/if}
				{#if meta.updatedAt}
					<span>Обновлено {dateText(meta.updatedAt)}</span>
				{/if}
			</div>

			{#if wasAcceptedShare(meta.id)}
				<p class="hint">
					<UiIcon name="help" size={14} />
					Похоже, этого ребёнка уже добавляли по этой ссылке. Можно добавить ещё раз.
				</p>
			{/if}

			<UiButton variant="primary" icon="plus" block onclick={accept} disabled={busy}>
				{busy ? 'Добавляем…' : 'Добавить ребёнка'}
			</UiButton>

			{#if error}<p class="err">{error}</p>{/if}

			<p class="hint">
				<UiIcon name="shield" size={14} />
				Профиль и записи скопируются в это устройство. Аккаунт для этого не обязателен.
			</p>
		</section>
	{:else}
		<section class="card">
			<div class="hero-icon warn"><UiIcon name="warn" size={28} /></div>
			<h2>Приглашение недоступно</h2>
			<p class="muted">{error || 'Ссылка недействительна или устарела.'}</p>
			<a class="btn btn-soft btn-block" href={`${base}/`}>На главную</a>
		</section>
	{/if}
</div>

<style>
	.page-enter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-6);
	}
	.card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-5);
		padding: var(--sp-8) var(--sp-6);
		border-radius: var(--r-lg);
		background: var(--card);
		text-align: center;
	}
	.hero-icon {
		width: 64px;
		height: 64px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card2);
		color: var(--accent);
	}
	.hero-icon.ok {
		color: var(--mint);
	}
	.hero-icon.warn {
		color: var(--amber, var(--danger));
	}
	h2 {
		margin: 0;
		font-size: var(--fs-xl);
		line-height: 1.2;
	}
	.muted {
		margin: 0;
		color: var(--dim);
		max-width: 34ch;
		line-height: 1.5;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--sp-3) var(--sp-6);
		font-size: var(--fs-sm);
		color: var(--dim);
	}
	.facts b {
		color: var(--text);
	}
	.hint {
		display: flex;
		gap: var(--sp-3);
		align-items: flex-start;
		text-align: left;
		font-size: var(--fs-sm);
		color: var(--dim);
		line-height: 1.45;
		margin: 0;
	}
	.hint :global(svg) {
		flex-shrink: 0;
		margin-top: 2px;
	}
	.err {
		margin: 0;
		color: var(--danger);
		font-size: var(--fs-sm);
	}
</style>
