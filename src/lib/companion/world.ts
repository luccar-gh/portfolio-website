/**
 * The page as the companion sees it: what is under a point on the screen. Lines of text,
 * pictures, controls and anything with a border or a fill are floors; the rest is air,
 * the empty end of a short line too. What moves on its own or is not part of the page
 * (the belts, the 3D scenes, the nav) is a wall: solid, never stood on. Browser only,
 * after mount.
 */
import type { Cell, Probe } from './motion.ts';

/** things drawn whole, whatever is in them */
const DRAWN = new Set(['IMG', 'PICTURE', 'SVG', 'HR', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON']);
const WALL = 'canvas, iframe, video, header, .bleed, [data-no-perch]';
/** the companion itself, and its bubble */
const SELF = '.companion';

const filled = (color: string) => !/^(transparent|rgba\(.*,\s*0\)|color\(.* \/ 0\))$/.test(color);

/** a box with nothing of its own drawn on it: no border, no fill */
function bare(el: Element) {
	const s = getComputedStyle(el);
	const border = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none';
	return !border && !filled(s.backgroundColor) && s.backgroundImage === 'none';
}

/** its own lines of text, where they are on the screen */
function lines(el: Element): DOMRect[] {
	const out: DOMRect[] = [];
	const range = document.createRange();
	for (const n of el.childNodes) {
		if (n.nodeType !== 3 || !n.textContent!.trim()) continue;
		range.selectNodeContents(n);
		out.push(...range.getClientRects());
	}
	return out;
}

type Kind = 'clear' | 'floor' | 'wall' | 'text';

/**
 * Masks seen so far, by address: the image's alpha, read once it has loaded. A logo cut out
 * of a fill (the schools' seals) is solid where the logo is, not across its box: the
 * companion stood on the air round a round seal (Carlos, 29 Dec 2026).
 */
type Alpha = { w: number; h: number; a: Uint8ClampedArray };
const masks = new Map<string, Alpha | null>();
const SIDE = 256;

function alphaOf(url: string): Alpha | null {
	if (masks.has(url)) return masks.get(url)!;
	masks.set(url, null);
	const img = new Image();
	img.onload = () => {
		const k = SIDE / Math.max(img.naturalWidth || SIDE, img.naturalHeight || SIDE);
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.round((img.naturalWidth || SIDE) * k));
		c.height = Math.max(1, Math.round((img.naturalHeight || SIDE) * k));
		const g = c.getContext('2d', { willReadFrequently: true });
		if (!g) return;
		g.drawImage(img, 0, 0, c.width, c.height);
		const data = g.getImageData(0, 0, c.width, c.height).data;
		const a = new Uint8ClampedArray(c.width * c.height);
		for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3];
		masks.set(url, { w: c.width, h: c.height, a });
	};
	img.src = url;
	return null;
}

/** a mask that lets part of its box show: its address, if it is one to read */
function maskUrl(s: CSSStyleDeclaration): string | null {
	const image = s.maskImage || s.getPropertyValue('-webkit-mask-image');
	const size = s.maskSize || s.getPropertyValue('-webkit-mask-size');
	if (size !== 'contain') return null;
	return /url\("?([^")]+)"?\)/.exec(image)?.[1] ?? null;
}

/**
 * Whether (x, y) is where a `contain` mask lets its box show, placed by its position.
 * Solid while the image loads, the box as it always was.
 */
function shows(el: Element, s: CSSStyleDeclaration, url: string, x: number, y: number) {
	const m = alphaOf(url);
	if (!m) return true;
	const r = el.getBoundingClientRect();
	const k = Math.min(r.width / m.w, r.height / m.h);
	const pos = (s.maskPosition || s.getPropertyValue('-webkit-mask-position')).split(' ');
	const part = (v: string | undefined) => (v?.endsWith('%') ? parseFloat(v) / 100 : 0.5);
	const left = r.left + (r.width - m.w * k) * part(pos[0]);
	const top = r.top + (r.height - m.h * k) * part(pos[1]);
	const ix = Math.floor((x - left) / k);
	const iy = Math.floor((y - top) / k);
	if (ix < 0 || iy < 0 || ix >= m.w || iy >= m.h) return false;
	return m.a[iy * m.w + ix] > 96;
}

/**
 * A probe for the page as it is now. Each element is judged once per probe, so make a
 * new one for each look around: the page may have changed in between.
 */
export function look(): Probe & { on(x: number, y: number): Element | null } {
	const kinds = new Map<Element, Kind>();
	const texts = new Map<Element, DOMRect[]>();
	const masked = new Map<Element, string | null>();
	const cut = (el: Element, x: number, y: number) => {
		let url = masked.get(el);
		if (url === undefined) masked.set(el, (url = maskUrl(getComputedStyle(el))));
		return url !== null && !shows(el, getComputedStyle(el), url, x, y);
	};
	const judge = (el: Element): Kind => {
		let k = kinds.get(el);
		if (k) return k;
		k = 'clear';
		if (el.closest(WALL)) k = 'wall';
		else if (DRAWN.has(el.tagName.toUpperCase())) k = 'floor';
		else {
			const s = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			// a fill as big as the screen is a background, not a thing on it
			const small = r.height < innerHeight * 0.9 && r.width < innerWidth * 0.95;
			if (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none') k = 'floor';
			else if (small && (filled(s.backgroundColor) || s.backgroundImage !== 'none')) k = 'floor';
			else if (lines(el).length) k = 'text';
		}
		kinds.set(el, k);
		return k;
	};
	const inText = (el: Element, x: number, y: number) => {
		let rs = texts.get(el);
		if (!rs) texts.set(el, (rs = lines(el)));
		return rs.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
	};
	/**
	 * The element that makes (x, y) solid, if any. The companion is never its own floor:
	 * its sprite is a button, so it is under the pointer and would count, and a jump onto
	 * its own feet left it standing on air (Carlos, 29 Dec 2026).
	 */
	const on = (x: number, y: number) => {
		const hit = document.elementsFromPoint(x, y).find((el) => !el.closest(SELF)) ?? null;
		for (let el = hit; el && el !== document.body; el = el.parentElement) {
			// a drawing is solid where it is drawn, not across its box: the pile in Anatomy
			// keeps room round it to turn in, and the companion stood on that air (Carlos,
			// 29 Dec 2026). The box itself is hit only where none of its shapes are.
			if (el === hit && el instanceof SVGSVGElement && bare(el)) continue;
			const k = judge(el);
			// a fill cut by a mask is solid only where the mask lets it show
			if (k === 'floor' && cut(el, x, y)) continue;
			if (k === 'floor' || k === 'wall' || (k === 'text' && inText(el, x, y))) return el;
		}
		return null;
	};
	const probe = (x: number, y: number): Cell => {
		const el = on(x, y);
		if (!el) return 'clear';
		return judge(el) === 'wall' ? 'wall' : 'floor';
	};
	return Object.assign(probe, { on });
}

/* how far the top of a line's box sits over its capitals and over its small letters */
const gaps = new Map<string, { cap: number; x: number }>();
let ctx: CanvasRenderingContext2D | null | undefined;

/** letters that reach the capitals' height; the rest stop at the small letters' */
const TALL = /[\p{Lu}\p{N}bdfhklt'"()[\]{}|/!?]/u;

/** the letter on the line at (x, y), if the browser can say */
function letterAt(x: number, y: number): string {
	const d = document as Document & {
		caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
	};
	let node: Node | undefined;
	let i = 0;
	const p = d.caretPositionFromPoint?.(x, y);
	if (p) [node, i] = [p.offsetNode, p.offset];
	else {
		const r = document.caretRangeFromPoint?.(x, y);
		if (r) [node, i] = [r.startContainer, r.startOffset];
	}
	const text = node?.nodeType === 3 ? node.textContent! : '';
	// the caret falls between two letters: the one under x
	const range = document.createRange();
	for (const j of [i, i - 1]) {
		if (j < 0 || j >= text.length) continue;
		range.setStart(node!, j);
		range.setEnd(node!, j + 1);
		const b = range.getBoundingClientRect();
		if (x >= b.left && x <= b.right) return text[j];
	}
	return '';
}

/**
 * Where feet go on a floor found at (x, y): on a line of text, on the letter under them,
 * its capitals' height or its small letters' (the top of a line's box is the font's
 * ascent over the baseline, the letters a little lower); on a slider, its line; on
 * anything else, its edge.
 */
export function feetOn(el: Element, x: number, y: number): number {
	// a slider is a line across its middle (Method's timeline): the feet go on the line,
	// not on the top of the box round it, which is there for the finger
	if (el instanceof HTMLInputElement && el.type === 'range') {
		const r = el.getBoundingClientRect();
		return r.top + r.height / 2 - 1;
	}
	if (DRAWN.has(el.tagName.toUpperCase()) || !lines(el).length) return y;
	const s = getComputedStyle(el);
	if (parseFloat(s.borderTopWidth) > 0 || filled(s.backgroundColor)) return y;
	const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
	let gap = gaps.get(font);
	if (!gap) {
		ctx ??= document.createElement('canvas').getContext('2d');
		if (!ctx) return y;
		ctx.font = font;
		const top = (t: string) => {
			const m = ctx!.measureText(t);
			return Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent);
		};
		gaps.set(font, (gap = { cap: top('H'), x: top('x') }));
	}
	const letter = letterAt(x, y + parseFloat(s.fontSize) * 0.6);
	return y + (TALL.test(letter) || !letter.trim() ? gap.cap : gap.x);
}

/** The bottom of the nav: the companion's head stays under it. */
export const ceiling = () =>
	document.querySelector('header.nav')?.getBoundingClientRect().bottom ?? 0;
