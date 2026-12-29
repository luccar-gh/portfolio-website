import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	card,
	allPalettes,
	contrast,
	DRIFT,
	hueRotate,
	invert,
	negativ,
	seen,
	objects,
	paletteById,
	paletteCss,
	palettes,
	primaryOf,
	printedOn,
	onPrimary,
	PRIMARY_TONES
} from './palettes';
import type { Palette } from './palettes';

describe('palettes', () => {
	it.each(allPalettes)('$name: ink on bg passes WCAG AA (4.5:1)', (p) => {
		expect(contrast(p.colors.ink, p.colors.bg)).toBeGreaterThanOrEqual(4.5);
	});

	it.each(allPalettes)('$name: muted on bg passes WCAG AA (4.5:1)', (p) => {
		expect(contrast(p.colors.muted, p.colors.bg)).toBeGreaterThanOrEqual(4.5);
	});

	it.each(allPalettes)('$name: ink on surface passes WCAG AA (4.5:1)', (p) => {
		expect(contrast(p.colors.ink, p.colors.surface)).toBeGreaterThanOrEqual(4.5);
	});

	it.each(allPalettes)(
		'$name: shapes stay distinct from the page (1.3:1), redlines visible (3:1)',
		(p) => {
			for (const slot of ['red', 'yellow', 'blue', 'redline'] as const) {
				// Shapes may sit on bg; at least 1.3:1 keeps them distinct, redline needs 3:1.
				const min = slot === 'redline' ? 3 : 1.3;
				expect(contrast(p.colors[slot], p.colors.bg), `${p.id}.${slot}`).toBeGreaterThanOrEqual(
					min
				);
			}
		}
	);

	it('ids are unique; Blau opens, then the shapes order (yellow, red), then paper and ink', () => {
		expect(new Set(allPalettes.map((p) => p.id)).size).toBe(allPalettes.length);
		expect(palettes.map((p) => p.id)).toEqual(['blau', 'gelb', 'rot', 'paper', 'nacht']);
	});

	it('Negativ is the secret sixth: not in the public five, last of all, with CSS of its own', () => {
		expect(palettes.map((p) => p.id)).not.toContain('negativ');
		expect(allPalettes.at(-1)).toBe(negativ);
		expect(paletteCss()).toContain(':root[data-palette="negativ"]{');
		// Blau's slots, all but the redline, which is picked to read once inverted
		const { redline, ...rest } = negativ.colors;
		const { redline: blauRedline, ...blau } = palettes[0].colors;
		expect(rest).toEqual(blau);
		expect(redline).not.toBe(blauRedline);
	});

	it('the negative is CSS invert(1) then hue-rotate, color by color', () => {
		expect(invert('#000000')).toBe('#FFFFFF');
		expect(invert('#1C3F8F')).toBe('#E3C070');
		expect(hueRotate('#808080', 137)).toBe('#808080');
		expect(hueRotate('#E3C070', 0)).toBe('#E3C070');
		expect(hueRotate('#E3C070', 360)).toBe('#E3C070');
		expect(seen('#1C3F8F')).toBe('#E3C070');
	});

	it.each(Array.from({ length: DRIFT.steps }, (_, k) => k))(
		'Negativ at step %i of its drift: text reads (4.5:1), shapes stay distinct (1.3:1)',
		(k) => {
			const c = negativ.colors;
			for (const text of ['ink', 'muted', 'redline'] as const) {
				for (const ground of ['bg', 'surface'] as const) {
					expect(
						contrast(seen(c[text], k), seen(c[ground], k)),
						`${text}/${ground}`
					).toBeGreaterThanOrEqual(4.5);
				}
			}
			for (const shape of ['red', 'yellow', 'blue'] as const) {
				expect(contrast(seen(c[shape], k), seen(c.bg, k)), shape).toBeGreaterThanOrEqual(1.3);
			}
		}
	);

	it.each(allPalettes)('$name: globe shows where I have been, and what is selected', (p) => {
		const { visited, picked, land, sea } = p.colors;
		expect(contrast(visited, land)).toBeGreaterThanOrEqual(1.5);
		expect(contrast(visited, sea)).toBeGreaterThanOrEqual(1.5);
		expect(contrast(picked, visited)).toBeGreaterThanOrEqual(1.5);
		expect(contrast(picked, land)).toBeGreaterThanOrEqual(1.4);
	});

	it.each(allPalettes)('$name: page, sea and visited are three different primaries', (p) => {
		const page = primaryOf(p.colors.bg);
		const sea = primaryOf(p.colors.sea);
		const visited = primaryOf(p.colors.visited);
		expect(sea).not.toBe('neutral');
		expect(visited).not.toBe('neutral');
		const used = [page, sea, visited].filter((c) => c !== 'neutral');
		expect(new Set(used).size).toBe(used.length);
		// a neutral page keeps the default: blue sea, red countries
		if (page === 'neutral') expect([sea, visited]).toEqual(['blue', 'red']);
	});

	it('cream stamps: ink and muted read on the stock, which stands off the paper page', () => {
		expect(contrast(objects.ink, objects.cream)).toBeGreaterThanOrEqual(7);
		expect(contrast(objects.muted, objects.cream)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(objects['cream-dark'], objects.cream)).toBeGreaterThanOrEqual(3);
		expect(contrast(objects['cream-dark'], paletteById('paper').colors.bg)).toBeGreaterThanOrEqual(
			3
		);
	});

	it.each(['gold', 'silver', 'bronze'] as const)('%s stamps: ink reads on the stock', (m) => {
		expect(contrast(objects.ink, objects[m])).toBeGreaterThanOrEqual(7);
		expect(contrast(objects.ink, objects[`${m}-light`])).toBeGreaterThanOrEqual(7);
		expect(contrast(objects.ink, objects[`${m}-dark`])).toBeGreaterThanOrEqual(3);
	});

	it.each(allPalettes)('$name: redlines and muted text read on bg and surface', (p) => {
		const c = p.colors;
		expect(contrast(c.redline, c.bg)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(c.redline, c.surface)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(c.muted, c.surface)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(c.ink, c.surface)).toBeGreaterThanOrEqual(4.5);
	});

	it('printed objects are legible in every palette (they never change)', () => {
		expect(contrast(objects.ink, objects.paper)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(objects.muted, objects.paper)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(objects.ink, objects.yellow)).toBeGreaterThanOrEqual(4.5);
		expect(paletteCss()).toContain('--obj-ink:#141414;');
	});

	it('the card over the home page is legible, and the same in every palette', () => {
		expect(contrast(card.ink, card.bg)).toBeGreaterThanOrEqual(7);
		expect(contrast(card.muted, card.bg)).toBeGreaterThanOrEqual(4.5);
		expect(paletteCss()).toContain('--card-bg:#111111;');
	});
});

/* the rules in docs/design-system.md, one test each */
describe('design system', () => {
	it.each(allPalettes)('$name: large text on every primary reads (3:1)', (p) => {
		for (const tone of PRIMARY_TONES) {
			const fill = p.colors[tone];
			expect(contrast(onPrimary(p.colors, tone), fill), `${p.id} ${tone}`).toBeGreaterThanOrEqual(
				3
			);
		}
	});

	it.each(allPalettes)('$name: a hue carries the same text in every palette', (p) => {
		for (const tone of PRIMARY_TONES) {
			const want =
				p.colors[tone] === p.colors.ink
					? p.colors.bg
					: tone === 'yellow'
						? objects.ink
						: paletteById('paper').colors.bg;
			expect(onPrimary(p.colors, tone), `${p.id} ${tone}`).toBe(want);
			expect(paletteCss()).toContain(`--c-on-${tone}:${want};`);
		}
	});

	it.each(allPalettes)('$name: only the primary that is the page gives its slot to ink', (p) => {
		// Negativ holds Blau's slots, so it hands over Blau's
		const own = ({ blau: 'blue', gelb: 'yellow', rot: 'red', negativ: 'blue' } as const)[
			p.id as 'blau'
		];
		const kept = (['blue', 'yellow', 'red'] as const).filter((t) => t !== own);
		// a primary page hands its own slot to ink; the others, and every slot of a
		// neutral page, stay primaries
		if (own) expect(p.colors[own]).toBe(p.colors.ink);
		for (const t of kept) expect(p.colors[t], `${p.id}.${t}`).not.toBe(p.colors.ink);
	});

	it.each(allPalettes)('$name: redline stands apart from ink, so ink buttons cast it', (p) => {
		expect(p.colors.redline).not.toBe(p.colors.ink);
		expect(contrast(p.colors.redline, p.colors.ink)).toBeGreaterThanOrEqual(1.1);
	});

	it.each(Object.entries(printedOn))(
		'%s stock: what is printed on it reads (4.5:1)',
		(stock, on) => {
			expect(
				contrast(objects[on], objects[stock as keyof typeof printedOn])
			).toBeGreaterThanOrEqual(4.5);
		}
	);

	it('the palette table in docs/design-system.md matches the code', () => {
		const doc = readFileSync(new URL('../../../docs/design-system.md', import.meta.url), 'utf8');
		const cells = (line: string) =>
			line
				.split('|')
				.slice(1, -1)
				.map((c) => c.trim().replaceAll('`', ''));
		const rows = new Map(
			doc
				.split('\n')
				.filter((l) => l.startsWith('| `'))
				.map((l) => cells(l))
				.map(([slot, ...values]) => [slot, values])
		);
		for (const slot of Object.keys(palettes[0].colors) as (keyof Palette['colors'])[]) {
			expect(rows.get(slot), `row ${slot}`).toEqual(palettes.map((p) => p.colors[slot]));
		}
	});
});
