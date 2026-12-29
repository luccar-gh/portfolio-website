/**
 * The page moving over for the chat, without laying it out on every frame (Carlos, 29 Dec
 * 2026). The page takes its new layout once, at the start; then every piece in sight is put
 * back where it was and slides from there to its new place. Only `translate` and `scale`
 * are animated, so the browser's compositor draws the whole glide, and everything starts on
 * the same frame with the same curve: the ruler, the column and the page keep together.
 *
 * Laying the page out on each frame instead dropped half of them, and the ruler, which was
 * already the compositor's, got home before the column did and went under it.
 */
import { flushSync } from 'svelte';

type Piece = {
	el: HTMLElement | SVGElement;
	/** the nearest piece around it: its slide already carries this one */
	parent: Piece | null;
	/** a leaf moves whole; the rest are only boxes with a line or a fill of their own */
	leaf: boolean;
	box: DOMRect;
	/** px, for a leaf of text: a title grows and shrinks with the page */
	font: number;
	dx: number;
	dy: number;
};

/** moves whole, whatever is inside: a row that runs off the page, a scene, a drawing */
const WHOLE =
	'svg, canvas, img, video, button, a, input, select, textarea, label, .bleed, [data-glide]';
/** the window's own things, that glide with the page: the ruler, the column, the readout */
const EDGE = '[data-glide-edge]';
/** what keeps its place in the window */
const APART = '.companion, .nav, [data-glide-edge], script, style';

/** the column hangs from its right edge, the ruler's: it may open at another width */
const edge = (el: HTMLElement) =>
	el.getBoundingClientRect()[el.dataset.glideEdge === 'right' ? 'right' : 'left'];

let running: Animation[] = [];
/** the belts, made longer for the glide, and what to put back */
let stretched: { el: HTMLElement; margin: string }[] = [];

const LINES = [
	'borderTopWidth',
	'borderRightWidth',
	'borderBottomWidth',
	'borderLeftWidth'
] as const;
/** how many of its sides have a line, 4 for one with a fill */
const drawn = (s: CSSStyleDeclaration) =>
	s.backgroundImage !== 'none' || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor)
		? 4
		: LINES.filter((k) => parseFloat(s[k]) > 0).length;
const DRAWING = 'svg, img, canvas, video';
/** words of its own, or in an inline child: inline boxes take no translate, their block does */
const hasText = (el: Element) =>
	[...el.childNodes].some(
		(n) =>
			(n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) ||
			(n instanceof HTMLElement &&
				!n.matches(DRAWING) &&
				getComputedStyle(n).display === 'inline' &&
				n.textContent?.trim())
	);

/** the pieces in the window, and half a window around it, top down */
function collect(): Piece[] {
	const out: Piece[] = [];
	const [from, to] = [-innerHeight / 2, innerHeight * 1.5];
	const walk = (el: Element, parent: Piece | null) => {
		if (!(el instanceof HTMLElement || el instanceof SVGElement) || el.matches(APART)) return;
		const box = el.getBoundingClientRect();
		const s = getComputedStyle(el);
		if (s.display === 'contents') {
			for (const c of el.children) walk(c, parent);
			return;
		}
		if (box.bottom < from || box.top > to || (!box.width && !box.height)) return;
		if (s.position === 'fixed') return;
		const text = hasText(el);
		const leaf =
			text ||
			!el.childElementCount ||
			el.matches(WHOLE) ||
			s.transform !== 'none' ||
			s.display.startsWith('inline') ||
			// a box drawn all round keeps what is in it, unless it is as big as the window
			(drawn(s) === 4 && box.height < innerHeight * 0.9);
		let mine = parent;
		if (leaf || drawn(s)) {
			mine = { el, parent, leaf, box, font: text ? parseFloat(s.fontSize) : 0, dx: 0, dy: 0 };
			out.push(mine);
		}
		if (!leaf) for (const c of el.children) walk(c, mine);
	};
	for (const el of document.body.children) walk(el, null);
	return out;
}

/**
 * Sent when the page has its new layout and nothing is out of its place: what measures the
 * page (a title's column, a redline) reads it then, and not while things slide (`gliding`).
 */
export const MOVED = 'luccar:moved';
export const gliding = () => running.length > 0;

/** all of it back as it is without a glide */
export function settle() {
	for (const a of running) a.cancel();
	running = [];
	for (const { el, margin } of stretched) el.style.marginRight = margin;
	stretched = [];
}

/**
 * Makes `change`, which moves the page, and glides everything in sight from where it was,
 * also when it was still on its way from the glide before.
 */
export function glide(change: () => void, ms: number, easing: string) {
	const pieces = collect();
	const edges = [...document.querySelectorAll<HTMLElement>(EDGE)].map((el) => ({
		el,
		x: edge(el)
	}));
	// what the reader has at the top of the window stays there, though lines wrap anew
	const inSight = (p: Piece) =>
		p.leaf &&
		p.box.width > 40 &&
		p.box.height > 16 &&
		p.box.top >= 64 &&
		p.box.top < innerHeight &&
		// a measure or a drawing is nobody's place on the page
		!p.el.closest('[aria-hidden="true"]');
	const anchor =
		scrollY > 0
			? pieces
					.filter(inSight)
					.reduce<Piece | null>((a, p) => (a && a.box.top <= p.box.top ? a : p), null)
			: null;

	settle();
	change();
	// what the page works out from its own size, before anything is measured here
	dispatchEvent(new Event(MOVED));
	flushSync();
	if (anchor) {
		const dy = anchor.el.getBoundingClientRect().top - anchor.box.top;
		if (Math.abs(dy) >= 1) scrollBy({ top: dy, behavior: 'instant' });
	}

	// read it all first, then animate: reading in between would lay the page out again
	const near = innerHeight / 2;
	const plans: { el: Element; frames: PropertyIndexedKeyframes }[] = [];
	const clips: { el: Element; frames: PropertyIndexedKeyframes }[] = [];
	for (const p of pieces) {
		const now = p.el.getBoundingClientRect();
		const s = getComputedStyle(p.el);
		// a title keeps its size on the way, a scene and a bare box theirs
		let kx = 1;
		let ky = 1;
		if (p.font) kx = ky = p.font / parseFloat(s.fontSize);
		else if (p.leaf && now.width && now.height && s.transform === 'none') {
			const bare = !p.el.childElementCount && !p.el.matches(WHOLE);
			if (bare || p.el.matches('[data-glide="scale"]')) {
				kx = p.box.width / now.width;
				ky = p.box.height / now.height;
			}
		}
		// lines set to the right hang from there
		const hangs = !!p.font && /^(right|end)$/.test(s.textAlign);
		p.dx = hangs ? p.box.right - now.right : p.box.left - now.left;
		// a line that wraps far away does not fly in across the window
		p.dy = Math.max(-near, Math.min(near, p.box.top - now.top));
		const x = p.dx - (p.parent?.dx ?? 0);
		const y = p.dy - (p.parent?.dy ?? 0);
		const scaled = Math.abs(kx - 1) > 0.002 || Math.abs(ky - 1) > 0.002;
		if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5 && !scaled) continue;
		// one that is already moved or scaled by its own styles keeps those
		if (s.translate !== 'none') continue;
		const frames: PropertyIndexedKeyframes = { translate: [`${x}px ${y}px`, '0px 0px'] };
		if (scaled && s.scale === 'none') {
			frames.scale = [`${kx} ${ky}`, '1 1'];
			frames.transformOrigin = ['0 0', '0 0'];
		}
		plans.push({ el: p.el, frames });
		// lines already as long as they will be: shown as far as the column has got, so two
		// columns side by side never write over each other
		const longer = now.width - p.box.width;
		if (p.font && kx === 1 && longer > 8 && !hangs && !drawn(s) && s.clipPath === 'none') {
			const cut = (r: number) => `inset(-24px ${r}px -24px -24px)`;
			clips.push({ el: p.el, frames: { clipPath: [cut(longer), cut(-24)] } });
		}
		// a belt runs off the page's right edge: longer by as much as it starts to the left
		if (p.el.matches('.bleed') && p.dx < 0) {
			const el = p.el as HTMLElement;
			stretched.push({ el, margin: el.style.marginRight });
		}
	}
	for (const { el, x } of edges) {
		const dx = x - edge(el);
		if (dx) plans.push({ el, frames: { translate: [`${dx}px 0px`, '0px 0px'] } });
	}
	const margins = stretched.map(({ el }) => ({
		el,
		to: parseFloat(getComputedStyle(el).marginRight) + pieces.find((p) => p.el === el)!.dx
	}));
	for (const { el, to } of margins) el.style.marginRight = `${to}px`;
	// apart from the slides, which the compositor runs alone
	running = [...plans, ...clips].map(({ el, frames }) =>
		el.animate(frames, { duration: ms, easing })
	);
}
