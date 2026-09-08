<script lang="ts">
	import AppShell from '$ui/components/AppShell.svelte';
	import ChatSplit from '$ui/components/notes/ChatSplit.svelte';
	import ChatPanel from '$ui/components/chat/ChatPanel.svelte';
</script>

<svelte:head>
	<title>New chat · notes/ui</title>
</svelte:head>

<AppShell active="chats">
	<ChatSplit>
		<ChatPanel />
	</ChatSplit>
</AppShell>
