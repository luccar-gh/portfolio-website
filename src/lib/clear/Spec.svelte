<!--
	A measured spec label. Reads the target's computed style; never hard-coded.
	kind = 'font'    -> family weight · size/line-height · tracking
	kind = 'size'    -> width × height
	kind = 'padding' -> padding shorthand
-->
<script lang="ts">
	import { clear } from '#lib/state/clear.svelte.ts';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { boxOf, fontSpec, observe, shorthand } from './measure';

	type Props = {
		target: HTMLElement | undefined;
		kind?: 'font' | 'size' | 'padding' | 'section';
		prefix?: string;
		class?: string;
	};
	let { target, kind = 'font', prefix = '', class: cls = '' }: Props = $props();

	let text = $state('');

	function measure() {
		if (!target) return;
		const cs = getComputedStyle(target);
		const r = target.getBoundingClientRect();
		if (kind === 'font') text = fontSpec(target);
		else if (kind === 'size') text = `${Math.round(r.width)} × ${Math.round(r.height)}`;
		else if (kind === 'padding') text = `padding ${shorthand(boxOf(cs, 'padding'))}`;
		else if (kind === 'section') {
			const p = boxOf(cs, 'padding');
			const grid = target.querySelector('.cols');
			const gtc = grid ? getComputedStyle(grid).gridTemplateColumns : '';
			const cols = gtc && gtc !== 'none' ? gtc.split(' ').filter(Boolean).length : 0;
			text = `padding-block ${Math.round(p.top)}/${Math.round(p.bottom)}${cols > 1 ? ` · ${cols} col` : ''}`;
		}
	}

	$effect(() => {
		if (!target) return;
		return observe([target], measure);
	});

	// palette swaps can change weight-dependent metrics slightly; re-read, but only while
	// the label shows: a palette change is a frame that has no time to spare
	$effect(() => {
		void palette.version;
		if (clear.on) measure();
	});
</script>

<span class="pixel spec {cls}" aria-hidden="true">{prefix}{text}</span>

<style>
	.spec {
		color: var(--c-redline);
		text-transform: none;
		white-space: nowrap;
	}
</style>
