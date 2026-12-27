/**
 * The three hidden things, and which of them this visit has found. Kept in memory
 * only, on purpose: reload the page and they hide again, and so does the palette
 * they unlock. All three unlock Negativ, the secret sixth palette (palettes.ts).
 *
 * Each egg takes a primary, in the shapes' order (blue, yellow, red), so a full
 * set is the palette.
 */
export const EGGS = [
	{ id: 'pencil', name: 'The pencil', tone: 'blue' },
	{ id: 'eraser', name: 'The eraser', tone: 'yellow' },
	{ id: 'acid', name: 'Acid mode', tone: 'red' }
] as const;

export type Egg = (typeof EGGS)[number]['id'];

/**
 * The eggs are for a desktop (Carlos, 27 Dec 2026): on a touch screen or the phone
 * layout they are off, and the footer says where to find them. Colophon.svelte has the
 * same query in its CSS. Asked at the gesture, so it follows the window.
 */
export const EGGS_OFF = '(hover: none) and (pointer: coarse), (max-width: 43.98rem)';
export const eggsOff = () => matchMedia(EGGS_OFF).matches;

class Eggs {
	found = $state<Egg[]>([]);
	/** the one just found, so the footer can make it jump; cleared after */
	fresh = $state<Egg | null>(null);
	#timer: ReturnType<typeof setTimeout> | undefined;

	find(id: Egg) {
		if (this.found.includes(id)) return;
		this.found = EGGS.map((e) => e.id).filter((e) => e === id || this.found.includes(e));
		this.fresh = id;
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => (this.fresh = null), 1200);
		// the set is complete: the layout hands over the secret palette
		if (this.all) window.dispatchEvent(new CustomEvent('luccar:secret'));
	}

	get all() {
		return this.found.length === EGGS.length;
	}
}

export const eggs = new Eggs();
