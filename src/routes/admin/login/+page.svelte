<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import { getSupabaseBrowserClient } from '$lib/supabase';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let googleLoading = $state(false);
	let passwordLoading = $state(false);
	let oauthClientError = $state<string | null>(null);
	let showPasswordForm = $state(false);

	let emailValue = $state('');
	let passwordValue = $state('');

	$effect(() => {
		if (form?.email) {
			emailValue = form.email;
		}
	});

	const bannerError = $derived(oauthClientError ?? form?.errors?.form ?? data.authError);

	async function handleGoogleSignIn() {
		googleLoading = true;
		oauthClientError = null;

		try {
			const supabase = getSupabaseBrowserClient();
			const redirectTo = `${window.location.origin}/auth/callback?next=/admin`;
			const { error } = await supabase.auth.signInWithOAuth({
				provider: 'google',
				options: {
					redirectTo,
					queryParams: {
						access_type: 'offline',
						prompt: 'select_account'
					}
				}
			});

			if (error) {
				oauthClientError = error.message || 'Unable to start Google sign-in.';
				googleLoading = false;
			}
		} catch {
			oauthClientError = 'Unable to connect to authentication service.';
			googleLoading = false;
		}
	}
</script>

<svelte:head>
	<title>Registrar Staff Sign In &middot; DLSL Queue</title>
</svelte:head>

<div class="mx-auto flex max-w-md flex-col gap-6 py-4 sm:py-8">
	<section class="rounded-2xl border border-line bg-surface p-6 sm:p-8">
		<div class="flex flex-col gap-1.5 border-b border-line pb-5">
			<p class="text-xs font-semibold tracking-widest text-primary uppercase">
				Registrar Staff Access
			</p>
			<h1 class="text-xl font-semibold tracking-tight text-ink">
				Sign in to Admin Console
			</h1>
			<p class="text-sm text-ink-secondary">
				Use your authorized registrar Google account to issue queue numbers and manage the live
				line.
			</p>
		</div>

		{#if bannerError}
			<div
				class="mt-5 rounded-xl border border-danger bg-danger-subtle p-3.5 text-xs text-danger"
				role="alert"
			>
				{bannerError}
			</div>
		{/if}

		<div class="mt-6 flex flex-col gap-4">
			<Button
				variant="primary"
				size="lg"
				fullWidth
				loading={googleLoading}
				onclick={handleGoogleSignIn}
			>
				Continue with Google
			</Button>

			<div class="flex items-center gap-3 py-1">
				<span class="h-px flex-1 bg-line"></span>
				<button
					type="button"
					onclick={() => (showPasswordForm = !showPasswordForm)}
					class="cursor-pointer text-xs font-medium text-ink-muted transition-colors hover:text-ink"
				>
					{showPasswordForm ? 'Hide email sign-in' : 'Or sign in with email'}
				</button>
				<span class="h-px flex-1 bg-line"></span>
			</div>

			{#if showPasswordForm}
				<form
					method="POST"
					action="?/passwordLogin"
					use:enhance={() => {
						passwordLoading = true;
						return async ({ update }) => {
							passwordLoading = false;
							await update();
						};
					}}
					class="animate-sheet-enter flex flex-col gap-4"
				>
					<Input
						id="admin-email"
						name="email"
						type="email"
						label="Registrar Email"
						autocomplete="email"
						placeholder="registrar@dlsl.edu.ph"
						bind:value={emailValue}
						error={form?.errors?.email ?? null}
						required
					/>

					<Input
						id="admin-password"
						name="password"
						type="password"
						label="Password"
						autocomplete="current-password"
						bind:value={passwordValue}
						error={form?.errors?.password ?? null}
						required
					/>

					<Button type="submit" variant="secondary" fullWidth loading={passwordLoading}>
						Sign In with Email
					</Button>
				</form>
			{/if}
		</div>
	</section>

	<p class="text-center text-xs text-ink-muted">
		Student looking for your turn?
		<a href="/" class="font-medium text-primary underline underline-offset-4">
			Return to Live Queue Board
		</a>
	</p>
</div>
