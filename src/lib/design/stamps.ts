/**
 * How a stamp is drawn. Each place gets a Bauhaus composition built from its flag,
 * never the flag itself:
 *
 * - Shape (build): how the flag is constructed. Stripes across, stripes down, a cross,
 *   a corner field (canton), a triangle at the hoist, or one emblem on a plain field.
 *   Two stamps share a shape only when their flags share a construction.
 * - Colors: the flag's own. Ground = the widest band or the field; bars = the other bands,
 *   above or before the ground band at the top left, below or after it at the bottom right.
 * - Circle: the flag carries an emblem, a sun or stars.
 *
 * Codes match src/lib/content/offscreen.ts. Colors are official flag values.
 */
export type Build = 'across' | 'down' | 'cross' | 'corner' | 'triangle' | 'emblem';

export type Design = {
	build: Build;
	ground: string;
	/** the band above (across) or before (down) the ground band */
	before?: string;
	/** the band below (across) or after (down) the ground band */
	after?: string;
	/** the cross, the canton, the triangle, or Brazil's lozenge */
	shape?: string;
	/** a cross drawn over a wider one (Norway) */
	border?: string;
	/** where the cross meets: towards the hoist (Nordic), in the middle, or a short Swiss cross */
	at?: 'hoist' | 'middle' | 'swiss';
	/** the emblem, sun or stars, as one circle */
	emblem?: string;
};

export const builds: { id: Build; label: string }[] = [
	{ id: 'across', label: 'Stripes across' },
	{ id: 'down', label: 'Stripes down' },
	{ id: 'cross', label: 'Cross' },
	{ id: 'corner', label: 'Corner field' },
	{ id: 'triangle', label: 'Triangle' },
	{ id: 'emblem', label: 'Emblem' }
];

const W = '#FFFFFF';

export const designs: Record<string, Design> = {
	// stripes across
	AR: { build: 'across', ground: W, before: '#74ACDF', after: '#74ACDF', emblem: '#F6B40E' },
	AT: { build: 'across', ground: W, before: '#C8102E', after: '#C8102E' },
	DE: { build: 'across', ground: '#DD0000', before: '#000000', after: '#FFCE00' },
	ES: {
		build: 'across',
		ground: '#F1BF00',
		before: '#AA151B',
		after: '#AA151B',
		emblem: '#AA151B'
	},
	GI: { build: 'across', ground: W, after: '#DA000C', emblem: '#DA000C' },
	HR: { build: 'across', ground: W, before: '#E1251B', after: '#171796', emblem: '#E1251B' },
	HU: { build: 'across', ground: W, before: '#CE2939', after: '#477050' },
	ID: { build: 'across', ground: '#E70011', after: W },
	LV: { build: 'across', ground: '#9E3039', after: W },
	MC: { build: 'across', ground: '#CE1126', after: W },
	PL: { build: 'across', ground: W, after: '#DC143C' },
	SK: { build: 'across', ground: '#0B4EA2', before: W, after: '#EE1C25', emblem: '#EE1C25' },
	// stripes down
	CA: { build: 'down', ground: W, before: '#D80621', after: '#D80621', emblem: '#D80621' },
	FR: { build: 'down', ground: W, before: '#0055A4', after: '#EF4135' },
	IT: { build: 'down', ground: W, before: '#009246', after: '#CE2B37' },
	PE: { build: 'down', ground: W, before: '#D91023', after: '#D91023' },
	PT: { build: 'down', ground: '#DA291C', before: '#006600', emblem: '#FFE900' },
	VA: { build: 'down', ground: '#FFE000', after: W, emblem: '#A7A9AC' },
	// cross
	CH: { build: 'cross', ground: '#DA291C', shape: W, at: 'swiss' },
	DK: { build: 'cross', ground: '#C8102E', shape: W, at: 'hoist' },
	ENG: { build: 'cross', ground: W, shape: '#CE1124', at: 'middle' },
	// not a stamp yet: the flag beside English in Talk (Flag.svelte draws it whole)
	GB: { build: 'cross', ground: '#012169', shape: '#C8102E', border: W, at: 'middle' },
	NO: { build: 'cross', ground: '#BA0C2F', shape: '#00205B', border: W, at: 'hoist' },
	SE: { build: 'cross', ground: '#006AA7', shape: '#FECC02', at: 'hoist' },
	// corner field
	AU: { build: 'corner', ground: '#012169', shape: '#E4002B', emblem: W },
	CL: { build: 'corner', ground: W, after: '#D52B1E', shape: '#0039A6', emblem: W },
	TW: { build: 'corner', ground: '#FE0000', shape: '#000095', emblem: W },
	US: { build: 'corner', ground: '#B22234', after: W, shape: '#3C3B6E', emblem: W },
	// triangle
	CZ: { build: 'triangle', ground: W, after: '#D7141A', shape: '#11457E' },
	// emblem on a plain field
	BR: { build: 'emblem', ground: '#009C3B', shape: '#FFDF00', emblem: '#002776' },
	CN: { build: 'emblem', ground: '#EE1C25', emblem: '#FFFF00' },
	HK: { build: 'emblem', ground: '#DE2910', emblem: W },
	MO: { build: 'emblem', ground: '#00785E', emblem: W }
};

/** The six shapes in two tones, for the key. */
export const sample = (build: Build, ink: string, paper: string): Design => ({
	build,
	ground: paper,
	before: build === 'across' || build === 'down' ? ink : undefined,
	after: build !== 'emblem' && build !== 'cross' ? ink : undefined,
	shape: build === 'cross' || build === 'corner' || build === 'triangle' ? ink : undefined,
	at: 'hoist',
	emblem: build === 'emblem' ? ink : undefined
});
