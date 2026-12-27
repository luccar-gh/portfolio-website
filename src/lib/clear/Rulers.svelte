<!--
	Always-on, quiet: a pixel ruler on the left edge (document y, 8px ticks)
	and a cursor readout. Desktop only: they live in the page margin.
-->
<script lang="ts">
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
		cursor = { x: Math.round(e.clientX), y: Math.round(e.clientY + window.scrollY) };
	}
</script>

<svelte:window {onscroll} onresize={() => (vh = innerHeight)} onpointermove={onmove} />

<div class="ruler" aria-hidden="true" data-x="Rulers" style:--off="{-(scrollY % 64)}px">
	{#each labels as l (l.v)}
		<span class="pixel n" style:top="{l.y}px">{l.v}</span>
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
		left: 0;
		width: 20px;
		z-index: 40;
		pointer-events: none;
		display: none;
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
	.readout {
		position: fixed;
		left: 28px;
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
