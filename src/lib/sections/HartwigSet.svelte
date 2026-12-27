<!-- The Hartwig set on a strip of board, drawn as pixel-isometric voxels. -->
<script lang="ts">
	import { bounds, draw, piece, type Voxel } from '#lib/pixel/isovox.ts';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { objects } from '#lib/design/palettes.ts';

	// printed: drawn in the fixed ink of a printed object (a post-it), not the palette;
	// names: the pieces named under the board
	let { printed = false, names = true }: { printed?: boolean; names?: boolean } = $props();

	let canvas = $state<HTMLCanvasElement>();
	let fig = $state<HTMLElement>();
	let width = $state(0);
	const order = ['king', 'queen', 'bishop', 'knight', 'rook', 'pawn'] as const;

	function scene(): Voxel[] {
		const c = printed
			? { surface: objects.paper, stone: objects.line, red: objects.red }
			: palette.current.colors;
		// Hartwig's set came in natural and stained wood; here: dark wood and red.
		const dark =
			!printed && palette.current.id === 'nacht' ? palette.current.colors.stone : objects.wood;
		const vox: Voxel[] = [];
		// board: one row of 5 × 5 squares, checkered, 1 voxel thick
		for (let sq = 0; sq < order.length; sq++)
			for (let z = 0; z < 5; z++)
				for (let x = 0; x < 5; x++)
					vox.push({ x: sq * 5 + x, y: 0, z, c: sq % 2 ? c.surface : c.stone });
		order.forEach((name, i) => vox.push(...piece(name, i % 2 ? c.red : dark, i * 5, 1, 1)));
		return vox;
	}

	$effect(() => {
		if (!fig) return;
		const ro = new ResizeObserver(([e]) => (width = e.contentRect.width));
		ro.observe(fig);
		return () => ro.disconnect();
	});

	$effect(() => {
		void palette.version;
		if (!canvas || !width) return;
		const vox = scene();
		const b = bounds(vox);
		canvas.width = b.width + 2;
		canvas.height = b.height + 2;
		// whole-number scaling only, so every pixel stays a crisp square
		const scale = Math.max(1, Math.min(3, Math.floor(width / canvas.width)));
		canvas.style.width = `${canvas.width * scale}px`;
		canvas.style.height = `${canvas.height * scale}px`;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.imageSmoothingEnabled = false;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		draw(ctx, vox, -b.minX + 1, -b.minY + 1);
	});
</script>

<figure class={['set', { printed }]} data-x="HartwigSet" bind:this={fig}>
	<div class="scroll">
		<canvas bind:this={canvas}>
			Pixel-art rendering of Josef Hartwig's Bauhaus chess set: king, queen, bishop, knight, rook
			and pawn on a strip of board.
		</canvas>
	</div>
	{#if names}
		<figcaption class="pixel names">
			{#each order as n (n)}<span>{n}</span>{/each}
		</figcaption>
	{/if}
</figure>

<style>
	.set {
		margin: 0;
	}
	.scroll {
		overflow-x: auto;
	}
	canvas {
		display: block;
		image-rendering: pixelated;
		max-width: none;
	}
	.names {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		margin-top: 12px;
		color: var(--c-muted);
	}
</style>
