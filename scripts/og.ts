/**
 * The share image: what LinkedIn, WhatsApp, Slack and X show when someone pastes
 * the link. 1200 × 630, written to static/og.png and committed, like the globe data.
 * Every word and color comes from the content and palette files, nothing typed here.
 *
 *   pnpm gen:og
 *
 * Runs locally only, with Playwright's Chromium. Where the installed browser does not
 * match Playwright's version, point PW_CHROMIUM at a Chromium binary.
 */
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { palettes } from '../src/lib/design/palettes.ts';
import { profile, SITE_URL } from '../src/lib/content/profile.ts';

const W = 1200;
const H = 630;
const OUT = fileURLToPath(new URL('../static/og.png', import.meta.url));
const pixelFont = pathToFileURL(
	fileURLToPath(
		new URL(
			'../node_modules/@fontsource/departure-mono/files/departure-mono-latin-400-normal.woff2',
			import.meta.url
		)
	)
).href;

// Blau, the default page
const c = palettes[0].colors;
const host = new URL(SITE_URL).host.replace(/^www\./, '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Departure Mono'; src: url('${pixelFont}') format('woff2'); }
* { margin: 0; box-sizing: border-box; }
html, body { width: ${W}px; height: ${H}px; }
body {
	background: ${c.bg};
	/* the page's mat: a line every 64px */
	background-image:
		linear-gradient(to right, color-mix(in srgb, ${c.line} 45%, transparent) 1px, transparent 1px),
		linear-gradient(to bottom, color-mix(in srgb, ${c.line} 45%, transparent) 1px, transparent 1px);
	background-size: 64px 64px;
	background-position: 40px 40px;
	color: ${c.ink};
	padding: 64px 72px;
	display: flex;
	flex-direction: column;
	font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
	-webkit-font-smoothing: antialiased;
}
.pixel {
	font-family: 'Departure Mono', monospace;
	font-size: 22px;
	line-height: 32px;
	letter-spacing: 0.02em;
	text-transform: uppercase;
	color: ${c.muted};
}
.top { display: flex; justify-content: space-between; align-items: center; }
.status { display: flex; align-items: center; gap: 16px; }
.led { width: 16px; height: 16px; background: ${c.red}; border: 2px solid ${c.ink}; }
h1 {
	margin-top: auto;
	font-size: 112px;
	line-height: 0.96;
	font-weight: 800;
	letter-spacing: -0.052em;
	margin-left: -0.04em;
}
h1 span { display: block; }
h1 .l2 { color: ${c.muted}; }
p {
	margin-top: 40px;
	max-width: 880px;
	font-size: 30px;
	line-height: 1.35;
	letter-spacing: -0.01em;
}
</style></head><body>
	<div class="top">
		<div class="pixel status"><span class="led"></span>${esc(profile.status)}</div>
		<div class="pixel">${esc(host)}</div>
	</div>
	<h1><span>${esc(profile.headline[0])}</span><span class="l2">${esc(profile.headline[1])}</span></h1>
	<p>${esc(profile.about[0])}</p>
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
const file = join(dir, 'og.html');
writeFileSync(file, html);

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(file).href);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: OUT, type: 'png' });
await browser.close();
console.log(`og: wrote static/og.png (${W}×${H})`);
