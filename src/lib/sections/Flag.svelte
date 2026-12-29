<!--
	A small printed flag, at its own proportions, in the stamps' official colors: beside
	a school, in the travel tally on a phone, and beside each language in Talk (Spain for
	Spanish, the United Kingdom for English, France for French: Carlos, 29 Dec 2026). Spain is the civil flag,
	without the arms. Even: one size for a row of them, 3:2 (Spain's own), each drawn anew
	for it, never stretched, its crosses as thick for the height as on the real flag.
-->
<script lang="ts" module>
	export type FlagCode = 'DK' | 'CL' | 'CH' | 'ES' | 'GB' | 'FR';
	const W: Record<FlagCode, number> = { DK: 37 / 28, CL: 1.5, CH: 1, ES: 1.5, GB: 2, FR: 1.5 };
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

	/** `height` in px; the width follows from the flag, in whole px, or 3:2 when even */
	let {
		code,
		height = 12,
		even = false
	}: { code: FlagCode; height?: number; even?: boolean } = $props();
	const d = $derived(designs[code]);
	const size = $derived({ width: Math.round(height * (even ? 1.5 : W[code])), height });
	/* Denmark: 12 + 4 + 21 across 28 high, or a longer fly when even; the Union Flag 2:1 */
	const dk = $derived(even ? 42 : 37);
	const gb = $derived(even ? 45 : 60);
</script>

{#if code === 'DK'}
	<svg class="flag" viewBox="0 0 {dk} 28" {...size} aria-hidden="true">
		<rect width={dk} height="28" fill={d.ground} />
		<rect x="12" width="4" height="28" fill={d.shape} />
		<rect y="12" width={dk} height="4" fill={d.shape} />
	</svg>
{:else if code === 'CH'}
	<svg class="flag" viewBox="0 0 32 32" {...size} aria-hidden="true">
		<rect width="32" height="32" fill={d.ground} />
		<rect x="13" y="6" width="6" height="20" fill={d.shape} />
		<rect x="6" y="13" width="20" height="6" fill={d.shape} />
	</svg>
{:else if code === 'GB'}
	<!-- the Union Flag: the white and red saltires under the white and red cross; at this
	     size the red saltire's offset does not show, so it runs down the middle -->
	<svg class="flag" viewBox="0 0 {gb} 30" {...size} aria-hidden="true">
		<rect width={gb} height="30" fill={d.ground} />
		<path d="M0,0 L{gb},30 M{gb},0 L0,30" stroke={d.border} stroke-width="6" />
		<path d="M0,0 L{gb},30 M{gb},0 L0,30" stroke={d.shape} stroke-width="2" />
		<path d="M{gb / 2},0 v30 M0,15 h{gb}" stroke={d.border} stroke-width="10" />
		<path d="M{gb / 2},0 v30 M0,15 h{gb}" stroke={d.shape} stroke-width="6" />
	</svg>
{:else if code === 'FR'}
	<svg class="flag" viewBox="0 0 3 2" {...size} aria-hidden="true">
		<rect width="3" height="2" fill={d.ground} />
		<rect width="1" height="2" fill={d.before} />
		<rect x="2" width="1" height="2" fill={d.after} />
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
