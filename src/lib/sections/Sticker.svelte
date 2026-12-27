<!--
	Part of the third easter egg. A pixel hand sticker gets slapped on the page when
	clicking fast trips acid mode (+layout.svelte dispatches `luccar:sticker`).
	Click a sticker to peel it off, or press Escape to peel them all.
-->
<script lang="ts">
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { hand, sticker } from '#lib/pixel/sprites.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';

	type S = { id: number; x: number; y: number; rot: number };
	let stickers = $state<S[]>([]);
	let id = 0;

	function slap(x?: number, y?: number) {
		const w = 18 * 7 + 24;
		const h = 24 * 7 + 48;
		stickers.push({
			id: id++,
			x: Math.min(Math.max(8, (x ?? innerWidth / 2) - w / 2), innerWidth - w - 8),
			y: Math.min(Math.max(8, (y ?? innerHeight / 2) - h / 2), innerHeight - h - 8),
			rot: Math.round((Math.random() * 24 - 12) / 3) * 3
		});
		if (stickers.length > 6) stickers.shift();
		sfx.play('slap');
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') stickers = [];
	}

	$effect(() => {
		const on = (e: Event) => {
			const d = (e as CustomEvent<{ x: number; y: number }>).detail;
			slap(d?.x, d?.y);
		};
		window.addEventListener('luccar:sticker', on);
		return () => window.removeEventListener('luccar:sticker', on);
	});
</script>

<svelte:window {onkeydown} />

{#each stickers as s (s.id)}
	<button
		class="sticker"
		style:left="{s.x}px"
		style:top="{s.y}px"
		style:--rot="{s.rot}deg"
		onclick={() => (stickers = stickers.filter((x) => x.id !== s.id))}
		aria-label="Sticker of a pixel hand. Click or tap to peel it off."
		data-x="Sticker"
		data-sfx="peel"
	>
		<Pixels map={hand} colors={sticker} size={7} />
		<span class="pixel cap">hola</span>
	</button>
{/each}

<style>
	.sticker {
		position: fixed;
		z-index: 90;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		padding: 12px 12px 8px;
		background: var(--obj-yellow);
		border: 2px solid var(--obj-ink);
		box-shadow: 6px 6px 0 color-mix(in srgb, var(--obj-ink) 85%, transparent);
		transform: rotate(var(--rot));
		animation: slap 260ms steps(4, end);
	}
	.cap {
		color: var(--obj-ink);
	}
	@keyframes slap {
		from {
			transform: rotate(var(--rot)) scale(1.6);
			opacity: 0;
		}
		to {
			transform: rotate(var(--rot)) scale(1);
			opacity: 1;
		}
	}
</style>
