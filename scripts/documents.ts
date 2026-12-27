/**
 * Renders the documents in documents/*.html (CV, portfolio, cover letter) to PDFs in
 * documents/pdf/, with Playwright's Chromium (PW_CHROMIUM to point at another one, as
 * for gen:og). The page size is the document's own `@page` rule.
 *
 * Pixel drawings come from the sprites, so there is one drawing of each: a
 * `<!--PIXEL aldus 1-->` comment becomes that sprite as an SVG, 1 px per pixel, in the
 * text color. Each pixel carries its letter as a class (px-x, px-o), so a document can
 * color them: the Bauhaus shapes (circle, triangle, square, split) fill with x and draw
 * their outline with o, as Human.svelte colors them on the page. A document with `data-variants="paper blau"` on <html> is rendered once
 * per palette, its `data-palette` set to each, as name-paper.pdf and name-blau.pdf.
 *
 * They are not served: when Carlos picks the versions he wants, copy them to
 * static/assets/ under the names in profile.documents and the Soon slots go live.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { aldus, outArrow, runs, shape } from '../src/lib/pixel/sprites.ts';

const sprites: Record<string, string[]> = {
	aldus,
	outArrow,
	circle: shape('circle', 10),
	triangle: shape('triangle', 10),
	square: shape('square', 10),
	split: shape('split', 10)
};

const dir = resolve('documents');
const out = join(dir, 'pdf');
mkdirSync(out, { recursive: true });

const svg = (map: string[], size: number) => {
	const w = map[0].length;
	const h = map.length;
	const rects = runs(map)
		.map((r) => `<rect class="px-${r.c}" x="${r.x}" y="${r.y}" width="${r.w}" height="1"/>`)
		.join('');
	return `<svg width="${w * size}" height="${h * size}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${rects}</svg>`;
};

const drawPixels = (html: string) =>
	html.replace(/<!--PIXEL (\w+) (\d+)-->/g, (_, name: string, size: string) => {
		const map = sprites[name];
		if (!map) throw new Error(`no sprite called ${name}`);
		return svg(map, Number(size));
	});

const pages = readdirSync(dir).filter((f) => f.endsWith('.html'));
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
for (const file of pages) {
	const source = drawPixels(readFileSync(join(dir, file), 'utf8'));
	const variants = source.match(/data-variants="([^"]+)"/)?.[1].split(/\s+/) ?? [''];
	for (const variant of variants) {
		const html = variant
			? source.replace(/data-palette="[^"]*"/, `data-palette="${variant}"`)
			: source;
		// written next to the source so relative font and image paths resolve, then rendered
		const tmp = join(dir, `.render-${file}`);
		writeFileSync(tmp, html);
		const page = await browser.newPage();
		await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' });
		await page.evaluate(() => document.fonts.ready);
		const name = file.replace(/\.html$/, variant ? `-${variant}.pdf` : '.pdf');
		const pdf = join(out, name);
		await page.pdf({ path: pdf, printBackground: true, preferCSSPageSize: true });
		await page.close();
		rmSync(tmp);
		console.log(`✔ ${pdf}`);
	}
}
await browser.close();
