<!--
	A measured dimension line between two elements, like a designer's redline.
	Place it inside the nearest positioned ancestor of both elements.
	The label is the real distance in px and in units (1u = 8px, more where the page zooms in).
-->
<script lang="ts">
	import { observe, units } from './measure';

	type Props = {
		a: HTMLElement | undefined;
		b: HTMLElement | undefined;
		axis?: 'x' | 'y';
		/** For axis y: where along x to draw (0 = a's left edge, 1 = a's right edge). */
		at?: number;
		label?: 'px' | 'both';
	};
	let { a, b, axis = 'y', at = 0, label = 'both' }: Props = $props();

	let host = $state<HTMLElement>();
	let geo = $state<{ x: number; y: number; len: number } | null>(null);

	$effect(() => {
		if (!a || !b || !host) return;
		const parent = host.offsetParent as HTMLElement | null;
		if (!parent) return;
		return observe([a, b, parent], () => {
			const pr = parent.getBoundingClientRect();
			const ra = a.getBoundingClientRect();
			const rb = b.getBoundingClientRect();
			if (axis === 'y') {
				const top = Math.min(ra.bottom, rb.bottom);
				const bottom = Math.max(ra.top, rb.top);
				const x = ra.left + ra.width * at - pr.left;
				geo = { x, y: top - pr.top, len: Math.max(0, bottom - top) };
			} else {
				const left = Math.min(ra.right, rb.right);
				const right = Math.max(ra.left, rb.left);
				// drawn above both elements, like an extension line on a spec sheet
				const y = Math.min(ra.top, rb.top) - 10 - pr.top;
				geo = { x: left - pr.left, y, len: Math.max(0, right - left) };
			}
		});
	});

	const text = $derived(
		geo
			? label === 'px'
				? `${Math.round(geo.len)}`
				: `${Math.round(geo.len)} · ${units(geo.len)}`
			: ''
	);
</script>

<span bind:this={host} class="redline" aria-hidden="true" data-axis={axis}>
	{#if geo && geo.len >= 4}
		<span
			class="line"
			style:left="{geo.x}px"
			style:top="{geo.y}px"
			style:width={axis === 'x' ? `${geo.len}px` : '1px'}
			style:height={axis === 'y' ? `${geo.len}px` : '1px'}
		>
			<span class="tag pixel">{text}</span>
		</span>
	{/if}
</span>

<style>
	.redline {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 2;
	}
	/* Too tight on phones: redlines only show there in Clear mode. */
	@media (max-width: 43.99rem) {
		:global(html:not(.clear)) .redline {
			display: none;
		}
	}
	/* the line is quieter outside Clear mode; its label never is (it is text) */
	.line {
		--ink: color-mix(in srgb, var(--c-redline) 60%, transparent);
		position: absolute;
		background: var(--ink);
	}
	:global(html.clear) .line {
		--ink: var(--c-redline);
	}
	/* end ticks */
	.line::before,
	.line::after {
		content: '';
		position: absolute;
		background: var(--ink);
	}
	[data-axis='y'] .line::before,
	[data-axis='y'] .line::after {
		left: -3px;
		width: 7px;
		height: 1px;
	}
	[data-axis='y'] .line::before {
		top: 0;
	}
	[data-axis='y'] .line::after {
		bottom: 0;
	}
	[data-axis='x'] .line::before,
	[data-axis='x'] .line::after {
		top: -3px;
		width: 1px;
		height: 7px;
	}
	[data-axis='x'] .line::before {
		left: 0;
	}
	[data-axis='x'] .line::after {
		right: 0;
	}
	.tag {
		position: absolute;
		white-space: nowrap;
		color: var(--c-redline);
		background: var(--c-bg);
		padding: 0 3px;
		text-transform: none;
	}
	[data-axis='y'] .tag {
		left: 6px;
		top: 50%;
		transform: translateY(-50%);
	}
	[data-axis='x'] .tag {
		top: -18px;
		left: 50%;
		transform: translateX(-50%);
	}
</style>
