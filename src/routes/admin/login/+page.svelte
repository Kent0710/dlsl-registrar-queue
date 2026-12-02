<script lang="ts">
	import AuthLanding from '$lib/components/auth/AuthLanding.svelte';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();
</script>

<svelte:head>
	<title>DLSL College Registrar Queue &middot; Staff Portal</title>
</svelte:head>

<AuthLanding mode="admin" authError={data.authError} {form} />
