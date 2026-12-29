/**
 * The visitor's cursor: a pixel arrow in the palette's color. CSS only
 * (an SVG data URL in --cursor, one per palette), so it never lags behind the
 * pointer and costs no JavaScript.
 *
 * Color is measured, not picked: the first of red, blue, ink with 3:1 against the
 * palette's background; the outline is whichever of white or ink reads better on it.
 *
 * The arrow, the pencil and the eraser are pixel sprites (pixel/sprites.ts), drawn as
 * runs of square pixels with no smoothing (Carlos, 27 Dec 2026).
 */
import { allPalettes, contrast, defaultPalette, objects, type Palette } from './palettes';
import { arrowCursor, eraserCursor, hand, pencilCursor, runs } from '../pixel/sprites';

/** A sprite as an SVG, `size` px per pixel, each letter in its color. */
export function pixelSvg(map: string[], colors: Record<string, string>, size = 1): string {
	const w = map[0].length;
	const h = map.length;
	const rects = runs(map)
		.map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${colors[r.c]}"/>`)
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * size}" height="${h * size}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`;
}

/** The arrow tip, in px from the image's top left: the sprite's first pixel. */
export const HOTSPOT = [0, 0] as const;

export function cursorColors(p: Palette) {
	const { bg, red, blue, ink } = p.colors;
	const fill = [red, blue, ink].find((c) => contrast(c, bg) >= 3) ?? ink;
	const outline =
		contrast('#FFFFFF', fill) >= contrast(objects.ink, fill) ? '#FFFFFF' : objects.ink;
	return { fill, outline };
}

export function cursorSvg(fill: string, outline: string): string {
	return pixelSvg(arrowCursor, { o: outline, f: fill });
}

export function cursorValue(p: Palette): string {
	const { fill, outline } = cursorColors(p);
	return `url("data:image/svg+xml,${encodeURIComponent(cursorSvg(fill, outline))}") ${HOTSPOT.join(' ')}`;
}

/**
 * The pencil, for holding the click down (see Pencil.svelte). A printed object, so the
 * body keeps its colors in every palette; the lead is the cursor's own color, which is
 * also the color it draws in.
 */
/** the middle of the lead pixel, bottom left, at 2 px per pixel */
export const PENCIL_HOTSPOT = [1, 23] as const;

export function pencilSvg(lead: string): string {
	const o = objects;
	return pixelSvg(
		pencilCursor,
		{ k: o.ink, l: lead, c: o.cream, y: o.yellow, f: o.silver, r: o.red },
		2
	);
}

export function pencilValue(p: Palette): string {
	const { fill } = cursorColors(p);
	return `url("data:image/svg+xml,${encodeURIComponent(pencilSvg(fill))}") ${PENCIL_HOTSPOT.join(' ')}`;
}

/**
 * The eraser, for shaking the mouse (see Eraser.svelte, which draws it on the page
 * instead of as a CSS cursor, and grows it). A printed object in every palette: a red
 * rubber in a blue paper sleeve. ERASER_TIP is the end of the rubber in sprite pixels,
 * the middle of the square it rubs out; multiply by the pixel size it is drawn at.
 */
export const ERASER_TIP = [3, 11] as const;
export const ERASER_PIXELS = eraserCursor.length;

export function eraserSvg(): string {
	const o = objects;
	return pixelSvg(eraserCursor, { k: o.ink, r: o.red, b: o.blue, p: o.paper });
}

/**
 * The hand, over Kai only (Companion.svelte): the stickers' pointing hand, in the arrow's
 * colors, its fingertip the hotspot. The value carries its own fallback.
 */
export const HAND_HOTSPOT = [8, 0] as const;

export function handSvg(fill: string, outline: string): string {
	return pixelSvg(hand, { o: outline, s: fill, d: fill, c: fill, C: fill });
}

export function handValue(p: Palette): string {
	const { fill, outline } = cursorColors(p);
	return `url("data:image/svg+xml,${encodeURIComponent(handSvg(fill, outline))}") ${HAND_HOTSPOT.join(' ')}, pointer`;
}

/** --cursor, --pencil and --hand for every palette, injected next to the palette CSS. */
export function cursorCss(): string {
	return allPalettes
		.map((p) => {
			const selector =
				p.id === defaultPalette.id
					? `:root,:root[data-palette="${p.id}"]`
					: `:root[data-palette="${p.id}"]`;
			return `${selector}{--cursor:${cursorValue(p)};--pencil:${pencilValue(p)};--hand:${handValue(p)};}`;
		})
		.concat('.palette-fixed{--cursor:initial;--pencil:initial;--hand:initial}')
		.join('\n');
}
