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
	<title>Student Sign In &middot; DLSL Registrar Queue</title>
</svelte:head>

<AuthLanding
	mode="student"
	nextPath={data.nextPath}
	authError={data.authError}
	{form}
/>
