<!--
	The visitor's name under their cursor, as in a multiplayer design tool.
	Only with a mouse, only once they typed a name in the nav. Same colors as
	the cursor itself (src/lib/design/cursor.ts), so it reads on every palette.
-->
<script lang="ts">
	import { cursorColors } from '#lib/design/cursor.ts';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { visitor } from '#lib/state/visitor.svelte.ts';

	let fine = $state(false);
	let shown = $state(false);
	let el = $state<HTMLElement>();
	let at = { x: 0, y: 0 };

	const name = $derived(visitor.name.trim());
	const colors = $derived(cursorColors(palette.current));

	$effect(() => {
		fine = matchMedia('(pointer: fine)').matches;
		visitor.load();
	});

	// a newly shown tag starts where the pointer already is
	$effect(() => {
		if (el) place();
	});

	function place() {
		if (el) el.style.transform = `translate(${at.x + 14}px, ${at.y + 22}px)`;
	}
	function onpointermove(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		at = { x: e.clientX, y: e.clientY };
		place();
		shown = true;
	}
	function onmouseout(e: MouseEvent) {
		if (!e.relatedTarget) shown = false;
	}
</script>

<svelte:window {onpointermove} {onmouseout} />

{#if fine && name}
	<div
		class={['tag', { shown }]}
		bind:this={el}
		style:background={colors.fill}
		style:color={colors.outline}
		aria-hidden="true"
		data-x="CursorTag"
	>
		{name}
	</div>
{/if}

<style>
	.tag {
		position: fixed;
		left: 0;
		top: 0;
		z-index: 95;
		pointer-events: none;
		padding: 2px 6px;
		font-family: var(--font-outside);
		font-size: 12px;
		line-height: 16px;
		font-weight: 600;
		white-space: nowrap;
		visibility: hidden;
	}
	.tag.shown {
		visibility: visible;
	}
	@media print {
		.tag {
			display: none;
		}
	}
</style>
