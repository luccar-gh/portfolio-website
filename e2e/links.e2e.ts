import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { SITE_URL } from '../src/lib/content/profile.ts';
import { projects } from '../src/lib/content/work.ts';

/*
 * Everything the site links to on itself, and every address it hands to an agent,
 * must exist in the build that gets deployed. Starts at the home page, follows every
 * link that stays on the site, and also reads the site's own address wherever it is
 * printed as text: the "For your agent" prompts and install line, the canonical tags,
 * and inside llms.txt, SKILL.md and portfolio.json. Each must answer 200.
 */
const OWN = new RegExp(
	`${SITE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(/[^\\s"'<>)\`|]*)?`,
	'g'
);
const FILE = /\.(txt|md|json|pdf|zip|png|svg|ico)$/;

/** the site's own addresses printed in a text, as paths, without closing punctuation */
const ownPaths = (text: string) =>
	[...text.matchAll(OWN)].map(
		(m) => (m[1] ?? '/').replace(/\?.*$/, '').replace(/[.,;:]+$/, '') || '/'
	);

test('every link on the site and every address given to agents exists', async ({
	page,
	request
}) => {
	const pages = new Set<string>();
	const files = new Set(['/llms.txt', '/skill/SKILL.md', '/portfolio.json', '/robots.txt']);
	const queue = ['/'];

	while (queue.length) {
		const path = queue.shift()!;
		if (pages.has(path)) continue;
		pages.add(path);
		const res = await page.goto(path);
		expect(res?.status(), `page ${path}`).toBe(200);
		const origin = new URL(page.url()).origin;
		const hrefs = await page.$$eval('a[href], link[href]', (els) =>
			els.map((e) => (e as HTMLAnchorElement).href)
		);
		const found = [
			...hrefs.filter((h) => h.startsWith(origin)).map((h) => new URL(h).pathname),
			...ownPaths(await page.content())
		];
		for (const p of found) {
			if (FILE.test(p) || p.startsWith('/_app/') || p.startsWith('/@')) files.add(p);
			else if (!pages.has(p)) queue.push(p);
		}
	}

	// the agent files point at more of the site: those addresses must exist too
	for (const f of [...files]) {
		// text is read for more addresses; anything else is only knocked on (a 46 MB PDF)
		const res = /\.(txt|md|json)$/.test(f) ? await request.get(f) : await request.head(f);
		expect(res.status(), `file ${f}`).toBe(200);
		if (/\.(txt|md|json)$/.test(f)) {
			for (const p of ownPaths(await res.text())) {
				const r = await request.get(p);
				expect(r.status(), `${p}, named in ${f}`).toBe(200);
			}
		}
	}

	// it really walked the site: the home page and every project's page
	for (const p of projects)
		expect(pages, `/projects/${p.slug} reached`).toContain(`/projects/${p.slug}`);

	// vite preview finds /x in x.html, and so does Vercel, but only with cleanUrls on
	// (the adapter has options, so Vercel's zero-config routes are off; see AGENTS.md)
	const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
	for (const p of pages) {
		if (p === '/') continue;
		const flat = existsSync(`build${p}.html`);
		expect(flat || existsSync(`build${p}/index.html`), `build file for ${p}`).toBe(true);
		if (flat) expect(vercel.cleanUrls, `${p} is ${p}.html: Vercel needs cleanUrls`).toBe(true);
	}
});
