<script lang="ts">
	import { page } from '$app/state';
	import ThemeToggle from './ThemeToggle.svelte';

	interface Props {
		isAdmin: boolean;
		userEmail: string | null;
	}

	let { isAdmin, userEmail }: Props = $props();
	let isOnAdminRoute = $derived(page.url.pathname.startsWith('/admin'));
</script>

<header class="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
	<div class="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
		<a href="/" class="flex items-center gap-2.5 text-ink transition-opacity hover:opacity-80">
			<span class="h-5 w-1 rounded-full bg-primary" aria-hidden="true"></span>
			<span class="flex flex-col leading-none">
				<span class="text-sm font-semibold tracking-tight text-ink">DLSL Registrar</span>
				<span class="text-xs text-ink-muted">Enrollment Queue</span>
			</span>
		</a>

		<nav aria-label="Primary navigation" class="flex items-center gap-2">
			{#if isOnAdminRoute}
				<a
					href="/"
					class="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
				>
					Live Board
				</a>
			{:else}
				<a
					href={isAdmin ? '/admin' : '/admin/login'}
					class="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
				>
					{isAdmin ? 'Admin Console' : 'Staff'}
				</a>
			{/if}

			{#if userEmail && isOnAdminRoute}
				<form method="POST" action="/admin?/signOut">
					<button
						type="submit"
						class="inline-flex min-h-9 cursor-pointer items-center rounded-lg px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
					>
						Sign Out
					</button>
				</form>
			{/if}

			<ThemeToggle />
		</nav>
	</div>
</header>
