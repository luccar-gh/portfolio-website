<!--
	Always-on, quiet: a pixel ruler on the left edge (document y, 8px ticks)
	and a cursor readout. Desktop only: they live in the page margin.

	The ruler is also a divider (Carlos, 29 Dec 2026): drag it to the right and the chat
	behind it comes out, and the page moves over (state/side.svelte.ts). A click opens or
	shuts it; with the keyboard, Enter does, and the arrows make it wider or narrower.
-->
<script lang="ts">
	import { side, SIDE } from '#lib/state/side.svelte.ts';

	let scrollY = $state(0);
	let vh = $state(800);
	let cursor = $state<{ x: number; y: number } | null>(null);
	let fine = $state(false);

	$effect(() => {
		fine = matchMedia('(pointer: fine)').matches;
		vh = innerHeight;
		scrollY = window.scrollY;
	});

	const STEP = 128;
	const labels = $derived.by(() => {
		const first = Math.floor(scrollY / STEP) * STEP;
		const out: { y: number; v: number }[] = [];
		for (let v = first; v < scrollY + vh + STEP; v += STEP) out.push({ y: v - scrollY, v });
		return out;
	});

	let raf = 0;
	function onscroll() {
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(() => (scrollY = window.scrollY));
	}
	function onmove(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		// x on the page, which starts after the chat when it is open
		cursor = {
			x: Math.max(0, Math.round(e.clientX - side.push)),
			y: Math.round(e.clientY + window.scrollY)
		};
	}

	/* dragging the ruler: where it was taken, and whether it has moved yet */
	let held: { x: number; w: number; moved: boolean } | null = null;
	function grab(e: PointerEvent) {
		if (e.button !== 0) return;
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		held = { x: e.clientX, w: side.width, moved: false };
	}
	function drag(e: PointerEvent) {
		if (!held) return;
		const dx = e.clientX - held.x;
		if (!held.moved && Math.abs(dx) < 4) return;
		if (!held.moved) side.grab();
		held.moved = true;
		side.resize(held.w + dx);
	}
	function drop() {
		if (!held) return;
		if (held.moved) side.release();
		else side.toggle();
		held = null;
	}
	/** the widest the chat can be in this window */
	let most = $state<number>(SIDE.max);
	$effect(() => {
		most = side.max;
	});

	function key(e: KeyboardEvent) {
		const w = side.width;
		// the focus stays on the ruler, as on any splitter: Tab goes on into the chat
		if (e.key === 'Enter' || e.key === ' ') side.toggle(false);
		else if (e.key === 'ArrowRight') w ? side.resize(w + 8) : side.show(false);
		else if (e.key === 'ArrowLeft') w > SIDE.min ? side.resize(w - 8) : side.hide();
		else if (e.key === 'Home') side.hide();
		else if (e.key === 'End') side.resize(side.max);
		else return;
		e.preventDefault();
	}
</script>

<svelte:window
	{onscroll}
	onresize={() => {
		vh = innerHeight;
		most = side.max;
		side.fit();
	}}
	onpointermove={onmove}
/>

<!-- a focusable separator is ARIA's window splitter: it takes a pointer and keys -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class={['ruler', { held: side.dragging }]}
	role="separator"
	aria-orientation="vertical"
	aria-label="Chat"
	aria-controls="side-chat"
	aria-valuemin={0}
	aria-valuemax={most}
	aria-valuenow={side.width}
	aria-valuetext={side.open ? `Chat open, ${side.width} px` : 'Chat shut'}
	tabindex="0"
	data-x="Rulers"
	data-no-palette
	data-sfx="none"
	style:--off="{-(scrollY % 64)}px"
	onpointerdown={grab}
	onpointermove={drag}
	onpointerup={drop}
	onpointercancel={drop}
	onkeydown={key}
>
	{#each labels as l (l.v)}
		<span class="pixel n" style:top="{l.y}px" aria-hidden="true">{l.v}</span>
	{/each}
	{#if cursor}
		<span class="mark" style:top="{cursor.y - scrollY}px"></span>
	{/if}
</div>

{#if fine && cursor}
	<div class="readout pixel" aria-hidden="true">
		x {String(cursor.x).padStart(4, '0')} · y {String(cursor.y).padStart(5, '0')}
	</div>
{/if}

<style>
	.ruler {
		position: fixed;
		top: 0;
		bottom: 0;
		/* the chat's right edge when it is open, the window's when it is shut; moved, not
		   placed, so its glide is the compositor's alone */
		left: 0;
		transform: translateX(var(--side));
		/* a belt (.bleed, layout.css) stops at it */
		width: 20px;
		z-index: 40;
		display: none;
		cursor: col-resize;
		touch-action: none;
		border-right: 1px solid color-mix(in srgb, var(--c-line) 70%, transparent);
		background-image:
			linear-gradient(to bottom, var(--c-line) 1px, transparent 1px),
			linear-gradient(to bottom, var(--c-line) 1px, transparent 1px);
		background-size:
			6px 8px,
			12px 64px;
		background-repeat: repeat-y;
		background-position:
			right 0 top var(--off),
			right 0 top var(--off);
		opacity: 0.9;
	}
	@media (min-width: 60rem) {
		.ruler {
			display: block;
		}
	}
	/* taken, or reached by the keyboard: its edge turns to the redline */
	.ruler.held,
	.ruler:focus-visible {
		outline: none;
		border-right-color: var(--c-redline);
		box-shadow: inset -1px 0 0 var(--c-redline);
	}
	.n {
		position: absolute;
		left: 1px;
		transform: translateY(2px) rotate(-90deg) translateX(-100%);
		transform-origin: 0 0;
		color: var(--c-muted);
		text-transform: none;
		font-size: 11px;
		line-height: 11px;
	}
	.mark {
		position: absolute;
		right: 0;
		width: 20px;
		height: 1px;
		background: var(--c-redline);
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .ruler,
		:global(html.side-moving) .readout {
			transition: transform var(--side-ms) var(--side-ease);
		}
	}
	.readout {
		position: fixed;
		left: 28px;
		transform: translateX(var(--side));
		bottom: 12px;
		z-index: 40;
		color: var(--c-muted);
		text-transform: none;
		pointer-events: none;
		display: none;
	}
	@media (min-width: 60rem) {
		.readout {
			display: block;
		}
	}
</style>
