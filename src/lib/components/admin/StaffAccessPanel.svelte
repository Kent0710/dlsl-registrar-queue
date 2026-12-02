<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Select, { type SelectOption } from '$lib/components/ui/Select.svelte';
	import type { AdminDirectoryEntry, AdminInviteRow } from '$lib/database.types';
	import { showToast } from '$lib/stores/toast.svelte';

	const ROLE_OPTIONS: readonly SelectOption<'registrar' | 'supervisor'>[] = [
		{
			value: 'registrar',
			label: 'Registrar Staff',
			description: 'Queue & Desk management only'
		},
		{
			value: 'supervisor',
			label: 'Supervisor',
			description: 'Full access including Staff Management'
		}
	];

	interface Props {
		currentUserId: string;
		directory: AdminDirectoryEntry[];
		invites: AdminInviteRow[];
		formError?: string | null;
	}

	let { currentUserId, directory, invites, formError = null }: Props = $props();

	let email = $state('');
	let displayName = $state('');
	let role = $state<'registrar' | 'supervisor'>('registrar');
	let submitting = $state(false);
</script>

<div class="flex flex-col gap-8 py-1">
	<!-- Add / Authorize Registrar Staff Form -->
	<section aria-labelledby="staff-invite-heading" class="flex flex-col gap-5">
		<div class="flex flex-col gap-1 border-b border-line pb-4">
			<p class="text-sm font-medium text-primary">Staff Access</p>
			<h1 id="staff-invite-heading" class="text-lg font-semibold tracking-tight text-ink">
				Authorize Registrar Personnel
			</h1>
			<p class="text-sm text-ink-secondary">
				Only authorized emails added here can access the Admin Console. All other Google logins
				remain regular student accounts.
			</p>
		</div>

		<form
			method="POST"
			action="?/inviteAdmin"
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					await update();
					if (result.type === 'success') {
						email = '';
						displayName = '';
						role = 'registrar';
						showToast({
							title: 'Staff access saved',
							description: 'This email is now authorized to sign in to the Admin Console.',
							tone: 'success',
							durationMs: 3500
						});
					}
				};
			}}
			class="flex flex-col gap-4"
		>
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Input
					id="staff-email-input"
					name="email"
					type="email"
					label="Staff Google Email"
					placeholder="staff@dlsl.edu.ph"
					bind:value={email}
					error={formError}
					required
				/>

				<Input
					id="staff-name-input"
					name="displayName"
					label="Display Name"
					placeholder="Maria Santos"
					bind:value={displayName}
					required
				/>
			</div>

			<Select
				id="staff-role-select"
				name="role"
				label="Role"
				bind:value={role}
				options={ROLE_OPTIONS}
			/>

			<Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
				Authorize Email
			</Button>
		</form>
	</section>

	<hr class="border-line" />

	<!-- Pending Invites -->
	{#if invites.length > 0}
		<section aria-labelledby="pending-invites-heading" class="flex flex-col gap-4">
			<div class="flex items-baseline justify-between gap-3">
				<h2 id="pending-invites-heading" class="text-base font-semibold text-ink">
					Pending Sign-In
				</h2>
				<p class="text-xs text-ink-muted tabular-nums">{invites.length} invited</p>
			</div>

			<ul class="flex flex-col gap-2.5">
				{#each invites as invite (invite.email)}
					<li
						class="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div class="flex flex-col gap-0.5">
							<span class="text-sm font-semibold text-ink">{invite.display_name}</span>
							<span class="text-xs text-ink-secondary">{invite.email}</span>
							<span class="text-xs text-ink-muted">
								{invite.role === 'supervisor' ? 'Supervisor' : 'Registrar Staff'} &middot; Waiting
								for first Google login
							</span>
						</div>

						<form method="POST" action="?/cancelInvite" use:enhance>
							<input type="hidden" name="email" value={invite.email} />
							<Button
								type="submit"
								variant="secondary"
								size="sm"
								class="text-danger hover:bg-danger-subtle hover:text-danger"
							>
								Remove Invite
							</Button>
						</form>
					</li>
				{/each}
			</ul>
		</section>

		<hr class="border-line" />
	{/if}

	<!-- Active Authorized Registrar Admins -->
	<section aria-labelledby="active-admins-heading" class="flex flex-col gap-4">
		<div class="flex items-baseline justify-between gap-3">
			<h2 id="active-admins-heading" class="text-base font-semibold text-ink">
				Authorized Accounts
			</h2>
			<p class="text-xs text-ink-muted tabular-nums">{directory.length} active</p>
		</div>

		<ul class="flex flex-col gap-2.5">
			{#each directory as member (member.user_id)}
				{@const isSelf = member.user_id === currentUserId}
				<li
					class="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between"
				>
					<div class="flex flex-col gap-0.5">
						<span class="text-sm font-semibold text-ink">{member.display_name}</span>
						<span class="text-xs text-ink-secondary">{member.email}</span>
						<span class="text-xs text-ink-muted">
							{#if member.is_master}
								Master Supervisor
							{:else if member.role === 'supervisor'}
								Supervisor
							{:else}
								Registrar Staff
							{/if}
							{#if isSelf}
								&middot; Current account
							{/if}
						</span>
					</div>

					{#if !member.is_master && !isSelf}
						<form method="POST" action="?/revokeAdmin" use:enhance>
							<input type="hidden" name="userId" value={member.user_id} />
							<Button
								type="submit"
								variant="secondary"
								size="sm"
								class="text-danger hover:bg-danger-subtle hover:text-danger"
							>
								Revoke Access
							</Button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
</div>
