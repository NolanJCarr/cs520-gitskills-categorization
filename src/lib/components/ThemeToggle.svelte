<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { toggleMode } from 'mode-watcher';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';
</script>

<Button variant="ghost" size="icon" onclick={toggleMode} aria-label="Toggle dark mode">
	<Sun class="dark:hidden" />
	<Moon class="hidden dark:block" />
</Button>
