/**
 * Palettes. Single source of truth: the CSS variables, the contrast test,
 * the Anatomy section and the 3D scenes all read from here.
 *
 * Semantic slots, not literal colors: in the "rot" palette the `red` slot is
 * paper, because a red square on a red page would disappear.
 */
export type PaletteSlot =
	| 'bg'
	| 'surface'
	| 'ink'
	| 'muted'
	| 'line'
	| 'red'
	| 'yellow'
	| 'blue'
	/** annotations, specs and the focus ring: text, so ≥ 4.5:1 on bg and surface */
	| 'redline'
	| 'stone'
	| 'sea'
	| 'land'
	/**
	 * globe: countries I have been to. Rule: page, sea and visited are always
	 * three different Bauhaus primaries (a neutral page leaves blue sea, red visited).
	 */
	| 'visited'
	/** globe: the selected country and the pin's head. Black in every palette: one
	 * selection, one color */
	| 'picked';

export type Palette = {
	id: 'paper' | 'rot' | 'gelb' | 'blau' | 'nacht' | 'negativ';
	name: string;
	/** shown through the negative layer: inverted, its hue drifting (Negativ) */
	negative?: true;
	/** One-line note shown in the Anatomy section. */
	note: string;
	colors: Record<PaletteSlot, string>;
};

const PAPER = '#F4F0E6';
const INK = '#141414';

export const palettes: Palette[] = [
	{
		id: 'blau',
		name: 'Blau',
		note: 'Bauhaus blue. Paper ink, the blue slot becomes paper.',
		colors: {
			bg: '#1C3F8F',
			surface: '#193880',
			ink: PAPER,
			muted: '#C9D3EA',
			line: '#4D69AA',
			red: '#E0483A',
			yellow: '#F1B81C',
			blue: PAPER,
			redline: '#F1B81C',
			stone: PAPER,
			sea: '#D3382B',
			land: PAPER,
			visited: '#F1B81C',
			picked: INK
		}
	},
	{
		id: 'gelb',
		name: 'Gelb',
		note: 'Bauhaus yellow. Black ink, the yellow slot becomes ink.',
		colors: {
			bg: '#F1B81C',
			surface: '#E5AC12',
			ink: INK,
			muted: '#4A3B0E',
			line: '#C99412',
			red: '#B92A1F',
			yellow: INK,
			blue: '#1F4CA6',
			redline: '#861A12',
			stone: PAPER,
			sea: '#1F4CA6',
			land: PAPER,
			visited: '#E0483A',
			picked: INK
		}
	},
	{
		id: 'rot',
		name: 'Rot',
		note: 'Bauhaus red. The red slot becomes paper.',
		colors: {
			bg: '#B92A1F',
			surface: '#A92418',
			ink: PAPER,
			muted: '#F4DCD5',
			line: '#D4685D',
			red: PAPER,
			yellow: '#F1B81C',
			blue: '#16336F',
			redline: '#FADF7A',
			stone: PAPER,
			sea: '#16336F',
			land: PAPER,
			visited: '#F1B81C',
			picked: INK
		}
	},
	{
		id: 'paper',
		name: 'Paper',
		note: 'Warm paper, black ink, the three primaries as they are.',
		colors: {
			bg: PAPER,
			surface: '#EAE5D8',
			ink: INK,
			muted: '#5C574D',
			line: '#CFC8B8',
			red: '#D3382B',
			yellow: '#F1B81C',
			blue: '#1F4CA6',
			redline: '#B82E22',
			stone: '#FBF8F1',
			sea: '#1F4CA6',
			land: '#F4F0E6',
			visited: '#D3382B',
			picked: INK
		}
	},
	{
		id: 'nacht',
		name: 'Nacht',
		note: 'Near-black page, paper ink, the primaries brightened to read on it.',
		colors: {
			bg: '#131313',
			surface: '#1C1C1B',
			ink: '#EFEAE0',
			muted: '#A29D92',
			line: '#3A3935',
			red: '#E5493B',
			yellow: '#F1BE2C',
			blue: '#4F7FE3',
			redline: '#EE5546',
			stone: '#EFEAE0',
			sea: '#1D3F8F',
			land: '#EFEAE0',
			visited: '#E5493B',
			picked: INK
		}
	}
];

/**
 * The secret one: Negativ, unlocked by finding all three easter eggs (state/eggs.svelte.ts),
 * gone again on reload. Its slots are Blau's, but the page is shown as a photographic
 * negative: one layer over everything inverts it, photos, 3D and printed objects
 * included, and turns its hue a step a second, a slow acid (`.negative` in
 * +layout.svelte). Only the redline is its own, picked to read once inverted.
 * `seen()` says what any slot looks like at any step; the tests check every step.
 */
export const negativ: Palette = {
	id: 'negativ',
	name: 'Negativ',
	note: 'The secret one, for all three eggs. Blau as a film negative, its hue never still.',
	negative: true,
	colors: { ...palettes[0].colors, redline: '#85EDF7' }
};

/** every palette the CSS knows, the secret one last */
export const allPalettes: Palette[] = [...palettes, negativ];

/** Negativ's drift: one turn of the hue wheel in this many steps, one step a second. */
export const DRIFT = { steps: 30, ms: 30_000 } as const;

/** A color as a negative shows it: CSS invert(1). */
export function invert(hex: string): string {
	return toHex(hexToRgb(hex).map((v) => 255 - v) as [number, number, number]);
}

/** A color after CSS hue-rotate(deg): the Filter Effects matrix, on sRGB values. */
export function hueRotate(hex: string, deg: number): string {
	const a = (deg * Math.PI) / 180;
	const c = Math.cos(a);
	const s = Math.sin(a);
	const m = [
		[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928],
		[0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283],
		[0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072]
	];
	const rgb = hexToRgb(hex);
	return toHex(
		m.map((row) => row.reduce((sum, k, i) => sum + k * rgb[i], 0)) as [number, number, number]
	);
}

/** What a slot of a negative palette looks like at step `k` of the drift. */
export const seen = (hex: string, k = 0) => hueRotate(invert(hex), (360 / DRIFT.steps) * k);

// Blau opens the site (Carlos, Dec 2026). The order is the shapes' order, which is
// Kandinsky's and the skills': blue circle (Taste), yellow triangle (Vision), red
// square (Agency). Then the two neutrals: paper, and ink (Judgment).
export const defaultPalette = palettes[0];

/**
 * Printed things (stamps, stickers, the dark wood of the chess set) are objects
 * on the page, not part of it: they keep their colors in every palette.
 * Emitted as --obj-* variables.
 */
export const objects = {
	ink: '#141414',
	muted: '#5C574D',
	paper: '#FBF8F1',
	line: '#CFC8B8',
	red: '#D3382B',
	yellow: '#F1B81C',
	blue: '#1F4CA6',
	'blue-dark': '#16336F',
	wood: '#2A2723',
	// stamp stock: cream = visited, gold = citizen, silver = resident, bronze = lived there.
	// The -dark tone is the stamp's perforated edge.
	cream: '#F3E3B8',
	'cream-dark': '#9A7A40',
	gold: '#E2BE57',
	'gold-light': '#F6E3A1',
	'gold-dark': '#9C7618',
	silver: '#CDD2D8',
	'silver-light': '#F0F2F4',
	'silver-dark': '#7F8790',
	bronze: '#D29A6E',
	'bronze-light': '#EECBA8',
	'bronze-dark': '#8A5530'
} as const;

/** The paper stocks objects come in (post-its, patches). */
export type Stock = 'yellow' | 'cream' | 'blue' | 'red';

/** What is printed on each stock: ink on the light ones, paper on the dark ones. */
export const printedOn = {
	yellow: 'ink',
	cream: 'ink',
	blue: 'paper',
	red: 'paper'
} as const satisfies Record<Stock, 'ink' | 'paper'>;

/** a palette is dark when its ink is lighter than its page: native scrollbars and form
 * controls follow (Blau, Rot and Nacht) */
export const isDark = (p: Palette) => luminance(p.colors.ink) > luminance(p.colors.bg);

export function paletteById(id: string): Palette {
	return allPalettes.find((p) => p.id === id) ?? defaultPalette;
}

/** A palette's color variables, name and value: what its CSS sets on the page. */
function paletteVars(p: Palette): [string, string][] {
	return [
		...Object.entries(p.colors),
		...PRIMARY_TONES.map((t) => [`on-${t}`, onPrimary(p.colors, t)])
	].map(([slot, value]) => [`--c-${slot}`, value]);
}

/**
 * The palette as CSS, injected once in the layout (prerendered, no flash). Every color
 * slot is a registered <color>, for the browser to keep as a color rather than text.
 */
export function paletteCss(): string {
	const slots = paletteVars(palettes[0]).map(([v]) => v);
	const registered = slots
		.map((v) => `@property ${v}{syntax:'<color>';inherits:true;initial-value:#000}`)
		.join('\n');
	// a printed thing that reads none of the palette and is costly to draw (a stamp, its
	// filters) takes none of it either: a palette change leaves it as it is, and Safari
	// does not draw it again (the cursor's variables too, in cursorCss)
	const fixed = `.palette-fixed{${slots.map((v) => `${v}:initial;`).join('')}color-scheme:light}`;
	return [registered, fixed]
		.concat(
			allPalettes.map((p) => {
				const vars = paletteVars(p)
					.map(([v, value]) => `${v}:${value};`)
					.join('');
				const selector =
					p.id === defaultPalette.id
						? `:root,:root[data-palette="${p.id}"]`
						: `:root[data-palette="${p.id}"]`;
				return `${selector}{${vars}color-scheme:${isDark(p) ? 'dark' : 'light'};}`;
			})
		)
		.concat(
			`:root{${Object.entries(objects)
				.map(([k, v]) => `--obj-${k}:${v};`)
				.join('')}}`,
			`:root{${Object.entries(card)
				.map(([k, v]) => `--card-${k}:${v};`)
				.join('')}}`
		)
		.join('\n');
}

/**
 * The card over the home page (Card.svelte) is not the page and not one of its printed
 * objects: a business card in its own style, near black in every palette, its back paper
 * white where the corner turns over (Carlos, 29 Dec 2026). Emitted as --card-* variables.
 */
export const card = {
	bg: '#111111',
	ink: '#F2F0EB',
	muted: '#8F8C86',
	line: '#2E2D2B',
	back: '#F4F2ED',
	'back-shade': '#B9B5AC',
	shadow: '#000000'
} as const;

/* ---------- Bauhaus primaries ---------- */

/** Which primary a color reads as, by hue; low saturation = neutral. */
export function primaryOf(hex: string): 'red' | 'yellow' | 'blue' | 'neutral' {
	const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const d = max - min;
	const l = (max + min) / 2;
	const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
	if (s < 0.35) return 'neutral';
	let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	h = (h * 60 + 360) % 360;
	if (h < 20 || h >= 340) return 'red';
	if (h >= 35 && h < 65) return 'yellow';
	if (h >= 200 && h < 250) return 'blue';
	return 'neutral';
}

/* ---------- contrast (WCAG 2.x) ---------- */

function toHex(rgb: [number, number, number]): string {
	return (
		'#' +
		rgb
			.map((v) =>
				Math.round(Math.min(255, Math.max(0, v)))
					.toString(16)
					.padStart(2, '0')
			)
			.join('')
			.toUpperCase()
	);
}

export function hexToRgb(hex: string): [number, number, number] {
	const h = hex.replace('#', '');
	const n = parseInt(
		h.length === 3
			? h
					.split('')
					.map((c) => c + c)
					.join('')
			: h,
		16
	);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance(hex: string): number {
	const [r, g, b] = hexToRgb(hex).map((v) => {
		const c = v / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

/**
 * Text on a colored fill (a case file's cover, a gizmo label): whichever of the
 * palette's own ink or background reads better on it. Never a third color.
 */
export const PRIMARY_TONES = ['blue', 'yellow', 'red'] as const;
export type Primary = (typeof PRIMARY_TONES)[number];

/**
 * Text on a primary fill. One answer per hue, the same in every palette: yellow
 * carries black, red and blue carry paper. The slot that became ink (Blau's blue,
 * Gelb's yellow, Rot's red) carries the page instead. Emitted as --c-on-{tone}.
 */
export function onPrimary(colors: Palette['colors'], tone: Primary): string {
	if (colors[tone] === colors.ink) return colors.bg;
	return tone === 'yellow' ? INK : PAPER;
}
