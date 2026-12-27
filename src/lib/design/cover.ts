import { PRIMARY_TONES } from './palettes.ts';

/** the primaries in the skills' order: blue circle, yellow triangle, red square */
export const PRIMARIES = PRIMARY_TONES;

/**
 * A case file's cover: the n-th primary and the text printed on it (--c-on-*, see
 * onPrimary). Pure CSS variables, so it follows the palette and steps with it.
 */
export function cover(n: number) {
	const tone = PRIMARIES[n % PRIMARIES.length];
	return { fill: `var(--c-${tone})`, text: `var(--c-on-${tone})` };
}
