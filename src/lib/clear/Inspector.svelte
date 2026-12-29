<!--
	Clear-mode inspector. Hover (or tap) anything: margin, padding and content boxes, its
	measured size, the owning component, and what fits what it is: the font of text, the
	grid and inks of a pixel drawing (Kai, the shapes), the size of a picture or a canvas,
	the fill and border of a box. A drawing that has no letters says nothing of fonts
	(Carlos, 29 Dec 2026).
-->
<script lang="ts">
	import { boxOf, colorToken, fontSpec, shorthand, type Box } from './measure';

	type Rect = { x: number; y: number; w: number; h: number };
	/** a line of the tip: label, value, and maybe a second pair */
	type Row = string[];
	type Info = {
		margin: Rect;
		border: Rect;
		content: Rect;
		name: string;
		size: string;
		rows: Row[];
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

	const clear = (c: string) => !c || c === 'transparent' || /,\s*0\)$|\/\s*0\)$/.test(c);

	/** a palette slot when the color is one, else its hex */
	function token(c: string): string {
		const t = colorToken(c);
		if (t) return t;
		const m = c.match(/rgba?\(([^)]+)\)/);
		if (!m) return c;
		const [r, g, b] = m[1]
			.split(/[ ,/]+/)
			.filter(Boolean)
			.map(Number);
		return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
	}

	function bgToken(el: Element): string {
		let node: Element | null = el;
		while (node) {
			const bg = getComputedStyle(node).backgroundColor;
			if (!clear(bg)) return token(bg);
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

	/** its own letters: text right in it, or in the inline bits it is made of (a link, a b) */
	function lettered(el: Element): boolean {
		for (const n of el.childNodes) {
			if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) return true;
			if (
				n instanceof HTMLElement &&
				getComputedStyle(n).display.startsWith('inline') &&
				!n.querySelector('svg, img, canvas') &&
				n.textContent?.trim()
			)
				return true;
		}
		return false;
	}

	/** the whole drawing a shape belongs to: its outermost svg */
	function drawing(el: Element): SVGSVGElement | null {
		let s: SVGSVGElement | null =
			el instanceof SVGSVGElement ? el : el instanceof SVGElement ? el.ownerSVGElement : null;
		while (s?.ownerSVGElement) s = s.ownerSVGElement;
		return s;
	}

	/**
	 * the inks a drawing is made of, most used first: the variable a shape names when it
	 * names one (Kai's are objects, --obj-*, whose ink a page slot may share), else the slot
	 * its color matches, else the color
	 */
	function inks(svg: SVGSVGElement): string {
		const count = new Map<string, number>();
		const add = (t: string) => count.set(t, (count.get(t) ?? 0) + 1);
		for (const shape of [...svg.querySelectorAll('rect, path, circle, polygon')].slice(0, 600)) {
			const cs = getComputedStyle(shape);
			const own = shape instanceof SVGElement ? shape.style : null;
			for (const [said, c] of [
				[own?.fill || shape.getAttribute('fill'), cs.fill],
				[own?.stroke || shape.getAttribute('stroke'), cs.stroke]
			] as const) {
				if (!c || c === 'none' || clear(c) || c.startsWith('url')) continue;
				const named = said?.match(/var\((--[\w-]+)/)?.[1];
				add(named ?? token(c));
			}
		}
		const list = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
		if (!list.length) return 'none';
		return list.slice(0, 3).join(' ') + (list.length > 3 ? ` +${list.length - 3}` : '');
	}

	/** what to say about it, by what it is */
	function rows(el: Element, hovered: Element, cs: CSSStyleDeclaration, r: DOMRect): Row[] {
		const box = (): Row => [
			'pad',
			shorthand(boxOf(cs, 'padding')),
			'margin',
			shorthand(boxOf(cs, 'margin'))
		];
		if (el instanceof SVGSVGElement) {
			const vb = el.viewBox.baseVal;
			const out: Row[] = [];
			if (hovered instanceof SVGTextContentElement)
				out.push(['font', fontSpec(hovered)], ['ink', token(getComputedStyle(hovered).fill)]);
			else if (el.getAttribute('shape-rendering') === 'crispEdges' && vb?.width) {
				const cell = r.width / vb.width;
				out.push(
					['pixels', `${vb.width} × ${vb.height} · ${Math.round(cell * 10) / 10} px a pixel`],
					['inks', inks(el)]
				);
			} else
				out.push(
					['vector', vb?.width ? `viewBox ${vb.x} ${vb.y} ${vb.width} ${vb.height}` : 'no viewBox'],
					['inks', inks(el)]
				);
			out.push(box());
			return out;
		}
		if (el instanceof HTMLImageElement)
			return [
				[
					'image',
					`${el.naturalWidth} × ${el.naturalHeight} · ${(el.currentSrc.split('?')[0].split('.').pop() ?? '').slice(0, 5)}`
				],
				box()
			];
		if (el instanceof HTMLCanvasElement)
			return [
				[
					'canvas',
					`${el.width} × ${el.height} drawn · ${Math.round((el.width / (r.width || 1)) * 10) / 10}× its size`
				],
				box()
			];
		if (el instanceof HTMLVideoElement || el instanceof HTMLIFrameElement) {
			const src = el instanceof HTMLVideoElement ? el.currentSrc : el.src;
			return [['embed', src ? new URL(src, location.href).host || 'local' : 'none'], box()];
		}
		if (lettered(el) || el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)
			return [['font', fontSpec(el)], ['color', token(cs.color), 'bg', bgToken(el)], box()];
		// a box: what is drawn on it
		const border = parseFloat(cs.borderTopWidth) || 0;
		const fill = clear(cs.backgroundColor)
			? cs.backgroundImage !== 'none'
				? 'image'
				: 'none'
			: token(cs.backgroundColor);
		const radius = parseFloat(cs.borderTopLeftRadius) || 0;
		return [
			[
				'fill',
				fill,
				'border',
				border && cs.borderTopStyle !== 'none'
					? `${Math.round(border)} ${cs.borderTopStyle === 'solid' ? '' : cs.borderTopStyle + ' '}${token(cs.borderTopColor)}`
					: 'none'
			],
			...(radius ? [['radius', `${Math.round(radius)}`]] : []),
			box()
		];
	}

	function inspect(hovered: Element | null) {
		if (!hovered || SKIP.has(hovered.tagName) || hovered.closest('[data-inspector]')) {
			info = null;
			return;
		}
		// a shape is told about as the drawing it is part of
		const el = drawing(hovered) ?? hovered;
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
			rows: rows(el, hovered, cs, r)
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
		const tall = 32 + info.rows.length * 22;
		const below = info.margin.y + info.margin.h + 8;
		const y = below + tall < vh ? below : Math.max(8, info.margin.y - tall - 8);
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
			{#each info.rows as row, i (i)}
				<div class="row">
					{#each row as cell, j (j)}<span class={{ k: j % 2 === 0 }}>{cell}</span>{/each}
				</div>
			{/each}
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
