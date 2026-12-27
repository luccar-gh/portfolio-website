<!--
	A small printed flag, at its own proportions, in the stamps' official colors: beside
	a school, and in the travel tally on a phone. Spain is the civil flag, without the arms.
-->
<script lang="ts" module>
	export type FlagCode = 'DK' | 'CL' | 'CH' | 'ES';
	const W: Record<FlagCode, number> = { DK: 37 / 28, CL: 1.5, CH: 1, ES: 1.5 };
	export const hasFlag = (code: string): code is FlagCode => code in W;
	/** Chile's star: five points round (6, 6) in its 12 by 12 canton */
	const star = Array.from({ length: 10 }, (_, i) => {
		const r = i % 2 ? 1.25 : 3.2;
		const a = (i * Math.PI) / 5;
		return `${(6 + r * Math.sin(a)).toFixed(2)},${(6.3 - r * Math.cos(a)).toFixed(2)}`;
	}).join(' ');
</script>

<script lang="ts">
	import { designs } from '#lib/design/stamps.ts';

	/** `height` in px; the width follows from the flag, in whole px */
	let { code, height = 12 }: { code: FlagCode; height?: number } = $props();
	const d = $derived(designs[code]);
	const size = $derived({ width: Math.round(height * W[code]), height });
</script>

{#if code === 'DK'}
	<svg class="flag" viewBox="0 0 37 28" {...size} aria-hidden="true">
		<rect width="37" height="28" fill={d.ground} />
		<rect x="12" width="4" height="28" fill={d.shape} />
		<rect y="12" width="37" height="4" fill={d.shape} />
	</svg>
{:else if code === 'CH'}
	<svg class="flag" viewBox="0 0 32 32" {...size} aria-hidden="true">
		<rect width="32" height="32" fill={d.ground} />
		<rect x="13" y="6" width="6" height="20" fill={d.shape} />
		<rect x="6" y="13" width="20" height="6" fill={d.shape} />
	</svg>
{:else if code === 'CL'}
	<svg class="flag" viewBox="0 0 36 24" {...size} aria-hidden="true">
		<rect width="36" height="24" fill={d.ground} />
		<rect y="12" width="36" height="12" fill={d.after} />
		<rect width="12" height="12" fill={d.shape} />
		<polygon points={star} fill={d.emblem} />
	</svg>
{:else}
	<svg class="flag" viewBox="0 0 36 24" {...size} aria-hidden="true">
		<rect width="36" height="24" fill={d.ground} />
		<rect width="36" height="6" fill={d.before} />
		<rect y="18" width="36" height="6" fill={d.after} />
	</svg>
{/if}

<style>
	/* an ink edge like the foil */
	.flag {
		display: block;
		flex: none;
		outline: 1px solid var(--c-ink);
	}
</style>
