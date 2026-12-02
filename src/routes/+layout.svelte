<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';
	import { page } from '$app/state';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Toaster from '$lib/components/ui/Toaster.svelte';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	interface Props {
		data: LayoutData;
		children: Snippet;
	}

	let { data, children }: Props = $props();
	let prefersReducedMotion = $state(false);

	const isAuthPage = $derived(
		page.url.pathname.startsWith('/admin/login') || page.url.pathname.startsWith('/login')
	);
	const pageDuration = $derived(prefersReducedMotion ? 0 : 240);
	const pageOffsetY = $derived(prefersReducedMotion ? 0 : -14);
	const ogImageUrl = $derived(`${page.url.origin}/images/dlsl-campus-wide.jpg`);

	onMount(() => {
		const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = motionQuery.matches;
		const handleMotionChange = (event: MediaQueryListEvent) => {
			prefersReducedMotion = event.matches;
		};
		motionQuery.addEventListener('change', handleMotionChange);
		return () => motionQuery.removeEventListener('change', handleMotionChange);
	});
</script>

<svelte:head>
	<meta
		name="description"
		content="Real-time enrollment queueing and live service window updates from the De La Salle Lipa College Registrar."
	/>
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="De La Salle Lipa College Registrar" />
	<meta property="og:title" content="DLSL College Registrar Live Queue" />
	<meta
		property="og:description"
		content="Real-time enrollment queueing and live service window updates from the De La Salle Lipa College Registrar."
	/>
	<meta property="og:url" content={page.url.href} />
	<meta property="og:image" content={ogImageUrl} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="DLSL College Registrar Live Queue" />
	<meta
		name="twitter:description"
		content="Real-time enrollment queueing and live service window updates from the De La Salle Lipa College Registrar."
	/>
	<meta name="twitter:image" content={ogImageUrl} />
</svelte:head>

<div class="flex min-h-dvh flex-col bg-canvas text-ink">
	{#if !isAuthPage}
		<TopBar isAdmin={data.isAdmin} userEmail={data.user?.email ?? null} />
	{/if}
	<main
		class="flex w-full flex-1 flex-col {isAuthPage
			? ''
			: 'mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-0'}"
	>
		{#key page.url.pathname}
			<div
				in:fly={{ y: pageOffsetY, duration: pageDuration, easing: cubicOut, opacity: 0 }}
				class="flex flex-1 flex-col"
			>
				{@render children()}
			</div>
		{/key}
	</main>
	{#if !isAuthPage}
		<footer class="border-t border-line py-4 text-center text-xs text-ink-muted">
			De La Salle Lipa Registrar Office &middot; Live Queueing System
		</footer>
	{/if}
	<Toaster />
</div>
