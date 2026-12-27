import { describe, expect, it } from 'vitest';
import { allPalettes, contrast } from './palettes';
import { cursorColors, cursorCss, HOTSPOT } from './cursor';

describe('cursor', () => {
	it.each(allPalettes)('$name: arrow stands out from the page and from its outline', (p) => {
		const { fill, outline } = cursorColors(p);
		expect(contrast(fill, p.colors.bg)).toBeGreaterThanOrEqual(3);
		expect(contrast(outline, fill)).toBeGreaterThanOrEqual(3);
	});

	it('emits one --cursor per palette, as a data URL with a hotspot', () => {
		const css = cursorCss();
		const hotspot = HOTSPOT.join(' ');
		const urls = [
			...css.matchAll(
				new RegExp(`--cursor:url\\("data:image/svg\\+xml,([^"]*)"\\) ${hotspot};`, 'g')
			)
		];
		expect(urls).toHaveLength(allPalettes.length);
		// fully encoded: nothing that could end the url() or the declaration early
		for (const [, data] of urls) expect(data).not.toMatch(/[<>"';{}]/);
	});
});
