import { expect, test, type Page } from '@playwright/test';

/*
 * The card over the home page (Card.svelte): a first visit sees it and nothing scrolls;
 * its folded corner, pulled, clicked or pressed, peels it off the page, which is then
 * there for the rest of the visit. An address with a #section goes straight to the page.
 */
const card = (page: Page) => page.locator('.calling');

test.describe('the card', () => {
	test('a first visit sees the card, on one screen, and the page under it is out of reach', async ({
		page
	}) => {
		for (const [width, height] of [
			[375, 667],
			[375, 812],
			[768, 1024],
			[1440, 900],
			[1728, 1117]
		]) {
			await page.setViewportSize({ width, height });
			await page.goto('/');
			await expect(card(page)).toBeVisible();
			await expect(card(page).locator('.name')).toHaveText('Carlos Lucero');
			await expect(card(page).locator('.role')).toHaveText('Design engineer');
			const m = await page.evaluate(() => {
				const face = [...document.querySelectorAll('.calling .face > * > *')];
				return {
					inside: face.every((e) => {
						const r = e.getBoundingClientRect();
						return r.bottom <= innerHeight && r.right <= innerWidth;
					}),
					inert: document.querySelector('main')!.inert,
					overflow: getComputedStyle(document.documentElement).overflow
				};
			});
			expect([width, m]).toEqual([width, { inside: true, inert: true, overflow: 'hidden' }]);
			await page.mouse.wheel(0, 600);
			await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
			await page.evaluate(() => sessionStorage.clear());
		}
	});

	test('a click on the corner peels it off, and a reload brings it back', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');
		await page.locator('.calling .corner').click();
		await expect(card(page)).toHaveCount(0);
		await expect(page.locator('html')).not.toHaveClass(/\bfacade\b/);
		expect(await page.evaluate(() => document.querySelector('main')!.inert)).toBe(false);
		await page.reload();
		await expect(card(page)).toBeVisible();
		await expect(page.locator('html')).toHaveClass(/\bfacade\b/);
	});

	test('a short pull falls back, a long one peels it off', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');
		await page.mouse.move(1440 - 20, 20);
		await page.mouse.down();
		await page.mouse.move(1440 - 60, 60, { steps: 4 });
		await page.mouse.up();
		await page.waitForTimeout(500);
		await expect(card(page)).toBeVisible();
		await page.mouse.move(1440 - 20, 20);
		await page.mouse.down();
		await page.mouse.move(700, 500, { steps: 8 });
		await page.mouse.up();
		await expect(card(page)).toHaveCount(0);
	});

	test('Enter on the corner and Escape peel it off too', async ({ page }) => {
		await page.goto('/');
		await page.locator('.calling .corner').focus();
		await page.keyboard.press('Enter');
		await expect(card(page)).toHaveCount(0);
		await page.reload();
		await expect(card(page)).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(card(page)).toHaveCount(0);
	});

	test('an address with a #section goes straight to the page', async ({ page }) => {
		await page.goto('/#talk');
		await expect(page.locator('#talk')).toBeAttached();
		await expect(card(page)).toBeHidden();
		expect(await page.evaluate(() => document.querySelector('main')!.inert)).toBe(false);
	});
});

test('each job has its address level with it, on a desktop and a tablet', async ({ page }) => {
	for (const [width, height] of [
		[1440, 900],
		[768, 1024]
	]) {
		await page.setViewportSize({ width, height });
		await page.goto('/');
		const rows = await card(page).evaluate((c) => {
			const jobs = [...c.querySelectorAll('.jobs .job')];
			return jobs.map((j) => {
				const mail = j.nextElementSibling!;
				return [
					Math.round(mail.getBoundingClientRect().top - j.getBoundingClientRect().top),
					mail.querySelector('a')?.getAttribute('href')?.startsWith('mailto:')
				];
			});
		});
		expect([width, rows.length, rows]).toEqual([width, 3, rows.map(() => [0, true])]);
	}
});

test('a tablet sets the facts two by two: Based in and Elsewhere, the jobs under them', async ({
	page
}) => {
	for (const [width, height] of [
		[768, 1024],
		[900, 700]
	]) {
		await page.setViewportSize({ width, height });
		await page.goto('/');
		await expect(card(page)).toBeVisible();
		const [where, ways, jobs] = await card(page).evaluate((c) =>
			['.where', '.ways', '.jobs'].map((s) => {
				const r = c.querySelector(s)!.getBoundingClientRect();
				return { top: r.top, left: r.left, right: r.right, bottom: r.bottom };
			})
		);
		expect([width, ways.top, ways.left > where.right]).toEqual([width, where.top, true]);
		expect([width, jobs.top > Math.max(where.bottom, ways.bottom)]).toEqual([width, true]);
	}
});

test('the title fills the grid to the right margin and never runs past it', async ({ page }) => {
	for (const [width, height] of [
		[1440, 900],
		[1728, 1117],
		[2560, 1440],
		[768, 1024]
	]) {
		await page.setViewportSize({ width, height });
		await page.goto('/');
		const gap = await card(page).evaluate((c) => {
			const face = c.querySelector('.face')!;
			const right =
				face.getBoundingClientRect().right - parseFloat(getComputedStyle(face).paddingRight);
			const range = document.createRange();
			range.selectNodeContents(c.querySelector('.big.role')!);
			const ends = Math.max(...[...range.getClientRects()].map((r) => r.right));
			// a desktop's is as wide as the grid; an upright tablet's is held by the height
			const held = innerWidth < 1024;
			return { past: ends > right + 1, short: !held && right - ends > 8 };
		});
		expect([width, gap]).toEqual([width, { past: false, short: false }]);
	}
});

test.describe('the card on a phone', () => {
	test.use({ isMobile: true, hasTouch: true });

	test('a finger on it scrolls nothing, up or down, and it all fits', async ({ page }) => {
		for (const [width, height] of [
			[320, 568],
			[390, 844]
		]) {
			await page.setViewportSize({ width, height });
			await page.goto('/');
			await expect(card(page)).toBeVisible();
			const cdp = await page.context().newCDPSession(page);
			const swipe = async (from: number, to: number) => {
				const x = width / 2;
				await cdp.send('Input.dispatchTouchEvent', {
					type: 'touchStart',
					touchPoints: [{ x, y: from }]
				});
				for (let i = 1; i <= 8; i++)
					await cdp.send('Input.dispatchTouchEvent', {
						type: 'touchMove',
						touchPoints: [{ x, y: from + ((to - from) * i) / 8 }]
					});
				await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
			};
			await swipe(height * 0.8, height * 0.2);
			await swipe(height * 0.3, height * 0.9);
			await page.waitForTimeout(300);
			const state = await page.evaluate(() => ({
				y: scrollY,
				out: [...document.querySelectorAll('.calling .fact, .calling .big')]
					.filter((e) => getComputedStyle(e).display !== 'none')
					.map((e) => e.getBoundingClientRect())
					.filter((r) => r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5).length
			}));
			expect([width, state]).toEqual([width, { y: 0, out: 0 }]);
			await expect(card(page)).toBeVisible();
		}
	});

	test('Elsewhere sits beside Based in, half the grid each, over the jobs', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/');
		await expect(card(page)).toBeVisible();
		const box = (s: string) =>
			page.locator(`.calling ${s}`).evaluate((e) => {
				const r = e.getBoundingClientRect();
				return { top: r.top, left: r.left, right: r.right, bottom: r.bottom };
			});
		const [where, ways, jobs] = [await box('.where'), await box('.ways'), await box('.jobs')];
		expect(ways.top).toBe(where.top);
		expect(ways.left).toBeGreaterThan(where.right);
		expect(jobs.top).toBeGreaterThan(Math.max(where.bottom, ways.bottom));
	});
});
