<script>
	/**
	 * UiMultiSelect — селект с тегами: выбранные значения живут чипами в поле,
	 * поповер показывает варианты с иконками, ввод фильтрует список и создаёт новые теги,
	 * отдельным пунктом можно открыть модалку и добавить свой вариант.
	 *
	 * Режимы: multiple (по умолчанию) — набор тегов; multiple={false} — одно значение.
	 * Созданные варианты компонент отдаёт наружу через oncreate, чтобы родитель их сохранил.
	 */
	import UiIcon from '../UiIcon/index.js';
	import UiModal from '../UiModal/index.js';
	import UiButton from '../UiButton/index.js';

	let {
		values = $bindable([]),
		options = [],
		label = '',
		placeholder = 'Выберите значение',
		multiple = true,
		allowCustom = true,
		allowFreeText = true,
		customTitle = 'Свой вариант',
		customPlaceholder = 'Название варианта',
		customHint = '',
		ariaLabel = 'Выбор значений',
		maxLabel = 40,
		onchange = null,
		oncreate = null
	} = $props();

	let open = $state(false);
	let query = $state('');
	let wrapEl = $state(null);
	let inputEl = $state(null);
	let customOpen = $state(false);
	let customDraft = $state('');
	let activeIndex = $state(-1);
	/* id связывает поле и поповер через aria-controls */
	const popId = `ms-pop-${Math.random().toString(36).slice(2, 8)}`;

	/* Свои варианты создаются локально; когда родитель их сохранит, они придут в options
	   и локальная копия перестанет дублировать список */
	let localOptions = $state([]);

	const allOptions = $derived.by(() => {
		const seen = new Set(options.map((o) => String(o.value).toLowerCase()));
		return [...options, ...localOptions.filter((o) => !seen.has(String(o.value).toLowerCase()))];
	});

	const chosen = $derived(
		values.map((v) => allOptions.find((o) => o.value === v) ?? { value: v, label: String(v) })
	);

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return allOptions;
		return allOptions.filter((o) => String(o.label).toLowerCase().includes(q));
	});

	const exactMatch = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return !!q && allOptions.some((o) => String(o.label).toLowerCase() === q);
	});

	const rows = $derived.by(() => {
		const list = filtered.map((o) => ({
			kind: 'option',
			value: o.value,
			label: o.label,
			icon: o.icon ?? ''
		}));
		const q = query.trim();
		if (allowFreeText && q && !exactMatch) {
			list.push({ kind: 'create', value: q, label: q, icon: 'plus' });
		}
		if (allowCustom) {
			list.push({ kind: 'custom', value: '__custom', label: 'Добавить свой вариант', icon: 'edit' });
		}
		return list;
	});

	const isChosen = (v) => values.includes(v);

	function openList() {
		open = true;
		activeIndex = -1;
	}

	function emit(next) {
		values = next;
		onchange?.(next);
	}

	function toggle(v) {
		if (multiple) {
			emit(isChosen(v) ? values.filter((x) => x !== v) : [...values, v]);
			query = '';
			return;
		}
		emit([v]);
		query = '';
		open = false;
	}

	function createValue(raw) {
		const text = String(raw).trim().slice(0, maxLabel);
		if (!text) return;
		const hit = allOptions.find((o) => String(o.label).toLowerCase() === text.toLowerCase());
		const value = hit ? hit.value : text;
		if (!hit) localOptions = [...localOptions, { value, label: text }];
		oncreate?.(text, value);

		if (multiple) {
			if (!values.includes(value)) emit([...values, value]);
			query = '';
		} else {
			emit([value]);
			query = '';
			open = false;
		}
		inputEl?.focus();
	}

	function removeAt(v) {
		emit(values.filter((x) => x !== v));
		inputEl?.focus();
	}

	function openCustom() {
		customDraft = query.trim();
		open = false;
		customOpen = true;
	}

	function saveCustom() {
		const text = customDraft.trim().slice(0, maxLabel);
		if (!text) return;
		customOpen = false;
		createValue(text);
	}

	function activate(row) {
		if (!row) return;
		if (row.kind === 'option') toggle(row.value);
		else if (row.kind === 'create') createValue(row.label);
		else openCustom();
	}

	function onKeydown(e) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			if (!open) openList();
			else activeIndex = Math.min(rows.length - 1, activeIndex + 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			activeIndex = Math.max(0, activeIndex - 1);
		} else if (e.key === 'Enter') {
			e.preventDefault();
			if (open && rows[activeIndex]) activate(rows[activeIndex]);
			else if (query.trim()) createValue(query);
			else if (!open) openList();
		} else if (e.key === 'Escape') {
			open = false;
			query = '';
		} else if (e.key === 'Backspace' && !query && values.length) {
			removeAt(values[values.length - 1]);
		}
	}

	$effect(() => {
		if (!open) return;
		const onDoc = (e) => {
			if (wrapEl && !wrapEl.contains(e.target)) open = false;
		};
		document.addEventListener('pointerdown', onDoc);
		return () => document.removeEventListener('pointerdown', onDoc);
	});
</script>

<div class="ms">
	{#if label}<span class="lbl">{label}</span>{/if}

	<div class="wrap" bind:this={wrapEl}>
		<label class="field" class:open>
			{#each chosen as c (c.value)}
				<span class="chip">
					{#if c.icon}<UiIcon name={c.icon} size={13} />{/if}
					<span class="chip-label">{c.label}</span>
					<button
						type="button"
						class="chip-x"
						onclick={(e) => {
							e.stopPropagation();
							e.preventDefault();
							removeAt(c.value);
						}}
						aria-label="Убрать «{c.label}»"
					>
						<UiIcon name="x" size={11} />
					</button>
				</span>
			{/each}

			<input
				bind:this={inputEl}
				class="inp"
				value={query}
				placeholder={chosen.length ? '+ ещё' : placeholder}
				role="combobox"
				aria-expanded={open}
				aria-controls={popId}
				aria-label={ariaLabel}
				autocomplete="off"
				spellcheck="false"
				onfocus={openList}
				oninput={(e) => {
					query = e.currentTarget.value;
					open = true;
					activeIndex = -1;
				}}
				onkeydown={onKeydown}
			/>

			<UiIcon name="chevronDown" size={16} />
		</label>

		{#if open}
			<div class="pop" id={popId} role="listbox">
				{#each rows as row, i (row.kind + ':' + row.value)}
					<button
						type="button"
						class="row"
						class:active={i === activeIndex}
						class:on={row.kind === 'option' && isChosen(row.value)}
						class:add={row.kind !== 'option'}
						role="option"
						aria-selected={row.kind === 'option' && isChosen(row.value)}
						onclick={() => activate(row)}
					>
						{#if row.icon}
							<UiIcon name={row.icon} size={16} />
						{:else}
							<span class="row-dot" aria-hidden="true"></span>
						{/if}
						<span class="row-label">{row.label}</span>
						{#if row.kind === 'option' && isChosen(row.value)}
							<UiIcon name="check" size={16} />
						{/if}
					</button>
				{/each}

				{#if !rows.length}
					<p class="pop-empty">Ничего не найдено</p>
				{/if}
			</div>
		{/if}
	</div>
</div>

<UiModal bind:open={customOpen} title={customTitle} description={customHint}>
	<label class="custom-field">
		<span class="custom-lbl">Название</span>
		<input
			class="input"
			bind:value={customDraft}
			placeholder={customPlaceholder}
			maxlength={maxLabel}
			onkeydown={(e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					saveCustom();
				}
			}}
		/>
	</label>

	{#snippet footer()}
		<UiButton variant="primary" block onclick={saveCustom}>Добавить</UiButton>
		<UiButton variant="ghost" block onclick={() => (customOpen = false)}>Отмена</UiButton>
	{/snippet}
</UiModal>

<style>
	.ms {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		width: 100%;
	}
	.lbl {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--text);
	}

	.wrap {
		position: relative;
		width: 100%;
	}

	.field {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--sp-2);
		min-height: var(--tap-sm);
		padding: var(--sp-2) var(--sp-4);
		background: var(--card2);
		border: 1px solid var(--border);
		border-radius: var(--r-md);
		cursor: text;
		transition: border-color var(--dur-fast) ease;
	}
	.field.open {
		border-color: var(--accent-strong);
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		padding: 3px 4px 3px var(--sp-4);
		border-radius: var(--r-pill);
		background: var(--accent-soft);
		border: 1px solid var(--accent);
		color: var(--accent);
		font-size: var(--fs-sm);
		font-weight: 600;
		line-height: 1.2;
		max-width: 100%;
	}
	.chip-label {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.chip-x {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		padding: 0;
		flex-shrink: 0;
		background: transparent;
		border: none;
		border-radius: 50%;
		color: inherit;
		cursor: pointer;
		opacity: 0.75;
		-webkit-tap-highlight-color: transparent;
	}
	.chip-x:hover {
		opacity: 1;
		background: rgb(0 0 0 / 0.12);
	}

	.inp {
		flex: 1;
		min-width: 64px;
		padding: 0;
		margin: 0;
		background: transparent;
		border: none;
		outline: none;
		color: var(--text);
		font-size: var(--fs-md);
		font-family: inherit;
		line-height: 1.4;
	}
	.inp::placeholder {
		color: var(--dim);
	}

	.pop {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		z-index: var(--z-pop);
		display: flex;
		flex-direction: column;
		gap: 1px;
		max-height: 260px;
		overflow-y: auto;
		padding: var(--sp-2);
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--r-md);
		box-shadow: 0 12px 28px rgb(0 0 0 / 0.3);
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--sp-4);
		width: 100%;
		min-height: var(--tap-sm);
		padding: 0 var(--sp-4);
		background: transparent;
		border: none;
		border-radius: var(--r-sm);
		color: var(--text);
		font-size: var(--fs-md);
		font-weight: 500;
		text-align: left;
		cursor: pointer;
	}
	.row-label {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.row.active {
		background: var(--card2);
	}
	.row.on {
		color: var(--accent);
		font-weight: 700;
	}
	.row.add {
		color: var(--dim);
		font-weight: 600;
	}
	.row.add:hover {
		color: var(--accent);
	}
	.row-dot {
		width: 16px;
		height: 16px;
		flex-shrink: 0;
		border-radius: 50%;
		border: 1px solid var(--border);
	}

	.pop-empty {
		margin: 0;
		padding: var(--sp-4);
		font-size: var(--fs-sm);
		color: var(--dim);
	}

	.custom-field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.custom-lbl {
		font-size: var(--fs-sm);
		font-weight: 600;
		color: var(--text);
	}
</style>
