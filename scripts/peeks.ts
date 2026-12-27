/**
 * The stills the agent box shows while the pointer rests on a hero button
 * (AgentBlock.svelte): the first screen of each site, the studio's and Silvia's, at a
 * desktop width, taken once the page has settled. Written to static/peeks/ and
 * committed, like the share image.
 *
 *   pnpm gen:peeks
 *
 * The live page is what the box shows, moving as it does (Carlos, 27 Dec 2026). Both
 * open with an intro, a count to 100 % and a brain of particles that gathers over a few
 * seconds, slower in Safari, so each loads out of sight and gets that far first. Until
 * it has, the still stands in, the page as it looks once it has loaded.
 *
 * Runs locally only, with Playwright's Chromium, and needs the network. Run it again
 * when either site changes. Where the installed browser does not match Playwright's
 * version, point PW_CHROMIUM at a Chromium binary.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { profile } from '../src/lib/content/profile.ts';
import { PEEK_VIEWS } from '../src/lib/design/peek.ts';

// long enough for both intros to finish
const SETTLE = 7000;
const OUT = fileURLToPath(new URL('../static', import.meta.url));

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
mkdirSync(`${OUT}/peeks`, { recursive: true });
for (const site of [profile.studio, profile.focus])
	for (const [shape, view] of Object.entries(PEEK_VIEWS) as [
		keyof typeof PEEK_VIEWS,
		(typeof PEEK_VIEWS)['wide']
	][]) {
		const page = await browser.newPage({
			viewport: { width: view.w, height: view.h },
			deviceScaleFactor: 1,
			reducedMotion: 'no-preference',
			colorScheme: 'light'
		});
		await page.goto(site.href, { waitUntil: 'networkidle' });
		await page.waitForTimeout(SETTLE);
		// the pointer leaves the window, so a site that draws its own cursor puts it away
		await page.mouse.move(view.w / 2, view.h / 2);
		await page.evaluate(() => {
			document.documentElement.dispatchEvent(new MouseEvent('mouseleave'));
			document.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: null }));
		});
		await page.waitForTimeout(800);
		await page.screenshot({ path: `${OUT}${site.stills[shape]}`, type: 'jpeg', quality: 82 });
		console.log(`${site.href} → static${site.stills[shape]}`);
		await page.close();
	}
await browser.close();
