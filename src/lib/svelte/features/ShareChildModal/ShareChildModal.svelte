<script>
	/**
	 * ShareChildModal — ссылка-приглашение «поделиться ребёнком».
	 *
	 * Владелец создаёт одноразово показанную ссылку (label + права), видит активные
	 * приглашения и может их отозвать. Снимок профиля и записей ребёнка хранится
	 * на сервере под сервисным ключом; в базе лежит только хеш токена.
	 */
	import { onMount } from 'svelte';
	import UiModal from '$lib/svelte/ui/UiModal/index.js';
	import UiField from '$lib/svelte/ui/UiField/index.js';
	import UiButton from '$lib/svelte/ui/UiButton/index.js';
	import UiIcon from '$lib/svelte/ui/UiIcon/index.js';
	import { trackerState, uiState, toastState, authState, shareSyncState } from '$lib/svelte/state/index.js';
	import { shareCreate, shareList, shareRevoke } from '$lib/js/Auth/index.js';
	import { shareUrl, copyText } from '$lib/js/Share/index.js';

	let { onclose = null } = $props();

	const auth = authState;
	const UPDATES_TTL_DAYS = 7;
	const child = $derived(trackerState.children.find((c) => c.id === uiState.shareChildId) || null);

	let label = $state('Родитель');
	let busy = $state(false);
	let loadingShares = $state(false);
	let listError = $state('');
	let shares = $state([]);
	let updateMeta = $state(null);
	let created = $state(null);

	onMount(() => {
		if (auth.user) loadShares();
	});

	async function loadShares() {
		if (!child) return;
		loadingShares = true;
		listError = '';
		const res = await shareList(child.id);
		loadingShares = false;
		if (!res.ok) {
			listError = res.error;
			return;
		}
		shares = Array.isArray(res.shares) ? res.shares : [];
		updateMeta = res.update || null;
	}

	async function createLink() {
		if (!child || busy) return;
		if (!auth.user) {
			uiState.openAuth();
			return;
		}
		busy = true;
		const snapshot = trackerState.exportChild(child.id);
		if (!snapshot) {
			busy = false;
			toastState.push('Не удалось собрать данные ребёнка', 'warn');
			return;
		}
		const res = await shareCreate({
			childId: child.id,
			childName: child.name,
			payload: snapshot,
			label: label.trim() || 'Родитель',
			canWrite: true
		});
		busy = false;
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		created = {
			id: res.id,
			url: shareUrl(res.token),
			label: res.label,
			expiresAt: res.expiresAt,
			total: snapshot.total
		};
		toastState.push('Ссылка готова — отправьте её получателю', 'ok');
		await loadShares();
		shareSyncState.refresh();
	}

	async function copyLink() {
		if (!created) return;
		const ok = await copyText(created.url);
		toastState.push(ok ? 'Ссылка скопирована' : 'Не удалось скопировать — выделите ссылку вручную', ok ? 'ok' : 'warn');
	}

	async function nativeShare() {
		if (!created || typeof navigator === 'undefined' || !navigator.share) return;
		try {
			await navigator.share({
				title: `Малыш — ${child?.name || 'ребёнок'}`,
				text: `Приглашение смотреть дневник: ${child?.name || ''}`,
				url: created.url
			});
		} catch {
			/* пользователь отменил системное меню */
		}
	}

	async function revoke(id) {
		const res = await shareRevoke(id);
		if (!res.ok) {
			toastState.push(res.error, 'warn');
			return;
		}
		toastState.push('Приглашение отозвано', 'info');
		await loadShares();
		shareSyncState.refresh();
	}

	function isActive(item) {
		if (item.revoked_at) return false;
		return !item.expires_at || new Date(item.expires_at).getTime() > Date.now();
	}

	function statusText(item) {
		if (item.revoked_at) return 'отозвано';
		if (item.expires_at && new Date(item.expires_at).getTime() <= Date.now()) return 'истекло';
		return item.can_write ? 'можно вносить записи' : 'только просмотр';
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

	function close() {
		onclose?.();
		uiState.close();
	}
</script>

<UiModal
	open={true}
	title="Поделиться ребёнком"
	description={child ? `${child.name}: профиль и записи откроются на устройстве получателя` : 'Ребёнок не выбран'}
	onclose={close}
>
	{#if !child}
		<p class="hint">
			<UiIcon name="warn" size={14} />
			Сначала выберите ребёнка в профиле.
		</p>
	{:else if !auth.user}
		<div class="gate">
			<UiIcon name="share" size={26} />
			<p class="muted">
				Поделиться ребёнком можно из аккаунта — так ссылку получится отозвать, а профиль
				не потеряется при смене устройства.
			</p>
			<UiButton variant="primary" icon="shield" block onclick={() => uiState.openAuth()}>
				Войти в аккаунт
			</UiButton>
		</div>
	{:else}
		<UiField
			label="Подпись приглашения"
			bind:value={label}
			placeholder="Папа, Бабушка"
			maxlength={40}
			hint="Получатель увидит её на странице приглашения"
		/>

		<div class="gap"></div>

		<UiButton variant="primary" icon="share" block onclick={createLink} disabled={busy}>
			{busy ? 'Создаём ссылку…' : 'Создать ссылку'}
		</UiButton>

		{#if created}
			<div class="link-card">
				<span class="link-title">Ссылка-приглашение</span>
				<code class="url">{created.url}</code>
				<div class="link-actions">
					<UiButton variant="soft" icon="copy" block onclick={copyLink}>Скопировать</UiButton>
					{#if typeof navigator !== 'undefined' && navigator.share}
						<UiButton variant="soft" icon="share" block onclick={nativeShare}>Поделиться</UiButton>
					{/if}
				</div>
				<p class="hint">
					<UiIcon name="help" size={13} />
					Ссылка показывается один раз и действует до {dateText(created.expiresAt)}. Если
					потеряете — создайте новую, а старую отзовите.
				</p>
			</div>
		{/if}

		<div class="gap"></div>

		{#if updateMeta}
			<p class="update-meta">
				<UiIcon name="check" size={13} />
				Запись обновлений: версия {updateMeta.version}, обновлена {dateText(updateMeta.updatedAt)}.
				Без изменений {UPDATES_TTL_DAYS} дн. уйдёт в бэкап.
			</p>
		{/if}

		<div class="shares">
			<div class="shares-head">
				<strong>Приглашения</strong>
				{#if loadingShares}<span class="muted">загрузка…</span>{/if}
			</div>
			{#if listError}
				<p class="hint">
					<UiIcon name="warn" size={14} />
					{listError}
				</p>
			{:else if !loadingShares && !shares.length}
				<p class="muted small">Пока никого не приглашали.</p>
			{:else}
				{#each shares as item (item.id)}
					<div class="share-row" class:off={!isActive(item)}>
						<div class="share-txt">
							<strong>{item.label}</strong>
							<span class="muted small">
								{statusText(item)}{#if item.created_at} · {dateText(item.created_at)}{/if}
							</span>
						</div>
						{#if isActive(item)}
							<button class="revoke" onclick={() => revoke(item.id)}>Отозвать</button>
						{/if}
					</div>
				{/each}
			{/if}
		</div>
	{/if}

	{#snippet footer()}
		<UiButton variant="ghost" onclick={close}>Закрыть</UiButton>
	{/snippet}
</UiModal>

<style>
	.gap {
		height: var(--sp-6);
	}
	.gate {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-5);
		text-align: center;
		padding: var(--sp-4) 0;
	}
	.gate :global(svg) {
		color: var(--dim);
	}
	.gate .muted {
		max-width: 36ch;
		margin: 0;
		line-height: 1.5;
	}
	.hint {
		display: flex;
		gap: var(--sp-3);
		align-items: flex-start;
		line-height: 1.45;
	}
	.hint :global(svg) {
		flex-shrink: 0;
		margin-top: 2px;
	}
	.link-card {
		margin-top: var(--sp-6);
		padding: var(--sp-6);
		border-radius: var(--r-md);
		background: var(--card2);
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	.link-title {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--dim);
	}
	.url {
		display: block;
		padding: var(--sp-4);
		border-radius: var(--r-sm);
		background: var(--card);
		font-size: 12.5px;
		line-height: 1.4;
		overflow-wrap: anywhere;
		user-select: all;
	}
	.link-actions {
		display: flex;
		gap: var(--sp-4);
	}
	.link-actions :global(.btn) {
		flex: 1;
	}
	.update-meta {
		display: flex;
		gap: var(--sp-3);
		align-items: flex-start;
		margin: 0 0 var(--sp-4);
		font-size: var(--fs-sm);
		color: var(--dim);
		line-height: 1.4;
	}
	.update-meta :global(svg) {
		flex-shrink: 0;
		margin-top: 2px;
		color: var(--mint);
	}
	.shares {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.shares-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.small {
		font-size: var(--fs-sm);
	}
	.share-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
		padding: var(--sp-4) 0;
		border-bottom: 1px solid var(--border);
	}
	.share-row:last-child {
		border-bottom: none;
	}
	.share-txt {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}
	.share-row.off {
		opacity: 0.6;
	}
	.revoke {
		background: transparent;
		border: none;
		color: var(--danger);
		font-size: var(--fs-sm);
		font-weight: 600;
		padding: var(--sp-2) 0;
		cursor: pointer;
		flex-shrink: 0;
	}
	.muted {
		color: var(--dim);
	}
</style>
