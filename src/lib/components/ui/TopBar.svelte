<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { slide } from 'svelte/transition';
	import { page } from '$app/state';

	interface Props {
		isAdmin: boolean;
		userEmail: string | null;
	}

	let { isAdmin, userEmail }: Props = $props();
	let isOnAdminRoute = $derived(page.url.pathname.startsWith('/admin'));
	let isAuthPage = $derived(
		page.url.pathname.startsWith('/admin/login') || page.url.pathname.startsWith('/login')
	);
	let menuOpen = $state(false);

	$effect(() => {
		// Close mobile drawer automatically on route change
		void page.url.pathname;
		menuOpen = false;
	});

	function closeMenu() {
		menuOpen = false;
	}
</script>

<header class="sticky top-0 z-30 border-b border-primary-hover bg-primary text-primary-ink">
	<div
		class="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8"
	>
		<a
			href="/"
			onclick={closeMenu}
			class="flex items-center gap-2.5 leading-none text-primary-ink transition-opacity hover:opacity-85"
		>
			<img
				src="/images/dlsl-logo.png"
				alt="De La Salle Lipa crest"
				class="h-8 w-auto object-contain"
			/>
			<span class="flex flex-col">
				<span class="text-sm font-semibold text-primary-ink">DLSL Registrar</span>
				<span class="mt-0.5 text-xs text-primary-ink/80">Enrollment Queue</span>
			</span>
		</a>

		<!-- Desktop Navigation -->
		<nav aria-label="Primary navigation" class="hidden items-center gap-2 sm:flex">
			{#if isOnAdminRoute}
				<a
					href="/"
					class="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-primary-ink/90 transition-colors hover:bg-primary-ink/10 hover:text-primary-ink"
				>
					Student
				</a>
			{:else if isAdmin}
				<a
					href="/admin"
					class="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-primary-ink/90 transition-colors hover:bg-primary-ink/10 hover:text-primary-ink"
				>
					Admin Console
				</a>
			{:else if !userEmail}
				<a
					href="/admin/login"
					class="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-primary-ink/90 transition-colors hover:bg-primary-ink/10 hover:text-primary-ink"
				>
					Staff
				</a>
			{/if}

			{#if userEmail && !isAuthPage}
				<form method="POST" action={isOnAdminRoute ? '/admin?/signOut' : '/?/signOut'}>
					<button
						type="submit"
						class="inline-flex min-h-9 cursor-pointer items-center rounded-lg px-3 text-xs font-medium text-primary-ink/90 transition-colors hover:bg-primary-ink/10 hover:text-primary-ink"
					>
						Sign Out
					</button>
				</form>
			{/if}
		</nav>

		<!-- Mobile Animated Hamburger Toggle -->
		<button
			type="button"
			onclick={() => (menuOpen = !menuOpen)}
			aria-expanded={menuOpen}
			aria-controls="mobile-nav-menu"
			aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
			class="inline-flex h-10 w-10 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-primary-ink/25 bg-primary-ink/10 transition-colors duration-150 hover:bg-primary-ink/20 sm:hidden"
		>
			<span
				class="block h-0.5 w-4 rounded-full bg-primary-ink transition-transform duration-200 ease-expo {menuOpen
					? 'translate-y-2 rotate-45'
					: ''}"
			></span>
			<span
				class="block h-0.5 w-4 rounded-full bg-primary-ink transition-opacity duration-150 {menuOpen
					? 'opacity-0'
					: 'opacity-100'}"
			></span>
			<span
				class="block h-0.5 w-4 rounded-full bg-primary-ink transition-transform duration-200 ease-expo {menuOpen
					? '-translate-y-2 -rotate-45'
					: ''}"
			></span>
		</button>
	</div>

	<!-- Mobile Smooth Dropdown Drawer -->
	{#if menuOpen}
		<nav
			id="mobile-nav-menu"
			aria-label="Mobile navigation"
			transition:slide={{ duration: 220, easing: cubicOut }}
			class="border-t border-line bg-surface px-4 py-3 sm:hidden"
		>
			<div class="flex flex-col gap-1">
				{#if isOnAdminRoute}
					<a
						href="/"
						onclick={closeMenu}
						class="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
					>
						Student
					</a>
				{:else if isAdmin}
					<a
						href="/admin"
						onclick={closeMenu}
						class="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
					>
						Admin Console
					</a>
				{:else if !userEmail}
					<a
						href="/admin/login"
						onclick={closeMenu}
						class="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
					>
						Staff Sign In
					</a>
				{/if}

				{#if userEmail && !isAuthPage}
					<form method="POST" action={isOnAdminRoute ? '/admin?/signOut' : '/?/signOut'}>
						<button
							type="submit"
							class="flex min-h-11 w-full cursor-pointer items-center rounded-lg px-3 text-left text-sm font-medium text-danger transition-colors hover:bg-danger-subtle"
						>
							Sign Out
						</button>
					</form>
				{/if}
			</div>
		</nav>
	{/if}
</header>
