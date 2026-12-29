<!--
	A pile of slabs, drawn in isometric. Top of the pile is index 0.
	Every slab carries two piles at once: the code stack on its front faces and the
	design system on its back faces. Switching sides turns the tower 180° around its
	own axis, bottom slab first, so the other faces come round to you.
	Hover, focus or tap a slab and it slides out; arrow keys move between slabs.
-->
<script lang="ts">
	import { untrack } from 'svelte';

	export type Layer = {
		id: string;
		name: string;
		layer: string;
		version: string | null;
		why: string;
	};
	type Props = {
		/** the code stack, on the front faces */
		front: Layer[];
		/** the design system, on the back faces */
		back: Layer[];
		side: 'front' | 'back';
		selected: number;
		onselect: (i: number) => void;
		label: string;
	};
	let { front, back, side, selected, onselect, label }: Props = $props();

	// a slab is W long (x), D deep (z) and T thick, with a G gap; PULL is how far it slides out
	const W = 208;
	const D = 96;
	const T = 18;
	const G = 5;
	const PULL = 30;
	const C = Math.cos(Math.PI / 6);
	const S = 0.5;
	const PAD = 6;
	const HW = W / 2;
	const HD = D / 2;

	const n = $derived(Math.max(front.length, back.length));
	const H = $derived(n * (T + G) - G);
	// room for any angle: the slab's half-diagonal, projected, plus the pull to the left
	const REACH = Math.SQRT2 * Math.hypot(HW, HD);
	const cx = REACH * C + PULL * C + PAD;
	const vw = 2 * REACH * C + PULL * C + 2 * PAD;
	const cy = $derived(H + REACH * S + PAD);
	const vh = $derived(H + 2 * REACH * S + PULL * S + 2 * PAD);

	// isometric projection around the tower's axis: x runs down-right, z down-left, y up
	const px = (x: number, z: number) => (x - z) * C + cx;
	const py = (x: number, y: number, z: number) => (x + z) * S - y + cy;
	const pt = (x: number, y: number, z: number) =>
		`${px(x, z).toFixed(1)},${py(x, y, z).toFixed(1)}`;

	// the turn: one angle per slab, so the tower twists as it goes round
	const STAGGER = 45;
	const DUR = 620;
	const target = $derived(side === 'back' ? 180 : 0);
	let angles = $state<number[]>(untrack(() => Array(n).fill(target)));
	let turning = $state(false);

	$effect(() => {
		const to = target;
		const from = untrack(() => angles.slice());
		if (from.length !== n) {
			angles = Array(n).fill(to);
			return;
		}
		if (from.every((a) => a === to)) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			angles = from.map(() => to);
			return;
		}
		turning = true;
		// whatever stands on the tower is told it turns: Kai jumps off (Companion.svelte)
		root?.dispatchEvent(new CustomEvent('luccar:turn', { bubbles: true }));
		const t0 = performance.now();
		let raf = 0;
		const frame = (now: number) => {
			let done = true;
			angles = from.map((a, i) => {
				// bottom slab first
				const k = Math.min(1, Math.max(0, (now - t0 - (n - 1 - i) * STAGGER) / DUR));
				if (k < 1) done = false;
				const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
				// in 10° steps, like everything else that moves here
				return Math.round((a + (to - a) * e) / 10) * 10;
			});
			if (done) {
				angles = from.map(() => to);
				turning = false;
			} else raf = requestAnimationFrame(frame);
		};
		raf = requestAnimationFrame(frame);
		return () => {
			cancelAnimationFrame(raf);
			turning = false;
		};
	});

	const sel = $derived(turning ? -1 : selected);
	const current = $derived(side === 'back' ? back : front);

	type Face = {
		key: string;
		kind: 'name' | 'layer';
		points: string;
		fill: string;
		matrix: string;
		len: number;
		layer: Layer | undefined;
	};

	// light from the front left: faces turned away get a little ink mixed in
	const shade = (nx: number, nz: number, on: boolean) => {
		if (on) return 'var(--c-ink)';
		const dot = (nz - nx) / Math.SQRT2;
		// capped at 8% so the muted version text on the darkest face still reads at 4.5:1
		const k = Math.round(Math.min(8, Math.max(0, (8 * (0.7071 - dot)) / 1.4142)));
		return k ? `color-mix(in srgb, var(--c-ink) ${k}%, var(--c-surface))` : 'var(--c-surface)';
	};

	const slabs = $derived(
		Array.from({ length: n }, (_, i) => {
			const th = ((angles[i] ?? 0) * Math.PI) / 180;
			const cos = Math.cos(th);
			const sin = Math.sin(th);
			const rot = (u: number, v: number) => [u * cos - v * sin, u * sin + v * cos] as const;
			const y0 = (n - 1 - i) * (T + G);
			const y1 = y0 + T;
			const on = i === sel;
			const top = [rot(-HW, -HD), rot(HW, -HD), rot(HW, HD), rot(-HW, HD)]
				.map(([x, z]) => pt(x, y1, z))
				.join(' ');
			// four sides: ±z are the long faces with the names, ±x the short ones with the layer
			const sides = [
				{ key: 'fz', u: 0, v: 1, ext: HD, len: W, kind: 'name' as const, layer: front[i] },
				{ key: 'fx', u: 1, v: 0, ext: HW, len: D, kind: 'layer' as const, layer: front[i] },
				{ key: 'bz', u: 0, v: -1, ext: HD, len: W, kind: 'name' as const, layer: back[i] },
				{ key: 'bx', u: -1, v: 0, ext: HW, len: D, kind: 'layer' as const, layer: back[i] }
			];
			const faces: Face[] = [];
			for (const f of sides) {
				const [nx, nz] = rot(f.u, f.v);
				// only the faces turned toward you
				if (nx + nz <= 0.02) continue;
				// reading direction along the face, and its left end
				const [dx, dz] = [nz, -nx];
				const ax = nx * f.ext - (dx * f.len) / 2;
				const az = nz * f.ext - (dz * f.len) / 2;
				const bx = ax + dx * f.len;
				const bz = az + dz * f.len;
				const mid = y0 + T / 2;
				faces.push({
					key: f.key,
					kind: f.kind,
					len: f.len,
					layer: f.layer,
					points: [pt(ax, y0, az), pt(bx, y0, bz), pt(bx, y1, bz), pt(ax, y1, az)].join(' '),
					fill: shade(nx, nz, on),
					matrix: `matrix(${((dx - dz) * C).toFixed(3)} ${((dx + dz) * S).toFixed(3)} 0 1 ${px(ax, az).toFixed(1)} ${py(ax, mid, az).toFixed(1)})`
				});
			}
			return { i, top, faces, on, layer: current[i] };
		}).reverse() // paint from the bottom of the pile up
	);
	const pulled = `translate(${(-PULL * C).toFixed(1)}px, ${(PULL * S).toFixed(1)}px)`;
	// the face fits about 22 mono characters; a longer pair keeps its version on the card
	const fits = (l: Layer) => !!l.version && l.name.length + l.version.length <= 22;

	let root = $state<SVGSVGElement>();
	function key(e: KeyboardEvent, i: number) {
		const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			onselect(i);
		}
		if (!step) return;
		e.preventDefault();
		const next = Math.min(n - 1, Math.max(0, i + step));
		root?.querySelector<SVGGElement>(`[data-i="${next}"]`)?.focus();
	}
</script>

<svg
	bind:this={root}
	data-turns
	class="stack"
	viewBox="0 0 {vw.toFixed(0)} {vh.toFixed(0)}"
	role="group"
	aria-label="{label}, top to bottom. Arrow keys move between layers."
>
	{#each slabs as s (s.i)}
		<g
			class={['slab', { on: s.on }]}
			style:transform={s.on ? pulled : 'none'}
			data-i={s.i}
			role="button"
			tabindex="0"
			aria-pressed={s.on}
			aria-label={s.layer
				? `${s.layer.name}${s.layer.version ? ` ${s.layer.version}` : ''}, ${s.layer.layer}`
				: 'Empty layer'}
			onpointerenter={(e) => !turning && e.pointerType === 'mouse' && onselect(s.i)}
			onfocus={() => !turning && onselect(s.i)}
			onclick={() => !turning && onselect(s.i)}
			onkeydown={(e) => key(e, s.i)}
		>
			<polygon class="top" points={s.top} />
			{#each s.faces as f (f.key)}
				<polygon points={f.points} style:fill={f.fill} />
				{#if f.layer}
					<g transform={f.matrix}>
						{#if f.kind === 'name'}
							<text class="name" x="10" y="0" dominant-baseline="central">{f.layer.name}</text>
							{#if fits(f.layer)}
								<text
									class="ver"
									x={f.len - 10}
									y="0"
									text-anchor="end"
									dominant-baseline="central"
								>
									{f.layer.version}
								</text>
							{/if}
						{:else}
							<text class="layer" x="8" y="0" dominant-baseline="central">{f.layer.layer}</text>
						{/if}
					</g>
				{/if}
			{/each}
		</g>
	{/each}
</svg>

<style>
	.stack {
		display: block;
		width: 100%;
		max-width: 420px;
		height: auto;
		overflow: visible;
	}
	.slab {
		cursor: var(--hand, pointer);
		outline: none;
		transition: transform 180ms steps(4);
	}
	@media (prefers-reduced-motion: reduce) {
		.slab {
			transition: none;
		}
	}
	polygon {
		stroke: var(--c-ink);
		stroke-width: 1;
		stroke-linejoin: round;
	}
	.top {
		fill: var(--c-bg);
	}
	text {
		font-family: var(--font-inside);
		font-size: 11px;
		letter-spacing: 0.02em;
		fill: var(--c-ink);
	}
	.ver {
		fill: var(--c-muted);
	}
	.layer {
		font-size: 9px;
		text-transform: uppercase;
	}
	/* the one you are looking at: inked, and slid out of the pile */
	.slab.on .top {
		fill: var(--c-surface);
	}
	.slab.on text {
		fill: var(--c-bg);
	}
	.slab:focus-visible polygon {
		stroke: var(--c-redline);
		stroke-width: 2;
	}
</style>
