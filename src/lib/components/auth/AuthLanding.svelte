<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fade, fly } from 'svelte/transition';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import { getSupabaseBrowserClient } from '$lib/supabase';

	export interface AuthLandingFormState {
		email?: string;
		errors?: {
			email?: string | null;
			password?: string | null;
			form?: string | null;
		};
	}

	interface Props {
		mode: 'student' | 'admin';
		nextPath?: string;
		authError?: string | null;
		form?: AuthLandingFormState | null;
	}

	let { mode, nextPath = '/', authError = null, form = null }: Props = $props();

	let googleLoading = $state(false);
	let passwordLoading = $state(false);
	let oauthClientError = $state<string | null>(null);
	let showPasswordForm = $state(false);
	let showContact = $state(false);
	let prefersReducedMotion = $state(false);
	let emailValue = $state('');
	let passwordValue = $state('');

	onMount(() => {
		const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = motionQuery.matches;
		const handleMotionChange = (event: MediaQueryListEvent) => {
			prefersReducedMotion = event.matches;
		};
		motionQuery.addEventListener('change', handleMotionChange);
		return () => motionQuery.removeEventListener('change', handleMotionChange);
	});

	function handleWindowKeydown(event: KeyboardEvent) {
		if (showContact && event.key === 'Escape') {
			showContact = false;
		}
	}

	const isAdminMode = $derived(mode === 'admin');
	const eyebrow = 'De La Salle Lipa · College Registrar';
	const heading = $derived(
		isAdminMode ? 'Registrar Staff Portal' : 'Greetings from the DLSL College Registrar!'
	);
	const description = $derived(
		isAdminMode
			? 'Sign in with your authorized registrar account to issue queue numbers and manage live service windows.'
			: 'Welcome to the live enrollment queueing portal. Sign in with your Google account to view window updates and track your queue number.'
	);
	const formAction = $derived(
		isAdminMode ? '?/passwordLogin' : `?/passwordLogin&next=${encodeURIComponent(nextPath)}`
	);
	const emailInputId = $derived(isAdminMode ? 'admin-email' : 'student-email');
	const passwordInputId = $derived(isAdminMode ? 'admin-password' : 'student-password');
	const emailLabel = $derived(isAdminMode ? 'Registrar Email' : 'Email');
	const emailPlaceholder = $derived(
		isAdminMode ? 'registrar@dlsl.edu.ph' : 'student@dlsl.edu.ph'
	);

	$effect(() => {
		if (form?.email) {
			emailValue = form.email;
		}
		if (form?.errors?.email || form?.errors?.password || form?.errors?.form) {
			showPasswordForm = true;
		}
	});

	const bannerError = $derived(oauthClientError ?? form?.errors?.form ?? authError);

	async function handleGoogleSignIn() {
		googleLoading = true;
		oauthClientError = null;

		try {
			const supabase = getSupabaseBrowserClient();
			const targetNext = isAdminMode ? '/admin' : nextPath;
			const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(targetNext)}`;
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

<svelte:window onkeydown={handleWindowKeydown} />

<div class="relative flex flex-1 items-center overflow-hidden">
	<!-- Upper Right Contact Action -->
	<button
		type="button"
		onclick={() => (showContact = true)}
		class="absolute top-6 right-6 z-20 inline-flex min-h-10 cursor-pointer items-center text-sm font-semibold text-white drop-shadow-sm transition-opacity duration-150 hover:opacity-80 sm:top-8 sm:right-10 lg:right-16"
	>
		Contact
	</button>

	<!-- Full-Bleed Campus Background -->
	<img
		src="/images/dlsl-campus-wide.jpg"
		alt="De La Salle Lipa campus building"
		class="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
	/>

	<!-- Left-to-Right Canvas Gradient Scrim for Contrast -->
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 bg-linear-to-r from-canvas via-canvas/95 via-55% to-canvas/65 md:via-45% md:to-canvas/0"
	></div>

	<!-- Foreground Left-Aligned Content -->
	<section
		aria-labelledby="auth-landing-heading"
		class="relative z-10 mx-auto flex w-full max-w-7xl flex-col justify-center px-6 py-12 sm:px-10 lg:px-16"
	>
		<div class="flex w-full max-w-md flex-col gap-6">
				<div class="flex flex-col items-start gap-4">
					<img
						src="/images/dlsl-logo.png"
						alt="De La Salle Lipa crest"
						class="h-16 w-auto object-contain"
					/>
					<div class="flex flex-col gap-2">
						<p class="text-sm font-medium text-primary">
							{eyebrow}
						</p>
						<h1
							id="auth-landing-heading"
							class="text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
						>
							{heading}
						</h1>
						<p class="text-sm leading-relaxed text-ink-secondary">
							{description}
						</p>
					</div>
				</div>

				{#if bannerError}
					<div
						class="rounded-xl border border-danger bg-danger-subtle p-3.5 text-xs text-danger"
						role="alert"
					>
						{bannerError}
					</div>
				{/if}

				<div class="flex flex-col gap-4">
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
							action={formAction}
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
								id={emailInputId}
								name="email"
								type="email"
								label={emailLabel}
								autocomplete="email"
								placeholder={emailPlaceholder}
								bind:value={emailValue}
								error={form?.errors?.email ?? null}
								required
							/>

							<Input
								id={passwordInputId}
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

				<p class="text-center text-xs text-ink-muted">
					{#if isAdminMode}
						Student looking for your turn?
						<a href="/login" class="font-medium text-primary underline underline-offset-4">
							Go to Student Sign In
						</a>
					{:else}
						Registrar staff member?
						<a href="/admin/login" class="font-medium text-primary underline underline-offset-4">
							Sign in to Admin Console
						</a>
					{/if}
				</p>
			</div>
	</section>
</div>

{#if showContact}
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="contact-dialog-title"
		class="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
	>
		<button
			type="button"
			aria-label="Close contact dialog"
			onclick={() => (showContact = false)}
			transition:fade={{ duration: prefersReducedMotion ? 0 : 180, easing: cubicOut }}
			class="fixed inset-0 cursor-default bg-ink/40 backdrop-blur-xs"
		></button>

		<div
			in:fly={{
				y: prefersReducedMotion ? 0 : 16,
				duration: prefersReducedMotion ? 0 : 220,
				easing: cubicOut,
				opacity: 0
			}}
			out:fly={{
				y: prefersReducedMotion ? 0 : 12,
				duration: prefersReducedMotion ? 0 : 160,
				easing: cubicOut,
				opacity: 0
			}}
			class="relative z-10 w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-lg sm:p-7"
		>
			<div class="flex flex-col gap-1 border-b border-line pb-4">
				<p class="text-sm font-medium text-primary">
					De La Salle Lipa &middot; College Registrar
				</p>
				<h2 id="contact-dialog-title" class="text-xl font-semibold tracking-tight text-ink">
					Contact Information
				</h2>
			</div>

			<dl class="my-5 flex flex-col gap-4 text-sm">
				<div class="flex flex-col gap-0.5">
					<dt class="text-xs font-medium text-ink-muted">Address</dt>
					<dd class="text-ink">
						1962 J.P. Laurel National Highway, Mataas Na Lupa, Lipa City, Batangas 4217
					</dd>
				</div>
				<div class="flex flex-col gap-0.5">
					<dt class="text-xs font-medium text-ink-muted">Telephone</dt>
					<dd>
						<a href="tel:+63437565555" class="font-medium text-primary hover:underline">
							+63 (43) 756-5555
						</a>
						<span class="text-ink-secondary"> (ext. 222)</span>
					</dd>
				</div>
				<div class="flex flex-col gap-0.5">
					<dt class="text-xs font-medium text-ink-muted">Support Email</dt>
					<dd>
						<a href="mailto:helpdesk@dlsl.edu.ph" class="font-medium text-primary hover:underline">
							helpdesk@dlsl.edu.ph
						</a>
					</dd>
				</div>
				<div class="flex flex-col gap-0.5">
					<dt class="text-xs font-medium text-ink-muted">Website</dt>
					<dd>
						<a
							href="https://www.dlsl.edu.ph"
							target="_blank"
							rel="noreferrer"
							class="font-medium text-primary hover:underline"
						>
							www.dlsl.edu.ph
						</a>
					</dd>
				</div>
			</dl>

			<Button variant="primary" fullWidth onclick={() => (showContact = false)}>
				Close
			</Button>
		</div>
	</div>
{/if}
