<!--
	Clear-mode inspector. Hover (or tap) anything: margin, padding and content
	boxes, measured size, font, color tokens and the owning component.
-->
<script lang="ts">
	import { boxOf, colorToken, fontSpec, shorthand, type Box } from './measure';

	type Rect = { x: number; y: number; w: number; h: number };
	type Info = {
		margin: Rect;
		border: Rect;
		content: Rect;
		name: string;
		size: string;
		font: string;
		color: string;
		bg: string;
		pad: string;
		mar: string;
	};

	let info = $state<Info | null>(null);
	let vw = $state(1024);
	let vh = $state(768);

	const SKIP = new Set(['HTML', 'BODY']);

	function grow(r: DOMRect, b: Box): Rect {
		return {
			x: r.left - b.left,
			y: r.top - b.top,
			w: r.width + b.left + b.right,
			h: r.height + b.top + b.bottom
		};
	}
	function shrink(r: DOMRect, b: Box, border: Box): Rect {
		return {
			x: r.left + b.left + border.left,
			y: r.top + b.top + border.top,
			w: r.width - b.left - b.right - border.left - border.right,
			h: r.height - b.top - b.bottom - border.top - border.bottom
		};
	}

	function bgToken(el: Element): string {
		let node: Element | null = el;
		while (node) {
			const bg = getComputedStyle(node).backgroundColor;
			if (bg && !bg.endsWith(', 0)') && bg !== 'transparent') return colorToken(bg) ?? bg;
			node = node.parentElement;
		}
		return '--c-bg';
	}

	function label(el: Element): string {
		const owner = el.closest('[data-x]')?.getAttribute('data-x');
		const cls = [...el.classList].find((c) => !c.startsWith('svelte-') && c.length < 18);
		const tag = el.tagName.toLowerCase() + (cls ? `.${cls}` : '');
		return owner ? `<${owner}> ${tag}` : tag;
	}

	function inspect(el: Element | null) {
		if (!el || SKIP.has(el.tagName) || el.closest('[data-inspector]')) {
			info = null;
			return;
		}
		const cs = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		const m = boxOf(cs, 'margin');
		const p = boxOf(cs, 'padding');
		const border: Box = {
			top: parseFloat(cs.borderTopWidth) || 0,
			right: parseFloat(cs.borderRightWidth) || 0,
			bottom: parseFloat(cs.borderBottomWidth) || 0,
			left: parseFloat(cs.borderLeftWidth) || 0
		};
		info = {
			margin: grow(r, m),
			border: { x: r.left, y: r.top, w: r.width, h: r.height },
			content: shrink(r, p, border),
			name: label(el),
			size: `${Math.round(r.width)} × ${Math.round(r.height)}`,
			font: fontSpec(el),
			color: colorToken(cs.color) ?? cs.color,
			bg: bgToken(el),
			pad: shorthand(p),
			mar: shorthand(m)
		};
	}

	function onmove(e: PointerEvent) {
		if (e.pointerType === 'touch') return;
		vw = innerWidth;
		vh = innerHeight;
		inspect(document.elementFromPoint(e.clientX, e.clientY));
	}
	function ondown(e: PointerEvent) {
		if (e.pointerType !== 'touch') return;
		vw = innerWidth;
		vh = innerHeight;
		inspect(document.elementFromPoint(e.clientX, e.clientY));
	}

	function ring(outer: Rect, inner: Rect): string {
		const r = (q: Rect) => `M${q.x} ${q.y}h${q.w}v${q.h}h${-q.w}z`;
		return r(outer) + r(inner);
	}

	const tip = $derived.by(() => {
		if (!info) return null;
		const w = 300;
		const below = info.margin.y + info.margin.h + 8;
		const y = below + 96 < vh ? below : Math.max(8, info.margin.y - 104);
		const x = Math.min(Math.max(8, info.border.x), vw - w - 8);
		return { x, y, w };
	});
</script>

<svelte:window onpointermove={onmove} onpointerdown={ondown} onscroll={() => (info = null)} />

{#if info}
	<svg class="boxes" width={vw} height={vh} aria-hidden="true" data-inspector>
		<path class="margin" d={ring(info.margin, info.border)} fill-rule="evenodd" />
		<path class="padding" d={ring(info.border, info.content)} fill-rule="evenodd" />
		<rect
			class="content"
			x={info.content.x + 0.5}
			y={info.content.y + 0.5}
			width={Math.max(0, info.content.w - 1)}
			height={Math.max(0, info.content.h - 1)}
		/>
	</svg>
	{#if tip}
		<div
			class="tip pixel"
			style:left="{tip.x}px"
			style:top="{tip.y}px"
			style:width="{tip.w}px"
			data-inspector
			aria-hidden="true"
		>
			<div class="row head"><span>{info.name}</span><span>{info.size}</span></div>
			<div class="row"><span class="k">font</span><span>{info.font}</span></div>
			<div class="row">
				<span class="k">color</span><span>{info.color}</span><span class="k">bg</span><span>
					{info.bg}
				</span>
			</div>
			<div class="row">
				<span class="k">pad</span><span>{info.pad}</span><span class="k">margin</span><span>
					{info.mar}
				</span>
			</div>
		</div>
	{/if}
{/if}

<style>
	.boxes {
		position: fixed;
		inset: 0;
		z-index: 70;
		pointer-events: none;
	}
	.margin {
		fill: color-mix(in srgb, var(--c-yellow) 38%, transparent);
	}
	.padding {
		fill: color-mix(in srgb, var(--c-blue) 22%, transparent);
	}
	.content {
		fill: none;
		stroke: var(--c-redline);
		stroke-width: 1;
		stroke-dasharray: 3 2;
	}
	.tip {
		position: fixed;
		z-index: 71;
		pointer-events: none;
		background: var(--c-ink);
		color: var(--c-bg);
		padding: 8px;
		text-transform: none;
		box-shadow: 3px 3px 0 var(--c-redline);
	}
	.row {
		display: flex;
		gap: 8px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.head {
		justify-content: space-between;
		margin-bottom: 4px;
		color: var(--c-bg);
	}
	/* labels are told apart by case, not by fading (fading fails contrast in Rot) */
	.k {
		text-transform: uppercase;
		min-width: 40px;
	}
</style>
