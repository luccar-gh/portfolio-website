<!--
	Holds a WebGL canvas at its size while the chat behind the ruler opens or shuts, and
	scales it to its slot instead: a new drawing buffer on every frame of that glide stalled
	the globe for over a second (29 Dec 2026). Once the glide is over the canvas takes its
	slot's size, once. A transform leaves the box Threlte watches as it is, so it waits too.
	For a square slot, where a scale is exact.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { side } from '#lib/state/side.svelte.ts';

	let { children }: { children: Snippet } = $props();
	let slot = $state<HTMLElement>();
	let held = $state<{ w: number; h: number } | null>(null);
	let scale = $state(1);

	$effect(() => {
		if (!slot || !side.moving) {
			held = null;
			scale = 1;
			return;
		}
		// before the next frame: the page has not moved yet, so this is the size it had
		const r = slot.getBoundingClientRect();
		held = { w: r.width, h: r.height };
		const ro = new ResizeObserver(([e]) => {
			const { width, height } = e.contentRect;
			if (held) scale = Math.min(width / held.w, height / held.h);
		});
		ro.observe(slot);
		return () => ro.disconnect();
	});
</script>

<div class="slot" bind:this={slot}>
	<div
		class={['stage', { held }]}
		style:width={held ? `${held.w}px` : null}
		style:height={held ? `${held.h}px` : null}
		style:transform={held ? `translate(-50%, -50%) scale(${scale})` : null}
	>
		{@render children()}
	</div>
</div>

<style>
	.slot {
		position: relative;
		width: 100%;
		height: 100%;
	}
	.stage {
		width: 100%;
		height: 100%;
	}
	.stage.held {
		position: absolute;
		left: 50%;
		top: 50%;
		transform-origin: 50% 50%;
	}
</style>
