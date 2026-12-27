/**
 * The site behind a hero button, while the pointer rests on that button (Carlos,
 * 27 Dec 2026): Hero sets it on hover and clears it when the pointer leaves, and the
 * agent box (AgentBlock.svelte) opens it in a tab of its own for as long as it is set.
 */
/**
 * stills: the site's first screen from pnpm gen:peeks (static/peeks/), at a laptop's
 * 1280 by 800 and in a 1000 px square, for a box that is wide or about as tall as wide
 */
export type Peek = { name: string; href: string; stills: { wide: string; square: string } };

/** a real pointer that can hover, on a screen wide enough for the agent box's tabs */
export const PEEK_MEDIA = '(min-width: 44rem) and (hover: hover) and (pointer: fine)';

class Preview {
	site = $state<Peek | null>(null);
	/**
	 * Sites whose live page is loading, or loaded, out of sight in the agent box, so it is
	 * past its intro by the time the pointer reaches the button. Not for a visitor who
	 * asked for less motion or less data: they get the still alone.
	 */
	warm = $state<string[]>([]);

	warmUp(...hrefs: string[]) {
		if (!matchMedia(PEEK_MEDIA).matches) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
			return;
		for (const href of hrefs) if (!this.warm.includes(href)) this.warm.push(href);
	}

	show(e: PointerEvent, site: Peek) {
		if (e.pointerType !== 'mouse' || !matchMedia(PEEK_MEDIA).matches) return;
		this.warmUp(site.href);
		this.site = site;
	}

	hide() {
		this.site = null;
	}
}

export const preview = new Preview();
