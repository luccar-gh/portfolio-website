/**
 * The share image: what LinkedIn, WhatsApp, Slack and X show when someone pastes
 * the link. 1200 × 630, written to static/og.png and committed, like the globe data, with
 * a short hash of it in src/lib/data/og.json: the version in the image's address.
 * Every word and color comes from the content and palette files, nothing typed here.
 *
 *   pnpm gen:og
 *
 * Runs locally only, with Playwright's Chromium. Where the installed browser does not
 * match Playwright's version, point PW_CHROMIUM at a Chromium binary.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { palettes, card } from '../src/lib/design/palettes.ts';
import { profile, ownStudio, SITE_URL } from '../src/lib/content/profile.ts';
import { experience, isCurrent } from '../src/lib/content/work.ts';

const W = 1200;
const H = 630;
const OUT = fileURLToPath(new URL('../static/og.png', import.meta.url));
const VERSION = fileURLToPath(new URL('../src/lib/data/og.json', import.meta.url));

/*
 * The card that opens the home page, as the link's picture (Carlos, 29 Dec 2026): near
 * black, Helvetica, hairlines, no pixels; the site under it, Blau, in the folded corner.
 * The page itself is the secret you find once in.
 */
const page0 = palettes[0].colors;
const host = new URL(SITE_URL).host.replace(/^www\./, '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const { city, country } = profile.location;
const now = experience
	.filter(isCurrent)
	.sort((a, b) => +(b.name === ownStudio) - +(a.name === ownStudio));
const [first, last] = profile.name.split(' ');
const LEG = 72;
const PAD = 72;
// "Design engineer" across the card, to the right margin: 6.92 em at -0.035em (Card.svelte)
const BIG = Math.floor((W - PAD * 2) / 6.92);

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
* { margin: 0; box-sizing: border-box; }
html, body { width: ${W}px; height: ${H}px; }
body {
	position: relative;
	background: ${page0.bg};
	font-family: 'Helvetica Now Display', 'Helvetica Neue', Helvetica, Arial, sans-serif;
	-webkit-font-smoothing: antialiased;
}
.sheet {
	position: absolute;
	inset: 0;
	background: ${card.bg};
	color: ${card.ink};
	padding: ${PAD - 16}px ${PAD}px ${PAD - 24}px;
	display: flex;
	flex-direction: column;
	clip-path: polygon(0 0, ${W - LEG}px 0, ${W}px ${LEG}px, ${W}px ${H}px, 0 ${H}px);
}
.flap {
	position: absolute;
	inset: 0;
	background: linear-gradient(225deg, ${card.back} 0, ${card.back} ${LEG * 0.4}px, ${card['back-shade']} ${LEG * 0.71}px);
	clip-path: polygon(${W - LEG}px 0, ${W}px ${LEG}px, ${W - LEG}px ${LEG}px);
	filter: drop-shadow(-3px 4px 6px rgb(0 0 0 / 0.55));
}
.facts { display: grid; grid-template-columns: 1fr 2fr 1fr; column-gap: 24px; font-size: 21px; line-height: 30px; padding-right: ${LEG}px; }
.fact { border-top: 1px solid ${card.line}; padding-top: 16px; }
.label { color: ${card.muted}; margin-bottom: 6px; }
.big {
	margin-top: auto;
	font-size: ${BIG}px;
	line-height: 0.9;
	font-weight: 500;
	letter-spacing: -0.035em;
	margin-left: -0.05em;
	white-space: nowrap;
}
.big span { display: block; }
.big .role { color: ${card.muted}; padding-bottom: 0.06em; }
</style></head><body>
	<div class="sheet">
		<div class="facts">
			<div class="fact"><p class="label">Based in</p><p>${esc(city)}, ${esc(country)}</p></div>
			<div class="fact"><p class="label">Now</p>${now.map((e) => `<p>${esc(e.role)}, ${esc(e.name)}</p>`).join('')}</div>
			<div class="fact"><p class="label">Online</p><p>${esc(host)}</p></div>
		</div>
		<p class="big"><span>${esc(first)} ${esc(last)}</span><span class="role">${esc(profile.role)}</span></p>
	</div>
	<div class="flap"></div>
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
const v = createHash('sha256').update(readFileSync(OUT)).digest('hex').slice(0, 8);
writeFileSync(VERSION, `${JSON.stringify({ v })}\n`);
console.log(`og: wrote static/og.png (${W}×${H})`);
