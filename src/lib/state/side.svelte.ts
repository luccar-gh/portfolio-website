import { glide, MOVED, settle } from './glide.ts';
import { sfx } from '#lib/sound/sfx.svelte.ts';

/**
 * The chat behind the ruler, on a desktop (Carlos, 29 Dec 2026). The ruler on the left
 * edge is a divider: drag it to the right, or click the companion, and a chat column
 * opens on the left, under the nav, while the page moves over to make room, as an
 * editor's side panel does. The nav stays across the whole window: only the ruler moves.
 * The width is --side on the root (layout.css): where the ruler stands. --push is how far
 * the page moves over (the body's left margin, where the grid begins): the same, where the
 * window leaves the page 960 px beside the chat; else 0, and the chat lies over the page,
 * as a narrow window has no room for both. Widths snap to the 8 px unit.
 */
export const SIDE = {
	/** the first time it opens */
	start: 360,
	min: 280,
	max: 560,
	/** let go narrower than this and it shuts */
	shut: 160
} as const;

const snap = (px: number) => Math.round(px / 8) * 8;

/**
 * A CSS time in ms. The build writes 440ms as .44s: read as a bare number it was under a
 * millisecond, and every glide was cut short on the live site (29 Dec 2026).
 */
export const toMs = (time: string) =>
	(parseFloat(time) || 0) * (/[\d.]\s*s\s*$/i.test(time) ? 1000 : 1);

class SideState {
	/** px; 0 is shut */
	width = $state(0);
	/** px the page moves over: the width, or 0 where the chat lies over the page */
	push = $state(0);
	/** the ruler is being dragged: the width follows the pointer, with no glide */
	dragging = $state(false);
	/** gliding open or shut (side-moving on the root, layout.css) */
	moving = $state(false);
	/** asked to open by a click or a key: the field takes the focus */
	focus = $state(false);
	/** where the page was in the window just before the chat last opened or shut */
	before = { left: 0, scroll: 0 };
	open = $derived(this.width > 0);
	#last: number = SIDE.start;
	#moving: ReturnType<typeof setTimeout> | undefined;
	/** what had the focus when it opened by a click or a key: it gets it back on shutting */
	#opener: HTMLElement | null = null;

	/**
	 * the page keeps a desktop's 960 px where the window has them, at the size it is
	 * zoomed to (layout.css): 1104 px at 115 %
	 */
	get max() {
		const zoom = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;
		const room = Math.floor((innerWidth - 960 * zoom) / 8) * 8;
		return Math.max(SIDE.min, Math.min(SIDE.max, room));
	}

	/** ms the chat takes to open or shut (--side-ms, layout.css); 0 with reduced motion */
	get ms() {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
		return toMs(getComputedStyle(document.documentElement).getPropertyValue('--side-ms'));
	}

	/**
	 * --side and --push go straight to where they end; unless a hand is dragging the ruler,
	 * everything in sight glides there (glide.ts), and side-moving is on until it has.
	 */
	#apply(w: number) {
		const was = this.width;
		const pushed = this.push;
		const push = innerWidth - w >= 960 ? w : 0;
		const root = document.documentElement;
		const ms = this.dragging || (w === was && push === pushed) ? 0 : this.ms;
		const change = () => {
			this.before = { left: pushed, scroll: scrollY };
			this.width = w;
			this.push = push;
			if (w) root.style.setProperty('--column', `${w}px`);
			root.style.setProperty('--side', `${w}px`);
			root.style.setProperty('--push', `${push}px`);
		};
		if (ms) {
			this.moving = true;
			clearTimeout(this.#moving);
			this.#moving = setTimeout(() => {
				settle();
				root.classList.remove('side-moving');
				this.moving = false;
				dispatchEvent(new Event(MOVED));
			}, ms + 60);
			glide(
				() => {
					root.classList.add('side-moving');
					change();
				},
				ms,
				getComputedStyle(root).getPropertyValue('--side-ease').trim()
			);
		} else {
			// a hand took the ruler, or the window changed, before a glide was over
			if (this.moving) {
				clearTimeout(this.#moving);
				settle();
				root.classList.remove('side-moving');
				this.moving = false;
			}
			if (w !== was || push !== pushed) change();
		}
		if (!was !== !w) sfx.play(w ? 'open' : 'close');
	}

	show(focus = true) {
		this.focus = focus;
		this.#opener = focus ? (document.activeElement as HTMLElement | null) : null;
		this.#apply(Math.min(this.#last, this.max));
	}

	/** back: the focus returns to what opened it (the ruler if that is gone) */
	hide(back = false) {
		if (this.width >= SIDE.min) this.#last = this.width;
		this.focus = false;
		this.#apply(0);
		if (!back) return;
		const to = this.#opener?.isConnected ? this.#opener : document.querySelector('.ruler');
		(to as HTMLElement | null)?.focus({ preventScroll: true });
	}

	toggle(focus = true) {
		if (this.open) this.hide();
		else this.show(focus);
	}

	/** the window got narrower: no wider than the most it allows now */
	fit() {
		if (this.width > this.max) this.resize(this.max);
		else if (this.width) this.#apply(this.width);
	}

	/** a step with the keyboard, or a drag: free between 0 and the most */
	resize(px: number) {
		this.#apply(Math.min(Math.max(snap(px), 0), this.max));
	}

	grab() {
		this.dragging = true;
		document.documentElement.classList.add('side-drag');
	}

	/** let go: too narrow shuts it, a little narrow opens it to the least */
	release() {
		this.dragging = false;
		document.documentElement.classList.remove('side-drag');
		if (this.width < SIDE.shut) this.hide();
		else if (this.width < SIDE.min) this.resize(SIDE.min);
		else this.#last = this.width;
	}
}

export const side = new SideState();
