<!--
	A stamp's picture: one Bauhaus composition per flag construction (see src/lib/design/stamps.ts).
	Bars sit top-left (the band before the ground band) and bottom-right (the band after it);
	the circle sits between them. 106 × 78 units.
-->
<script lang="ts">
	import type { Design } from '#lib/design/stamps.ts';

	let { design: d, class: cls = '' }: { design: Design; class?: string } = $props();

	const crossX = $derived(d.at === 'hoist' ? 38 : 53);
</script>

<svg class={cls} viewBox="0 0 106 78" aria-hidden="true">
	<rect width="106" height="78" fill={d.ground} />

	{#if d.build === 'down'}
		{#if d.before}<rect x="12" width="18" height="58" fill={d.before} />{/if}
		{#if d.after}<rect x="76" y="20" width="18" height="58" fill={d.after} />{/if}
	{:else if d.build !== 'cross' && d.build !== 'emblem'}
		{#if d.before}<rect y="10" width="74" height="16" fill={d.before} />{/if}
		{#if d.after}<rect x="32" y="52" width="74" height="16" fill={d.after} />{/if}
	{/if}

	{#if d.build === 'cross'}
		{#if d.at === 'swiss'}
			<rect x="45" y="15" width="16" height="48" fill={d.shape} />
			<rect x="29" y="31" width="48" height="16" fill={d.shape} />
		{:else}
			{#if d.border}
				<rect x={crossX - 13} width="26" height="78" fill={d.border} />
				<rect y="26" width="106" height="26" fill={d.border} />
			{/if}
			<rect x={crossX - (d.border ? 7 : 8)} width={d.border ? 14 : 16} height="78" fill={d.shape} />
			<rect y={d.border ? 32 : 31} width="106" height={d.border ? 14 : 16} fill={d.shape} />
		{/if}
	{:else if d.build === 'corner'}
		<rect width="46" height="40" fill={d.shape} />
		{#if d.emblem}<circle cx="23" cy="20" r="9" fill={d.emblem} />{/if}
	{:else if d.build === 'triangle'}
		<path d="M0 0 56 39 0 78Z" fill={d.shape} />
	{:else if d.build === 'emblem'}
		{#if d.shape}<path d="M53 8 94 39 53 70 12 39Z" fill={d.shape} />{/if}
		<circle cx="53" cy="39" r={d.shape ? 14 : 20} fill={d.emblem} />
	{/if}

	{#if d.emblem && (d.build === 'across' || d.build === 'down')}
		<circle cx="53" cy="39" r="13" fill={d.emblem} />
	{/if}
</svg>
