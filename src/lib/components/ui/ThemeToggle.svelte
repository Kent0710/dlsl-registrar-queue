<script lang="ts">
	import { onMount } from 'svelte';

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
	class="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:border-line-strong hover:text-ink"
>
	{theme === 'dark' ? 'Light' : 'Dark'}
</button>
