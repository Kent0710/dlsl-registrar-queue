<script lang="ts" module>
	export interface SelectOption<T extends string = string> {
		value: T;
		label: string;
		description?: string;
	}
</script>

<script lang="ts" generics="T extends string = string">
	import { onMount } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';

	interface Props {
		id: string;
		name: string;
		label: string;
		options: readonly SelectOption<T>[];
		value?: T;
		placeholder?: string;
		error?: string | null;
		hint?: string | null;
		disabled?: boolean;
		class?: string;
	}

	let {
		id,
		name,
		label,
		options,
		value = $bindable<T>('' as T),
		placeholder = 'Select an option',
		error = null,
		hint = null,
		disabled = false,
		class: className = ''
	}: Props = $props();

	let open = $state(false);
	let highlightedIndex = $state(0);
	let prefersReducedMotion = $state(false);
	let containerEl: HTMLDivElement | undefined = $state();
	let triggerEl: HTMLButtonElement | undefined = $state();

	const selectedOption = $derived(options.find((opt) => opt.value === value) ?? null);
	const listboxId = $derived(`${id}-listbox`);
	const labelId = $derived(`${id}-label`);

	onMount(() => {
		const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = motionQuery.matches;
		const handleMotionChange = (event: MediaQueryListEvent) => {
			prefersReducedMotion = event.matches;
		};
		motionQuery.addEventListener('change', handleMotionChange);
		return () => {
			motionQuery.removeEventListener('change', handleMotionChange);
		};
	});

	function openMenu() {
		if (disabled || options.length === 0) return;
		const currentIdx = options.findIndex((opt) => opt.value === value);
		highlightedIndex = currentIdx >= 0 ? currentIdx : 0;
		open = true;
	}

	function closeMenu(restoreFocus = false) {
		if (!open) return;
		open = false;
		if (restoreFocus) {
			triggerEl?.focus();
		}
	}

	function toggleMenu() {
		if (open) {
			closeMenu();
		} else {
			openMenu();
		}
	}

	function selectOption(option: SelectOption<T>) {
		value = option.value;
		closeMenu(true);
	}

	function handleWindowPointerDown(event: PointerEvent) {
		if (!open) return;
		const target = event.target;
		if (target instanceof Node && containerEl && !containerEl.contains(target)) {
			closeMenu();
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (disabled || options.length === 0) return;

		if (!open) {
			if (
				event.key === 'ArrowDown' ||
				event.key === 'ArrowUp' ||
				event.key === 'Enter' ||
				event.key === ' '
			) {
				event.preventDefault();
				openMenu();
			}
			return;
		}

		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				highlightedIndex = (highlightedIndex + 1) % options.length;
				break;
			case 'ArrowUp':
				event.preventDefault();
				highlightedIndex = (highlightedIndex - 1 + options.length) % options.length;
				break;
			case 'Home':
				event.preventDefault();
				highlightedIndex = 0;
				break;
			case 'End':
				event.preventDefault();
				highlightedIndex = options.length - 1;
				break;
			case 'Enter':
			case ' ': {
				event.preventDefault();
				const chosen = options[highlightedIndex];
				if (chosen) {
					selectOption(chosen);
				}
				break;
			}
			case 'Escape':
				event.preventDefault();
				closeMenu(true);
				break;
			case 'Tab':
				closeMenu();
				break;
		}
	}
</script>

<svelte:window onpointerdown={handleWindowPointerDown} />

<div bind:this={containerEl} class="relative flex flex-col gap-1.5 {className}">
	<label id={labelId} for={id} class="text-sm font-medium text-ink-secondary">
		{label}
	</label>

	<input type="hidden" {name} {value} />

	<button
		bind:this={triggerEl}
		{id}
		type="button"
		{disabled}
		role="combobox"
		aria-labelledby={labelId}
		aria-haspopup="listbox"
		aria-expanded={open}
		aria-controls={listboxId}
		aria-activedescendant={open ? `${id}-option-${highlightedIndex}` : undefined}
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
		onclick={toggleMenu}
		onkeydown={handleKeydown}
		class="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border bg-surface px-3.5 py-2.5 text-left text-sm transition-colors duration-150 focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 {error
			? 'border-danger'
			: open
				? 'border-primary'
				: 'border-line hover:border-line-strong'}"
	>
		<span class="truncate {selectedOption ? 'font-medium text-ink' : 'text-ink-muted'}">
			{selectedOption ? selectedOption.label : placeholder}
		</span>
		<span class="shrink-0 text-xs font-medium text-ink-muted">
			{open ? 'Close' : 'Select'}
		</span>
	</button>

	{#if open}
		<div
			id={listboxId}
			role="listbox"
			aria-labelledby={labelId}
			in:fly={{
				y: prefersReducedMotion ? 0 : -6,
				duration: prefersReducedMotion ? 0 : 180,
				easing: cubicOut,
				opacity: 0
			}}
			out:fly={{
				y: prefersReducedMotion ? 0 : -4,
				duration: prefersReducedMotion ? 0 : 140,
				easing: cubicOut,
				opacity: 0
			}}
			class="absolute top-full right-0 left-0 z-30 mt-1.5 flex flex-col gap-1 rounded-xl border border-line bg-surface p-1.5 shadow-lg"
		>
			{#each options as option, index (option.value)}
				{@const isSelected = option.value === value}
				{@const isHighlighted = highlightedIndex === index}
				<button
					id="{id}-option-{index}"
					type="button"
					role="option"
					aria-selected={isSelected}
					onmouseenter={() => {
						highlightedIndex = index;
					}}
					onclick={() => selectOption(option)}
					class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 {isSelected
						? 'bg-primary-subtle text-primary'
						: isHighlighted
							? 'bg-surface-subtle text-ink'
							: 'text-ink hover:bg-surface-subtle'}"
				>
					<span class="flex flex-col gap-0.5">
						<span class="text-sm font-medium">{option.label}</span>
						{#if option.description}
							<span class="text-xs {isSelected ? 'text-primary/80' : 'text-ink-muted'}">
								{option.description}
							</span>
						{/if}
					</span>
					{#if isSelected}
						<span class="shrink-0 text-xs font-semibold text-primary">
							Selected
						</span>
					{/if}
				</button>
			{/each}
		</div>
	{/if}

	{#if error}
		<p id="{id}-error" class="text-xs text-danger" role="alert">
			{error}
		</p>
	{:else if hint}
		<p id="{id}-hint" class="text-xs text-ink-muted">
			{hint}
		</p>
	{/if}
</div>
