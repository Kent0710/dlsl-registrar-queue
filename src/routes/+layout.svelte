<script lang="ts">
	import '../app.css';
	import { onNavigate } from '$app/navigation';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	interface Props {
		data: LayoutData;
		children: Snippet;
	}

	let { data, children }: Props = $props();

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<div class="flex min-h-dvh flex-col bg-canvas text-ink">
	<TopBar isAdmin={data.isAdmin} userEmail={data.user?.email ?? null} />
	<main class="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
		{@render children()}
	</main>
	<footer class="border-t border-line py-4 text-center text-xs text-ink-muted">
		De La Salle Lipa Registrar Office &middot; Live Queueing System
	</footer>
</div>
