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

	/** the slot's size while nothing moves: what the canvas is drawn at */
	let last = { w: 0, h: 0 };
	$effect(() => {
		if (!slot) return;
		const ro = new ResizeObserver(([e]) => {
			if (!side.moving) last = { w: e.contentRect.width, h: e.contentRect.height };
		});
		ro.observe(slot);
		return () => ro.disconnect();
	});
	// the page has its new layout already; the canvas is held before Threlte sees it
	$effect(() => {
		if (!slot || !side.moving || !last.w || !last.h) {
			held = null;
			scale = 1;
			if (slot) last = { w: slot.offsetWidth, h: slot.offsetHeight };
			return;
		}
		held = { ...last };
		scale = Math.min(slot.offsetWidth / last.w, slot.offsetHeight / last.h);
	});
</script>

<div class="slot" data-glide="scale" bind:this={slot}>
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
