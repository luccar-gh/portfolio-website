/**
 * An endless belt: a row that drifts left by itself, slowly. Scroll it, swipe it or
 * drag it and it goes where you take it, then picks up again a moment after you let
 * go. The row is printed several times over, so it has no ends: when the view leaves
 * the middle copy it jumps exactly one copy back, which looks the same.
 *
 * It holds still while keyboard focus is in it, while `hold()` says so, and does not
 * run off screen or in a hidden tab. `nudge` moves it one slot. Reduced motion starts
 * it paused. With `stopOnHover`, a mouse resting on it stops it too (rows of text).
 *
 * Markup: the scroller gets `bind:this={belt.el}` and `{...belt.handlers}`; inside it a
 * track holds one `.copy` per entry of `belt.copies`, and only copy 1 is read out
 * (the others get `aria-hidden` and `{@attach untab}`). The page ships copy 1 only. The other
 * copies are not inert: the edges of the view always show some of them, and a click
 * there has to work like a click on the middle copy.
 *
 * Used by the stamps (Off-screen, not on touch: an animation there) and the projects (Work).
 */
type Options = {
	/** px from one item to the next */
	slot: number;
	/** items in one copy */
	items: number;
	/** px per second */
	speed?: number;
	/** ms after a hand lets go before it drifts again */
	idle?: number;
	stopOnHover?: boolean;
	/** another reason to hold still, read every frame (a selected stamp) */
	hold?: () => boolean;
};

/** distance from one copy to the next, measured */
const period = (el: HTMLElement) => {
	const [a, b] = el.querySelectorAll<HTMLElement>('.copy');
	return a && b ? b.getBoundingClientRect().left - a.getBoundingClientRect().left : 0;
};
/** a copy that is not read out still takes clicks, but Tab skips it */
export function untab(node: HTMLElement) {
	for (const el of node.querySelectorAll<HTMLElement>(
		'a[href], button, input, select, textarea, [tabindex]'
	))
		el.tabIndex = -1;
}

/** keep the view within half a copy of the middle one */
const wrap = (x: number, w: number) => (x < w / 2 ? x + w : x >= w * 1.5 ? x - w : x);

export class Belt {
	el = $state<HTMLElement>();
	running = $state(true);
	grabbing = $state(false);
	#printed = $state(false);
	#inside = $state(false);
	#hover = $state(false);
	#seen = $state(false);
	#kick = 0; // px left to travel from nudge()
	#touched = 0; // when a hand last moved it
	#lastX = 0;
	#downX = 0;
	#dragged = false;
	#o: Required<Omit<Options, 'hold'>> & Pick<Options, 'hold'>;

	/** enough copies that a 2560 px screen never sees an end, from the middle copy */
	copies = $derived.by(() =>
		this.#printed
			? Array.from({ length: 2 + Math.ceil(2560 / (this.#o.items * this.#o.slot)) }, (_, c) => c)
			: [1]
	);

	constructor(o: Options) {
		this.#o = { speed: 22, idle: 1600, stopOnHover: false, ...o };

		$effect(() => {
			this.#printed = true;
			if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.running = false;
		});
		$effect(() => {
			const el = this.el;
			if (!el) return;
			const io = new IntersectionObserver(([e]) => (this.#seen = e.isIntersecting));
			io.observe(el);
			return () => io.disconnect();
		});
		// a new belt starts on the middle copy, first item in full
		$effect(() => {
			if (this.el && this.copies.length > 1) this.el.scrollLeft = period(this.el);
		});
		$effect(() => this.#drive());
	}

	nudge = (dir: 1 | -1) => (this.#kick += dir * this.#o.slot);

	#hand = () => (this.#touched = performance.now());

	#drive() {
		const el = this.el;
		if (!el || !this.#seen || this.copies.length < 2) return;
		const o = this.#o;
		let w = period(el);
		// start on the middle copy, moving or not (paused, reduced motion)
		let pos = w ? wrap(el.scrollLeft, w) : el.scrollLeft;
		el.scrollLeft = pos;
		let v = 0;
		let last = performance.now();
		// a scroll we did not make is a hand; either way, never let it reach an end
		const onscroll = () => {
			if (Math.abs(el.scrollLeft - pos) > 1.5) {
				this.#hand();
				pos = el.scrollLeft;
			}
			// focus scrolled the readable copy into view: jumping a copy now would leave
			// the focused item off screen. It re-centres once focus leaves.
			if (this.#inside) return;
			const x = wrap(pos, w);
			if (x !== pos) el.scrollLeft = pos = x;
		};
		const onresize = () => (w = period(el));
		el.addEventListener('scroll', onscroll, { passive: true });
		window.addEventListener('resize', onresize);
		const frame = (now: number) => {
			const dt = Math.min(0.05, (now - last) / 1000);
			last = now;
			const held = this.grabbing || now - this.#touched < o.idle;
			const still = this.#inside || this.#hover || o.hold?.() || document.hidden;
			const go = this.running && !held && !still;
			v = held ? 0 : v + ((go ? o.speed : 0) - v) * Math.min(1, dt * 3);
			if (!go && v < 0.05) v = 0;
			let k = this.#kick * Math.min(1, dt * 7);
			if (Math.abs(this.#kick - k) < 0.5) k = this.#kick;
			this.#kick -= k;
			if (v !== 0 || k !== 0 || (!this.#inside && wrap(pos, w) !== pos)) {
				pos = wrap(pos + v * dt + k, w);
				el.scrollLeft = pos;
			}
			raf = requestAnimationFrame(frame);
		};
		let raf = requestAnimationFrame(frame);
		return () => {
			cancelAnimationFrame(raf);
			el.removeEventListener('scroll', onscroll);
			window.removeEventListener('resize', onresize);
		};
	}

	/* hands: wheel and touch scroll natively ; a mouse drags */
	handlers = {
		onpointerdown: (e: PointerEvent) => {
			this.#hand();
			if (e.pointerType !== 'mouse' || e.button !== 0) return;
			this.#downX = this.#lastX = e.clientX;
			this.#dragged = false;
			this.grabbing = true;
		},
		onpointermove: (e: PointerEvent) => {
			if (!this.grabbing || !this.el) return;
			if (!this.#dragged && Math.abs(e.clientX - this.#downX) > 4) {
				this.#dragged = true;
				this.el.setPointerCapture(e.pointerId);
			}
			if (!this.#dragged) return;
			this.#hand();
			this.el.scrollLeft -= e.clientX - this.#lastX;
			this.#lastX = e.clientX;
		},
		onpointerup: () => {
			if (this.grabbing) this.#hand();
			this.grabbing = false;
		},
		onpointercancel: () => {
			this.grabbing = false;
		},
		onpointerenter: (e: PointerEvent) => {
			if (this.#o.stopOnHover && e.pointerType === 'mouse') this.#hover = true;
		},
		onpointerleave: () => {
			this.#hover = false;
		},
		onwheel: () => this.#hand(),
		// the click that ends a drag follows no link and changes no palette
		onclickcapture: (e: MouseEvent) => {
			if (!this.#dragged) return;
			this.#dragged = false;
			e.preventDefault();
			e.stopPropagation();
		},
		// keyboard focus only: a mouse that grabs a stamp to drag it focuses it too, and
		// that focus stays after the hand lets go
		onfocusin: (e: FocusEvent) => (this.#inside = (e.target as Element).matches(':focus-visible')),
		onfocusout: () => (this.#inside = false)
	};
}
