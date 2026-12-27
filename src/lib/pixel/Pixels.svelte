<script lang="ts">
	import { runs, type ColorMap } from './sprites';

	type Props = {
		map: string[];
		colors: ColorMap;
		/** px per pixel */
		size?: number;
		label?: string;
		class?: string;
	};
	let { map, colors, size = 8, label, class: cls = '' }: Props = $props();

	const w = $derived(map[0]?.length ?? 0);
	const h = $derived(map.length);
	const rects = $derived(runs(map));
</script>

<svg
	class={cls}
	width={w * size}
	height={h * size}
	viewBox="0 0 {w} {h}"
	shape-rendering="crispEdges"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	{#each rects as r, i (i)}
		<rect x={r.x} y={r.y} width={r.w} height="1" style:fill={colors[r.c] ?? 'var(--c-ink)'} />
	{/each}
</svg>
