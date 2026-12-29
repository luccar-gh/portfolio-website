import { palette } from '#lib/state/palette.svelte.ts';
import { gliding, MOVED } from '#lib/state/glide.ts';
import { hexToRgb, type PaletteSlot } from '#lib/design/palettes.ts';

/** the unit as drawn now: 8 px, more on a wide screen that zooms in (layout.css) */
function unit(): number {
	if (typeof document === 'undefined') return 8;
	return parseFloat(getComputedStyle(document.documentElement).fontSize) / 2 || 8;
}

/** 24 -> "3u", 20 -> "2.5u" (at the base size). */
export function units(px: number): string {
	const u = Math.round((px / unit()) * 100) / 100;
	return `${u}u`;
}

export function round(n: number): number {
	return Math.round(n);
}

const GENERIC = /^(sans-serif|serif|monospace|system-ui|ui-[a-z-]+|cursive|fantasy)$/;
const local = new Map<string, boolean>();

/**
 * Is this family really drawing text here? Web fonts: loaded. Installed fonts:
 * a probe string measures differently than with the generic fallbacks alone.
 */
function renders(family: string): boolean {
	if (GENERIC.test(family)) return true;
	const web = [...(document.fonts ?? [])].filter((f) => f.family.replace(/["']/g, '') === family);
	if (web.length) return web.some((f) => f.status === 'loaded');
	if (local.has(family)) return local.get(family)!;
	const ctx = document.createElement('canvas').getContext('2d');
	const probe = 'mmmmmmmmmmlli10OQ@#';
	const found =
		!!ctx &&
		['monospace', 'serif'].some((base) => {
			ctx.font = `72px ${base}`;
			const plain = ctx.measureText(probe).width;
			ctx.font = `72px "${family}", ${base}`;
			return ctx.measureText(probe).width !== plain;
		});
	local.set(family, found);
	return found;
}

/** The family the browser actually uses from a font stack, not the first one listed. */
export function renderedFamily(stack: string): string {
	const names = stack.split(',').map((f) => f.replace(/["']/g, '').trim());
	const used = names.find(renders) ?? names[0];
	return used.replace(/ Variable$/, '');
}

const cleanFamily = renderedFamily;

/** "Schibsted Grotesk 820 · 200/172 · −0.052em", measured from the element. */
export function fontSpec(el: Element): string {
	const cs = getComputedStyle(el);
	const size = parseFloat(cs.fontSize);
	const lh = cs.lineHeight === 'normal' ? 'normal' : String(round(parseFloat(cs.lineHeight)));
	const ls = parseFloat(cs.letterSpacing);
	const em = Number.isNaN(ls) || ls === 0 ? 0 : ls / size;
	const tracking =
		em === 0 ? '0' : `${em > 0 ? '+' : '−'}${Math.abs(em).toFixed(3).replace(/0+$/, '')}em`;
	return `${cleanFamily(cs.fontFamily)} ${cs.fontWeight} · ${round(size)}/${lh} · ${tracking}`;
}

/** Which palette slot does this computed color come from? */
export function colorToken(cssColor: string): string | null {
	const m = cssColor.match(/rgba?\(([^)]+)\)/);
	if (!m) return null;
	const [r, g, b, a] = m[1]
		.split(/[ ,/]+/)
		.filter(Boolean)
		.map(Number);
	if (a === 0) return null;
	const colors = palette.current.colors;
	for (const [slot, hex] of Object.entries(colors) as [PaletteSlot, string][]) {
		const [hr, hg, hb] = hexToRgb(hex);
		if (Math.abs(hr - r) <= 1 && Math.abs(hg - g) <= 1 && Math.abs(hb - b) <= 1) {
			return `--c-${slot}`;
		}
	}
	return null;
}

export type Box = { top: number; right: number; bottom: number; left: number };

export function boxOf(cs: CSSStyleDeclaration, prop: 'margin' | 'padding'): Box {
	return {
		top: parseFloat(cs.getPropertyValue(`${prop}-top`)) || 0,
		right: parseFloat(cs.getPropertyValue(`${prop}-right`)) || 0,
		bottom: parseFloat(cs.getPropertyValue(`${prop}-bottom`)) || 0,
		left: parseFloat(cs.getPropertyValue(`${prop}-left`)) || 0
	};
}

/** "24 32" style shorthand for a box. */
export function shorthand(b: Box): string {
	const v = [b.top, b.right, b.bottom, b.left].map(round);
	if (v.every((x) => x === v[0])) return `${v[0]}`;
	if (v[0] === v[2] && v[1] === v[3]) return `${v[0]} ${v[1]}`;
	return v.join(' ');
}

/**
 * Run `fn` now, on resize, on font load and once the chat has moved the page; never while
 * things slide, out of their places. Returns cleanup.
 */
export function observe(targets: Element[], fn: () => void): () => void {
	const ro = new ResizeObserver(() => !gliding() && fn());
	targets.forEach((t) => ro.observe(t));
	const onResize = () => fn();
	window.addEventListener('resize', onResize);
	window.addEventListener(MOVED, onResize);
	document.fonts?.ready.then(fn);
	fn();
	return () => {
		ro.disconnect();
		window.removeEventListener('resize', onResize);
		window.removeEventListener(MOVED, onResize);
	};
}
