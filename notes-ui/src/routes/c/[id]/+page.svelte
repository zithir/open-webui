<script lang="ts">
	import AppShell from '$ui/components/AppShell.svelte';
	import ChatSplit from '$ui/components/notes/ChatSplit.svelte';
	import ChatPanel from '$ui/components/chat/ChatPanel.svelte';

	let { data }: { data: { id: string } } = $props();
</script>

<svelte:head>
	<title>Chat · notes/ui</title>
</svelte:head>

<AppShell active="chats">
	<ChatSplit>
		<ChatPanel chatId={data.id} />
	</ChatSplit>
</AppShell>
