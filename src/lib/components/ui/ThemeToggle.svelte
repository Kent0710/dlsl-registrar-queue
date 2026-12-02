<script lang="ts">
	import { onMount } from 'svelte';

	interface Props {
		variant?: 'default' | 'header';
	}

	let { variant = 'default' }: Props = $props();
	let theme = $state<'light' | 'dark'>('light');

	onMount(() => {
		const attr = document.documentElement.getAttribute('data-theme');
		theme = attr === 'dark' ? 'dark' : 'light';
	});

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.setAttribute('data-theme', theme);
		try {
			localStorage.setItem('dlsl-theme', theme);
		} catch {
			// Ignore storage failures in restricted contexts
		}
	}
</script>

<button
	type="button"
	onclick={toggleTheme}
	aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
	class="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border px-3 text-xs font-medium transition-colors duration-150 {variant ===
	'header'
		? 'border-primary-ink/25 bg-primary-ink/10 text-primary-ink hover:bg-primary-ink/20'
		: 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'}"
>
	{theme === 'dark' ? 'Light' : 'Dark'}
</button>
