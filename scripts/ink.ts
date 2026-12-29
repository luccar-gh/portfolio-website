/**
 * The ink of the postmarks: where the rubber took none, as one small tile that repeats
 * without a seam. Every stamp used to work it out with a live filter, and a phone stopped
 * for a quarter of a second to draw them the moment the row came on screen.
 * Written to src/lib/data/ink.json as a data address, so it is there with the styles.
 *
 *   pnpm gen:ink
 *
 * Runs locally only, with Playwright's Chromium (PW_CHROMIUM to point at one).
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const SIZE = 128;
const OUT = fileURLToPath(new URL('../src/lib/data/ink.json', import.meta.url));

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
await page.setContent(`<style>body{margin:0}svg{display:block}</style>
<svg width="${SIZE}" height="${SIZE}">
	<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
		<feTurbulence type="fractalNoise" baseFrequency="0.0625" numOctaves="2" seed="12" stitchTiles="stitch"/>
		<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.2 0 0 0 -0.95"/>
	</filter>
	<rect width="100%" height="100%" filter="url(#f)"/>
</svg>`);
const png = await page.screenshot({ type: 'png' });
// black on white to alpha, in 8 steps: a third of the weight, and no eye can tell
const tile = await page.evaluate(
	async ([src, size]) => {
		const img = new Image();
		img.src = src as string;
		await img.decode();
		const c = document.createElement('canvas');
		c.width = c.height = size as number;
		const ctx = c.getContext('2d')!;
		ctx.drawImage(img, 0, 0);
		const d = ctx.getImageData(0, 0, c.width, c.height);
		for (let i = 0; i < d.data.length; i += 4) {
			d.data[i + 3] = Math.round(((255 - d.data[i]) / 255) * 7) * (255 / 7);
			d.data[i] = d.data[i + 1] = d.data[i + 2] = 0;
		}
		ctx.putImageData(d, 0, 0);
		return c.toDataURL('image/png');
	},
	[`data:image/png;base64,${png.toString('base64')}`, SIZE]
);
await browser.close();
writeFileSync(OUT, `${JSON.stringify({ size: SIZE, tile })}\n`);
console.log(`ink: wrote src/lib/data/ink.json (${(tile.length / 1024).toFixed(1)} KB)`);
