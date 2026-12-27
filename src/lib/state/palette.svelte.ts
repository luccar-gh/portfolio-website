import { allPalettes, palettes, REVEAL, seen, type Palette } from '#lib/design/palettes.ts';
import { eggs } from './eggs.svelte.ts';

/**
 * A circle made of square cells, scaled so its radius is `r` px.
 * Same number of points for every r, so CSS can interpolate between sizes:
 * the reveal grows as a chunky pixel circle instead of a smooth one.
 */
export function pixelCircle(cx: number, cy: number, r: number, cells = 9): string {
	const unit = r / cells;
	const rows: { j: number; hw: number }[] = [];
	for (let j = -cells; j < cells; j++) {
		const yc = j + 0.5;
		rows.push({ j, hw: Math.round(Math.sqrt(Math.max(0, cells * cells - yc * yc))) });
	}
	const pts: [number, number][] = [];
	for (const { j, hw } of rows) pts.push([hw, j], [hw, j + 1]);
	for (let i = rows.length - 1; i >= 0; i--) {
		const { j, hw } = rows[i];
		pts.push([-hw, j + 1], [-hw, j]);
	}
	return `polygon(${pts
		.map(([x, y]) => `${(cx + x * unit).toFixed(1)}px ${(cy + y * unit).toFixed(1)}px`)
		.join(',')})`;
}

/*
 * The palette change. No view transition: those paint a still photo of the old page,
 * so everything moving (the belt, the 3D, the blinking light) froze while the circle
 * grew. Instead the page keeps running and only the background is revealed: a layer
 * in the new background color, under all content, grows as a pixel circle from the
 * click while the page itself holds the old color. Text and objects step to their
 * new colors in the same steps (registered color variables, see paletteCss).
 */
class PaletteState {
	/** the five, and Negativ once all three eggs are found */
	list: Palette[] = $derived(eggs.all ? allPalettes : palettes);
	index = $state(0);
	current: Palette = $derived(this.list[this.index] ?? palettes[0]);
	/** Increments on every change; 3D scenes watch it to recolor. */
	version = $state(0);
	/**
	 * Negativ has been on this visit. The headline folds into the domain then, and stays
	 * folded in every palette until a reload (HeroName).
	 */
	negativeSeen = $state(false);
	/** when the last change started, to keep fast clicking snappy */
	private last = 0;
	private reveal?: { anim: Animation; done: () => void };

	private apply(i: number) {
		const n = this.list.length;
		this.index = ((i % n) + n) % n;
		this.version++;
		document.documentElement.dataset.palette = this.list[this.index].id;
		const p = this.list[this.index];
		if (p.negative) this.negativeSeen = true;
		const meta = document.querySelector('meta[name="theme-color"]');
		meta?.setAttribute('content', p.negative ? seen(p.colors.bg) : p.colors.bg);
	}

	/** end a reveal still running: its color becomes the page's */
	private settle() {
		this.reveal?.anim.cancel();
		this.reveal?.done();
	}

	next(origin?: { x: number; y: number }) {
		this.goto(this.index + 1, origin);
	}

	goto(i: number, origin?: { x: number; y: number }) {
		const n = this.list.length;
		const target = ((i % n) + n) % n;
		if (target === this.index) return;

		const root = document.documentElement;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// clicks faster than the reveal: swap at once instead of stacking reveals
		const now = performance.now();
		const quick = now - this.last < REVEAL.ms;
		this.last = now;

		if (reduce || quick || !root.animate) {
			this.settle();
			root.classList.add('palette-now');
			this.apply(target);
			getComputedStyle(root).getPropertyValue('--c-bg'); // take the new colors without stepping
			root.classList.remove('palette-now');
			return;
		}

		this.settle();
		const x = origin?.x ?? innerWidth - 120;
		const y = origin?.y ?? 32;
		const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.18;

		// the page holds the color it shows now; the new one grows over it, under everything
		root.style.background = getComputedStyle(root).getPropertyValue('--c-bg');
		// the pixel circle is cut once at full size and grown by scale: the compositor
		// does that alone, so no frame repaints the page while it grows
		const layer = document.createElement('div');
		layer.className = 'palette-reveal';
		Object.assign(layer.style, {
			left: `${x - r}px`,
			top: `${y - r}px`,
			width: `${2 * r}px`,
			height: `${2 * r}px`,
			background: this.list[target].colors.bg,
			clipPath: pixelCircle(r, r, r)
		});
		document.body.prepend(layer);
		this.apply(target);

		const grow = { transform: ['scale(0)', 'scale(1)'] };
		const timing = {
			duration: REVEAL.ms,
			easing: `steps(${REVEAL.steps}, end)`,
			fill: 'forwards'
		} as const;
		const anim = layer.animate(grow, timing);
		// Negativ: the negative itself grows in the same circle, in the same steps
		const negative = this.list[target].negative
			? document.querySelector<HTMLElement>('.negative')
			: null;
		const geometry = ['left', 'top', 'width', 'height', 'clip-path'] as const;
		let growing: Animation | undefined;
		if (negative) {
			for (const k of geometry) negative.style.setProperty(k, layer.style.getPropertyValue(k));
			growing = negative.animate(grow, timing);
		}
		const done = () => {
			if (this.reveal?.anim !== anim) return;
			this.reveal = undefined;
			root.style.removeProperty('background');
			layer.remove();
			if (negative) {
				for (const k of geometry) negative.style.removeProperty(k);
				growing?.cancel();
			}
		};
		this.reveal = { anim, done };
		anim.finished.then(done, done);
	}
}

export const palette = new PaletteState();

/** Read a palette slot as it is right now (for canvas / WebGL code). */
export function slot(name: keyof Palette['colors']): string {
	return palette.current.colors[name];
}
