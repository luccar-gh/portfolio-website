import { allPalettes, palettes, seen, type Palette } from '#lib/design/palettes.ts';
import { eggs } from './eggs.svelte.ts';

/*
 * The palette change: at once, in one frame. It was a pixel circle growing from the
 * click, with the text stepping to its new colors, but a quick click skipped it and
 * felt better, so every click is quick now (Carlos, 28 Dec 2026). One attribute on the
 * page swaps every color variable; what costs is the browser restyling the page once,
 * so printed things stay out of the palette's reach (.palette-fixed).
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

	next() {
		this.goto(this.index + 1);
	}

	goto(i: number) {
		const n = this.list.length;
		const target = ((i % n) + n) % n;
		if (target !== this.index) this.apply(target);
	}
}

export const palette = new PaletteState();

/** Read a palette slot as it is right now (for canvas / WebGL code). */
export function slot(name: keyof Palette['colors']): string {
	return palette.current.colors[name];
}
