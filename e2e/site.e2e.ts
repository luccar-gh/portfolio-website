import { createHash } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';

/** The page is prerendered; listeners attach on hydration. The visitor's clock only ticks after mount. */
async function open(page: Page, url = '/') {
	await page.goto(url);
	await expect(page.locator('.clock .tabular')).toHaveText(/^\d\d:\d\d:\d\d$/);
}

/** the three eggs as a visitor finds them: the pencil, the eraser, then acid mode */
async function findEggs(page: Page) {
	const html = page.locator('html');
	// the pencil: hold the click
	const box = (await page.locator('h1').boundingBox())!;
	await page.mouse.move(box.x + 8, box.y + 8);
	await page.mouse.down();
	await expect(html).toHaveClass(/\bdrawing\b/);
	await page.mouse.up();
	// the eraser: shake the mouse, short and fast
	await page.mouse.move(400, 420);
	for (let i = 0; i < 8; i++) await page.mouse.move(i % 2 ? 400 : 460, 420);
	await expect(html).toHaveClass(/\berasing\b/);
	await expect(html).not.toHaveClass(/\berasing\b/, { timeout: 5000 });
	// acid mode, the third
	await page.evaluate(() => {
		const h = document.querySelector('h1 .l1')!;
		for (let i = 0; i < 5; i++)
			h.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 40, clientY: 200 }));
	});
}

test.describe('portfolio', () => {
	// the card over the home page has its own tests (card.e2e.ts): here it was opened before
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => sessionStorage.setItem('facade', 'open'));
	});

	test('home renders the name and every section, with no console errors', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
		await open(page);
		await expect(page.getByRole('heading', { level: 1 })).toContainText('Carlos Lucero');
		for (const id of ['method', 'human', 'work', 'offscreen', 'anatomy', 'talk']) {
			await expect(page.locator(`#${id}`)).toBeAttached();
		}
		expect(errors).toEqual([]);
	});

	test('clicking empty space cycles the palette and swatches set it directly', async ({ page }) => {
		await open(page);
		const html = page.locator('html');
		await expect(html).not.toHaveAttribute('data-palette', /paper|rot|gelb|nacht/);
		await page.getByRole('heading', { level: 1 }).click({ position: { x: 5, y: 5 } });
		await expect(html).toHaveAttribute('data-palette', 'gelb');
		await page.getByRole('button', { name: 'Nacht palette' }).click();
		await expect(html).toHaveAttribute('data-palette', 'nacht');
	});

	test('holding the click brings out a pencil that draws, fades, and leaves the palette', async ({
		page
	}) => {
		await open(page);
		const html = page.locator('html');
		const box = (await page.locator('h1').boundingBox())!;
		const x = box.x + 8;
		const y = box.y + 8;
		await page.mouse.move(x, y);
		await page.mouse.down();
		await expect(html).toHaveClass(/\bdrawing\b/);
		await expect(page.locator('[data-x="Eggs"]')).toContainText('1 of 3');
		for (let i = 1; i <= 10; i++) await page.mouse.move(x + i * 12, y + i * 6);
		const inked = await page.evaluate(() => {
			const c = document.querySelector('canvas.pencil-layer') as HTMLCanvasElement;
			const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
			let n = 0;
			for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
			return n;
		});
		expect(inked).toBeGreaterThan(100);
		// the drawing belongs to the page: a scroll carries it away with what it was drawn on
		const onPage = () =>
			page
				.locator('canvas.pencil-layer')
				.first()
				.evaluate((c) => Math.round(c.getBoundingClientRect().top + scrollY));
		const laid = await onPage();
		await page.evaluate(() => scrollBy(0, 120));
		expect(await onPage()).toBe(laid);
		await page.evaluate(() => scrollBy(0, -120));
		await page.mouse.up();
		await expect(html).not.toHaveClass(/\bdrawing\b/);
		await expect(html).not.toHaveAttribute('data-palette', /gelb/);
		await expect(page.locator('canvas.pencil-layer')).toHaveCount(0, { timeout: 4000 });
		// a quick click is still a palette click
		await page.mouse.click(x, y);
		await expect(html).toHaveAttribute('data-palette', 'gelb');
	});

	test('clicking fast trips acid mode and slaps the sticker', async ({ page }) => {
		await open(page);
		// five clicks inside the two-second window. Fired from the page: headless Chrome
		// repaints in software, so five real clicks with a recolor each can take longer
		// than the window itself, which a hand on a real screen never does.
		await page.evaluate(() => {
			const h = document.querySelector('h1 .l1')!;
			for (let i = 0; i < 5; i++)
				h.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 40, clientY: 200 }));
		});
		await expect(page.locator('.acid')).toBeAttached();
		await expect(page.getByRole('button', { name: /Sticker of a pixel hand/ })).toBeVisible();
		// the third egg, and only that one
		await expect(page.locator('[data-x="Eggs"] [data-found="true"]')).toHaveCount(1);
		await expect(page.locator('.acid')).not.toBeAttached({ timeout: 6000 });
	});

	test('the sixth swatch waits locked until the three eggs, and a reload locks it again', async ({
		page
	}) => {
		await open(page);
		const html = page.locator('html');
		const swatches = page.locator('.swatches .sw');
		await expect(swatches).toHaveCount(6);
		await expect(swatches.nth(5)).toHaveAttribute('aria-disabled', 'true');
		await findEggs(page);
		await expect(html).toHaveAttribute('data-palette', 'negativ', { timeout: 8000 });
		await expect(page.locator('.negative')).toBeVisible();
		await expect(swatches.nth(5)).not.toHaveAttribute('aria-disabled');
		await expect(page.locator('[data-x="Eggs"]')).toContainText('All easter eggs found');
		// found for this visit only
		await page.reload();
		await expect(page.locator('.swatches .sw').nth(5)).toHaveAttribute('aria-disabled', 'true');
		await expect(page.locator('[data-x="Eggs"] [data-found="true"]')).toHaveCount(0);
		await expect(page.locator('.negative')).toBeHidden();
	});

	test('Negativ kicks off the fold, and the name stays folded in every palette until a reload', async ({
		page
	}) => {
		await open(page);
		const h1 = page.getByRole('heading', { level: 1 });
		const size = await h1.boundingBox();
		await findEggs(page);
		await expect(page.locator('html')).toHaveAttribute('data-palette', 'negativ', {
			timeout: 8000
		});
		// another palette while the edit runs: it does not stop, and the new palette has it
		await expect(page.locator('h1 .fold[data-fold="play"]')).toHaveCount(2, { timeout: 4000 });
		await page.getByRole('button', { name: 'Blau palette' }).click();
		await page.getByRole('button', { name: 'Paper palette' }).click();
		const fold = page.locator('h1 .fold[data-fold="folded"]');
		await expect(fold).toHaveText(['Luccar,', 'designeer.'], { timeout: 10000 });
		await expect(page.locator('html')).toHaveAttribute('data-palette', 'paper');
		await page.getByRole('button', { name: 'Nacht palette' }).click();
		await expect(fold).toHaveText(['Luccar,', 'designeer.']);
		// screen readers keep the name, and the block keeps its size for the paragraph
		await expect(h1).toHaveAccessibleName(/^Carlos Lucero,\s*design engineer\.$/);
		expect(await h1.boundingBox()).toEqual(size);
		// found for this visit only: a reload brings the name back
		await page.reload();
		await expect(page.locator('h1 .fold')).toHaveCount(0);
		await expect(h1).toHaveText(/^\s*Carlos Lucero,\s*design engineer\.\s*$/);
	});

	test('with reduced motion the name is folded at once, with no edit to watch', async ({
		page
	}) => {
		await open(page);
		await findEggs(page);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await expect(page.locator('html')).toHaveAttribute('data-palette', 'negativ', {
			timeout: 8000
		});
		await expect(page.locator('h1 .fold[data-fold="folded"]')).toHaveCount(2, { timeout: 200 });
		await expect(page.locator('h1 .caret')).toHaveCount(0);
	});

	test('fast double clicks on text count as palette clicks, not a selection', async ({ page }) => {
		await open(page);
		const h1 = page.getByRole('heading', { level: 1 });
		// the way a hand clicks fast: the browser numbers them 1, 2, 1, 2, 3
		await h1.dblclick();
		await h1.click({ clickCount: 3 });
		await expect(page.locator('.acid')).toBeAttached();
		expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
	});

	test('the stamp belt drifts, follows a hand, has no ends and starts again', async ({ page }) => {
		await open(page);
		const places = page.locator('#offscreen');
		const strip = places.locator('.strip');
		await strip.scrollIntoViewIfNeeded();
		const at = () => strip.evaluate((el) => el.scrollLeft);
		const start = await at();
		// headless Chrome paints few frames, so this checks that it moves, not how fast
		await expect.poll(at, { timeout: 6000 }).toBeGreaterThan(start + 1);

		// a hand pushes it left, far past where the row begins: it never reaches an end
		const box = (await strip.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		for (let i = 0; i < 12; i++) await page.mouse.wheel(-800, 0);
		await page.waitForTimeout(400); // the browser's own smooth scroll settles
		const ends = await strip.evaluate((el) => ({ max: el.scrollWidth - el.clientWidth }));
		const pushed = await at();
		expect(pushed).toBeGreaterThan(0);
		expect(pushed).toBeLessThan(ends.max);

		// a moment after the hand lets go it drifts again by itself, pointer still over it
		await expect.poll(at, { timeout: 8000 }).toBeGreaterThan(pushed + 1);

		// a mouse drag moves it and is not a palette click
		const before = await at();
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 + 300, box.y + box.height / 2, { steps: 8 });
		await page.mouse.up();
		expect(await at()).toBeLessThan(before - 200);
		await expect(page.locator('html')).not.toHaveAttribute('data-palette', /paper|rot|gelb|nacht/);
		// the drag grabbed a stamp, which a mouse focuses: that is no reason to hold still,
		// so a moment after the hand lets go it drifts again
		expect(await strip.evaluate((el) => el.contains(document.activeElement))).toBe(true);
		const dropped = await at();
		await expect.poll(at, { timeout: 8000 }).toBeGreaterThan(dropped + 1);

		// the button says what it will do, so it carries no pressed state as well
		await places.getByRole('button', { name: 'Pause' }).click();
		await expect(places.getByRole('button', { name: 'Play' })).not.toHaveAttribute('aria-pressed');
	});

	test('the post-its fill the board at every width and never grow giant', async ({ page }) => {
		await open(page, '/#offscreen');
		for (const width of [375, 600, 720, 768, 900, 959, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const m = await page.locator('#offscreen .notes').evaluate((board) => {
				const b = board.getBoundingClientRect();
				const notes = [...board.querySelectorAll('.note')].map(
					(n) => (n as HTMLElement).offsetWidth
				);
				const slots = [...board.querySelectorAll('.slot')].map((n) => n.getBoundingClientRect());
				return {
					biggest: Math.max(...notes),
					edges: Math.round(
						Math.max(
							Math.abs(slots[0].left - b.left),
							Math.max(...slots.map((r) => r.right)) - b.right
						)
					)
				};
			});
			// no bigger than the biggest a desktop shows, six across 90rem
			expect([width, m.biggest <= 208, m.edges]).toEqual([width, true, 0]);
		}
	});

	test('a post-it goes anywhere on the page it is dragged, and is not a palette click', async ({
		page
	}) => {
		await open(page);
		// what loads late above it (the 3D, the logos) would move it while it is measured
		await page.waitForLoadState('networkidle');
		const board = page.locator('#offscreen .board');
		const note = board.locator('.note').first();
		await note.scrollIntoViewIfNeeded();
		await page.waitForLoadState('networkidle');
		const a = (await note.boundingBox())!;
		await page.mouse.move(a.x + 40, a.y + 30);
		await page.mouse.down();
		await page.mouse.move(a.x + 240, a.y + 90, { steps: 10 });
		await page.waitForTimeout(400); // past the pencil's hold
		await expect(page.locator('html')).not.toHaveClass(/drawing/);
		await page.mouse.up();
		const b = (await note.boundingBox())!;
		// a tilted note's box lands within a pixel
		expect(Math.abs(b.x - a.x - 200)).toBeLessThanOrEqual(1);
		expect(Math.abs(b.y - a.y - 60)).toBeLessThanOrEqual(1);
		await expect(page.locator('html')).not.toHaveAttribute('data-palette', /paper|rot|gelb|nacht/);

		// out of its section: up over the stamps, above whatever is there
		const top = (await board.boundingBox())!.y;
		await page.mouse.move(b.x + 40, b.y + 30);
		await page.mouse.down();
		await page.mouse.move(b.x + 40, Math.max(120, top - 160), { steps: 8 });
		await page.mouse.up();
		const c = (await note.boundingBox())!;
		expect(c.y).toBeLessThan(top - 100);
		const onTop = await page.evaluate(
			([x, y]) => !!document.elementFromPoint(x, y)?.closest('.note'),
			[c.x + c.width / 2, c.y + c.height / 2]
		);
		expect(onTop).toBe(true);

		// thrown far away, it stops at the edge of the page
		await page.mouse.move(c.x + 40, c.y + 30);
		await page.mouse.down();
		await page.mouse.move(c.x + 3000, c.y + 30, { steps: 6 });
		await page.mouse.up();
		const d = (await note.boundingBox())!;
		const width = await page.evaluate(() => document.documentElement.clientWidth);
		expect(d.x + d.width).toBeLessThanOrEqual(width + 0.5);

		// arrow keys move a focused one
		await note.focus();
		await page.keyboard.press('ArrowLeft');
		expect(Math.abs((await note.boundingBox())!.x - d.x + 8)).toBeLessThanOrEqual(1);
	});

	test.describe('with a finger, on a phone', () => {
		test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

		/** a real touch, so the browser scrolls when the page lets it */
		async function swipe(
			page: Page,
			from: [number, number],
			to: [number, number],
			rest = 300 // time for a scroll, had there been one
		) {
			const cdp = await page.context().newCDPSession(page);
			const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: [number, number]) =>
				cdp.send('Input.dispatchTouchEvent', {
					type,
					touchPoints: p ? [{ x: p[0], y: p[1] }] : []
				});
			await send('touchStart', from);
			for (let i = 1; i <= 12; i++)
				await send('touchMove', [
					from[0] + ((to[0] - from[0]) * i) / 12,
					from[1] + ((to[1] - from[1]) * i) / 12
				]);
			await page.waitForTimeout(rest);
			await send('touchEnd');
			await cdp.detach();
		}
		const centre = async (l: Locator): Promise<[number, number]> => {
			const b = (await l.boundingBox())!;
			return [b.x + b.width / 2, b.y + b.height / 2];
		};
		const middle = (l: Locator) =>
			l.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));

		test('the easter eggs are off, and the footer says to look on a desktop', async ({ page }) => {
			await open(page);
			const html = page.locator('html');
			const [x, y] = [180, 100]; // empty page, beside the clock
			// a finger held still brings out no pencil
			await swipe(page, [x, y], [x, y]);
			await swipe(page, [x, y], [x, y], 700);
			// five fast taps are five palette changes, not acid mode
			const before = await html.getAttribute('data-palette');
			for (let i = 0; i < 6; i++) await page.touchscreen.tap(x, y);
			await expect(html).not.toHaveAttribute('data-palette', before ?? 'none');
			await expect(page.locator('.acid')).toHaveCount(0);
			// nor does a finger rubbed from side to side erase
			for (let i = 0; i < 4; i++) await swipe(page, [x - 40, y], [x + 40, y], 0);
			await expect(page.locator('.pencil-layer, .eraser-layer')).toHaveCount(0);
			const line = page.locator('[data-x="Eggs"]');
			await expect(line.getByText('Open this on a desktop')).toBeVisible();
			await expect(line.getByText('Easter eggs found')).toBeHidden();
			await expect(line.locator('.egg')).toHaveCount(3);
			await expect(line.locator('[data-found="true"]')).toHaveCount(0);
		});

		test('no Clear mode: no button, no key, and nothing points at one', async ({ page }) => {
			await open(page);
			await expect(page.locator('.clear-btn')).toBeHidden();
			await page.keyboard.press('x');
			await expect(page.locator('html')).not.toHaveClass(/clear/);
			const anatomy = page.locator('#anatomy');
			await anatomy.locator('.fold').click();
			await anatomy.getByRole('button', { name: 'Design system' }).click();
			const slabs = anatomy.locator('[data-x="StackLayers"] [data-i]');
			const words = anatomy.locator('.twhy');
			for (const [i, says] of [
				[2, 'Open it on a desktop'],
				[11, 'The count changes with your screen']
			] as const) {
				// a pile still turning takes no tap
				await expect(async () => {
					await slabs.and(page.locator(`[data-i="${i}"]`)).dispatchEvent('click');
					await expect(words).toContainText(says, { timeout: 300 });
				}).toPass({ timeout: 5000 });
				await expect(words).not.toContainText('Clear button');
			}
			// turned on in a wide window, it goes when the window gets as narrow as a phone
			await page.setViewportSize({ width: 1000, height: 800 });
			await page.evaluate(() => (document.activeElement as HTMLElement).blur());
			await page.keyboard.press('x');
			await expect(page.locator('html')).toHaveClass(/clear/);
			await page.setViewportSize({ width: 390, height: 800 });
			await expect(page.locator('html')).not.toHaveClass(/clear/);
		});

		test('a tapped control keeps no hover: sound off looks as it did before', async ({ page }) => {
			await open(page);
			const look = (l: Locator) =>
				l.evaluate((el) => {
					const s = getComputedStyle(el);
					return [s.backgroundColor, s.color, s.boxShadow, s.transform].join(' / ');
				});
			const sound = page.locator('.snd');
			// awake, and still: raised over its shadow
			await expect(sound).toHaveAttribute('aria-pressed', 'false');
			await expect(sound).toHaveCSS('box-shadow', /2px 2px 0px 0px/);
			const rest = await look(sound);
			const [bg, ink] = await sound.evaluate((el) => {
				const s = getComputedStyle(el);
				return [s.backgroundColor, s.color];
			});
			await sound.tap();
			await expect(sound).toHaveAttribute('aria-pressed', 'true');
			// chosen, as on a desktop: still outlined, moved into its shadow
			await expect(sound).toHaveCSS('background-color', bg);
			await expect(sound).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 2, 2)');
			await sound.tap();
			await expect.poll(() => look(sound)).toBe(rest);

			// filled while the finger is on it, and only then: an arrow of the stamps
			const arrow = page.getByRole('button', { name: 'Next stamp' });
			await middle(arrow);
			const idle = await look(arrow);
			const seen = arrow.evaluate(async (el) => {
				const fills = new Set<string>();
				const start = performance.now();
				while (performance.now() - start < 1000) {
					await new Promise(requestAnimationFrame);
					const s = getComputedStyle(el);
					fills.add(`${s.backgroundColor} / ${s.color}`);
				}
				return [...fills];
			});
			await arrow.tap();
			expect(await seen).toEqual([`${bg} / ${ink}`, `${ink} / ${bg}`]);
			await expect.poll(() => look(arrow)).toBe(idle);

			// and nothing else on the site can be left with one
			for (const url of ['/', '/projects/silvia']) {
				await page.goto(url);
				const loose = await page.evaluate(() => {
					const found: string[] = [];
					const look = (rules: CSSRuleList, mouse: boolean) => {
						for (const r of rules) {
							const media = r instanceof CSSMediaRule && r.conditionText.includes('hover: hover');
							if (r instanceof CSSStyleRule && r.selectorText.includes(':hover') && !mouse)
								found.push(r.selectorText);
							if ('cssRules' in r) look(r.cssRules as CSSRuleList, mouse || media);
						}
					};
					for (const s of document.styleSheets) look(s.cssRules, false);
					return found;
				});
				expect(loose).toEqual([]);
			}
		});

		test('a tap sounds, also after the phone has taken the audio away', async ({ page }) => {
			// listen to what goes to the speaker: the loudest sample since the last look
			await page.addInitScript(() => {
				const w = window as unknown as {
					heard: () => number;
					contexts: AudioContext[];
					notes: number;
				};
				w.contexts = [];
				let peak = 0;
				w.heard = () => {
					const p = peak;
					peak = 0;
					return p;
				};
				// every note the page starts, heard or not
				const start = AudioScheduledSourceNode.prototype.start;
				w.notes = 0;
				OscillatorNode.prototype.start = function (this: OscillatorNode, at?: number) {
					w.notes++;
					start.call(this, at);
				};
				const connect = AudioNode.prototype.connect as (n: AudioNode) => AudioNode;
				AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
					if (to instanceof AudioDestinationNode) {
						const ear = this.context.createAnalyser();
						w.contexts.push(this.context as AudioContext);
						connect.call(this, ear);
						// a trickle far under hearing: with no input at all, the ear would stop
						// and go on showing the last note
						const hum = new ConstantSourceNode(this.context, { offset: 1e-6 });
						connect.call(hum, ear);
						hum.start();
						const data = new Float32Array(ear.fftSize);
						setInterval(() => {
							if (this.context.state !== 'running') return;
							ear.getFloatTimeDomainData(data);
							for (const v of data) peak = Math.max(peak, Math.abs(v));
						}, 10);
					}
					return connect.call(this, to);
				} as typeof AudioNode.prototype.connect;
			});
			await open(page);
			type Ears = { heard: () => number; contexts: AudioContext[]; notes: number };
			const heard = () => page.evaluate(() => (window as unknown as Ears).heard());
			const contexts = () =>
				page.evaluate(() => (window as unknown as Ears).contexts.map((c) => c.state));
			const swatch = page.getByRole('button', { name: 'Paper palette' });
			const other = page.getByRole('button', { name: 'Nacht palette' });

			// opened inside the tap itself, as an iPhone wants it: already there when the click ends
			const inTheTap = page.evaluate(
				() =>
					new Promise<number>((done) =>
						addEventListener('click', () => done((window as unknown as Ears).contexts.length), {
							once: true
						})
					)
			);
			await page.locator('.snd').tap();
			expect(await inTheTap).toBe(1);
			await expect.poll(heard).toBeGreaterThan(0.1);
			// loud enough for a phone's speaker, and not distorted
			await expect.poll(heard).toBeLessThan(0.001);
			await swatch.tap();
			await expect.poll(heard).toBeGreaterThan(0.15);
			expect(await contexts()).toEqual(['running']);

			// another app, or the lock screen: let go, and back with the next tap
			await page.evaluate(() => {
				Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
				document.dispatchEvent(new Event('visibilitychange'));
				delete (document as unknown as Record<string, unknown>).visibilityState;
			});
			await expect.poll(contexts).toEqual(['closed']);
			await expect.poll(heard).toBeLessThan(0.001);
			await other.tap();
			await expect.poll(heard).toBeGreaterThan(0.02);

			// a call: Safari leaves the context interrupted
			await page.evaluate(() =>
				Object.defineProperty((window as unknown as Ears).contexts[1], 'state', {
					value: 'interrupted'
				})
			);
			await expect.poll(heard).toBeLessThan(0.001);
			await swatch.tap();
			await expect.poll(heard).toBeGreaterThan(0.02);
			expect((await contexts())[2]).toBe('running');

			// and off is off
			await page.locator('.snd').tap();
			await expect.poll(heard).toBeLessThan(0.001);
			const notes = () => page.evaluate(() => (window as unknown as Ears).notes);
			const before = await notes();
			expect(before).toBeGreaterThan(0);
			await other.tap();
			await page.waitForTimeout(400);
			expect(await notes()).toBe(before);
			expect(await heard()).toBeLessThan(0.001);
		});

		test('sound is off until one tap turns it on, on a silent iPhone too', async ({ page }) => {
			// Safari's audio session, which Chrome does not have: "playback" ignores silent mode
			await page.addInitScript(() => {
				Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
				const w = window as unknown as { opened: string[] };
				w.opened = [];
				window.AudioContext = class extends AudioContext {
					constructor() {
						super();
						w.opened.push(
							(navigator as unknown as { audioSession: { type: string } }).audioSession.type
						);
					}
				};
			});
			await open(page);
			const type = () =>
				page.evaluate(
					() => (navigator as unknown as { audioSession: { type: string } }).audioSession.type
				);
			/** the session each audio context was opened under */
			const opened = () => page.evaluate(() => (window as unknown as { opened: string[] }).opened);
			const sound = page.locator('.snd');

			// off, and nothing opens: the phone's own music plays on
			await expect(sound).toHaveAttribute('aria-pressed', 'false');
			await page.getByRole('button', { name: 'Paper palette' }).tap();
			await page.waitForTimeout(300);
			expect(await opened()).toEqual([]);
			expect(await type()).toBe('auto');

			// one tap
			await sound.tap();
			await expect(sound).toHaveAttribute('aria-pressed', 'true');
			expect(await type()).toBe('playback');
			expect(await opened()).toEqual(['playback']);

			// remembered, and heard with the first tap of the next visit
			await page.reload();
			await expect(sound).toHaveAttribute('aria-pressed', 'true');
			expect(await opened()).toEqual([]);
			await page.getByRole('button', { name: 'Nacht palette' }).tap();
			await expect.poll(opened).toEqual(['playback']);

			// off again, and the phone's music may go on
			await sound.tap();
			await expect(sound).toHaveAttribute('aria-pressed', 'false');
			expect(await type()).toBe('auto');
		});

		test('the hero has one filled button, and all three share their type', async ({ page }) => {
			await open(page);
			const look = (l: Locator) =>
				l.evaluate((el) => {
					const s = getComputedStyle(el);
					const type = [s.fontFamily, s.fontSize, s.fontWeight, s.letterSpacing, s.lineHeight];
					return { type: type.join(), fill: s.backgroundColor, ink: s.color };
				});
			const studio = await look(page.locator('#top .cta').nth(0));
			const project = await look(page.locator('#top .cta').nth(1));
			const copy = await look(page.locator('#top .copy'));
			expect(project.type).toBe(studio.type);
			expect(copy).toEqual(project);
			expect(studio.fill).toBe(project.ink);

			// the two sites side by side, each label whole on one line, down to a 320 px screen
			for (const width of [320, 360, 375, 393, 430, 700]) {
				await page.setViewportSize({ width, height: 812 });
				const [a, b] = await page.locator('#top .cta').evaluateAll((l) =>
					l.map((el) => {
						const text = document.createRange();
						text.selectNode([...el.childNodes].find((n) => n.textContent!.trim())!);
						const t = text.getBoundingClientRect();
						const { x, y, right, width, height } = el.getBoundingClientRect();
						const fits = t.left >= x + 8 && t.right <= right - 8;
						return { y, right, width, height, fits };
					})
				);
				expect(b.y).toBe(a.y);
				expect(b.width).toBeCloseTo(a.width, 0);
				expect(a.height).toBeLessThan(60);
				expect([width, a.fits, b.fits]).toEqual([width, true, true]);
				expect(b.right).toBeLessThanOrEqual(width - 20);
			}
		});

		test('a post-it follows the finger and the page holds still, up to the edge', async ({
			page
		}) => {
			await open(page);
			const note = page.locator('#offscreen .note').first();
			await middle(note);
			await page.waitForLoadState('networkidle');
			await middle(note);
			const y = await page.evaluate(() => scrollY);
			const a = await centre(note);
			await swipe(page, a, [a[0] + 60, a[1] - 200]);
			const b = await centre(note);
			expect(await page.evaluate(() => scrollY)).toBe(y);
			expect(Math.abs(b[0] - a[0] - 60)).toBeLessThanOrEqual(1);
			expect(Math.abs(b[1] - a[1] + 200)).toBeLessThanOrEqual(1);
			// to the bottom of the screen, where a mouse would take the page along
			await swipe(page, b, [b[0], 800]);
			expect(await page.evaluate(() => scrollY)).toBe(y);
		});

		test('the stamps drift by themselves; a finger taps one and never drags them', async ({
			page
		}) => {
			await open(page);
			const row = page.locator('#offscreen .hand');
			await middle(row);
			await page.waitForLoadState('networkidle');
			await middle(row);
			const track = row.locator('.track');
			const [x, y] = await centre(row);
			const at = () => track.evaluate((el) => -new DOMMatrix(getComputedStyle(el).transform).e);
			/** how the row moves for a while: px a second, and the longest single jump */
			const watch = (ms: number) =>
				track.evaluate(async (el, ms) => {
					const read = () => -new DOMMatrix(getComputedStyle(el).transform).e;
					const start = performance.now();
					const first = read();
					let last = first;
					let jump = 0;
					while (performance.now() - start < ms) {
						await new Promise(requestAnimationFrame);
						const now = read();
						jump = Math.max(jump, Math.abs(now - last));
						last = now;
					}
					return { speed: ((last - first) / (performance.now() - start)) * 1000, jump };
				}, ms);

			// by itself, slowly
			const alone = await watch(1000);
			expect(alone.speed).toBeGreaterThan(15);
			expect(alone.speed).toBeLessThan(30);

			// a swipe hurries it that way, smoothly, and it slows down to its own pace
			for (const way of [1, -1]) {
				const hurried = watch(1300);
				await swipe(page, [x + 120 * way, y], [x - 120 * way, y], 0);
				const { speed, jump } = await hurried;
				expect(speed * way).toBeGreaterThan(50);
				expect(jump).toBeLessThan(60);
				await page.waitForTimeout(1000);
				const calm = await watch(800);
				expect(calm.speed).toBeGreaterThan(15);
				expect(calm.speed).toBeLessThan(30);
			}
			// it never follows the finger: resting on it, or lifted, it only drifts
			const cdp = await page.context().newCDPSession(page);
			const touch = (type: 'touchStart' | 'touchEnd', points: { x: number; y: number }[]) =>
				cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
			await touch('touchStart', [{ x, y }]);
			expect((await watch(700)).speed).toBeGreaterThan(15);
			await touch('touchEnd', []);
			expect(await row.evaluate((el) => el.scrollLeft)).toBe(0);
			// that long press may have taken a stamp: put it back
			const any = row.locator('.copy').first().locator('.stamp[aria-pressed="true"]');
			if (await any.count()) await any.evaluate((el: HTMLElement) => el.click());

			// a tap takes that stamp and the row holds still; again, and it drifts on
			await page.touchscreen.tap(x, y);
			const taken = row.locator('.copy').first().locator('.stamp[aria-pressed="true"]');
			await expect(taken).toHaveCount(1);
			expect((await watch(800)).jump).toBeLessThan(1); // it stops on the next frame
			expect((await watch(300)).jump).toBe(0);
			await swipe(page, [x + 120, y], [x - 120, y]);
			expect((await watch(300)).jump).toBe(0);
			await page.touchscreen.tap(x, y);
			await expect(taken).toHaveCount(0);
			expect((await watch(800)).speed).toBeGreaterThan(15);

			// Pause stops it, and the arrows go one stamp along
			await page.locator('#offscreen').getByRole('button', { name: 'Pause' }).tap();
			// it stops on the next frame: measure from where it stands
			await expect.poll(async () => (await watch(100)).jump).toBe(0);
			const before = await at();
			await page.getByRole('button', { name: 'Next stamp' }).tap();
			await expect.poll(async () => Math.round((await at()) - before)).toBe(75);
			await page.getByRole('button', { name: 'Previous stamp' }).tap();
			await expect.poll(async () => Math.round((await at()) - before)).toBe(0);

			// the end of a round shows the same stamps, in the same places, as its start
			const show = (part: number) =>
				track.evaluate((el, part) => {
					const [a] = el.getAnimations();
					a.currentTime = Number(a.effect!.getComputedTiming().duration) * part;
					const box = el.parentElement!.getBoundingClientRect();
					return [...el.querySelectorAll('.slot')]
						.map((s) => ({
							r: s.getBoundingClientRect(),
							n: s.querySelector('.code')!.textContent
						}))
						.filter(({ r }) => r.right > box.left && r.left < box.right - 1)
						.map(({ r, n }) => `${n} ${Math.round(r.left)}`);
				}, part);
			const start = await show(0);
			expect(start.length).toBeGreaterThan(3);
			expect((await show(0.9999999)).slice(-start.length)).toEqual(start);

			// a vertical swipe that starts on them scrolls the page
			const top = await page.evaluate(() => scrollY);
			await swipe(page, [x, y], [x, y - 200]);
			expect(await page.evaluate(() => scrollY)).toBeGreaterThan(top + 100);
		});
	});

	for (const [screen, viewport] of Object.entries({
		desktop: { width: 1280, height: 720 },
		phone: { width: 375, height: 812 }
	}))
		test(`a reload starts at the top, going back returns to the place: ${screen}`, async ({
			page
		}) => {
			await page.setViewportSize(viewport);
			const y = () => page.evaluate(() => scrollY);
			/** the highest the page gets to while it loads and settles */
			const settled = async () => {
				let max = 0;
				for (let i = 0; i < 10; i++) {
					max = Math.max(max, await y());
					await page.waitForTimeout(100);
				}
				return max;
			};
			const down = () => page.evaluate(() => scrollTo({ top: 2400, behavior: 'instant' }));
			await open(page);
			await down();
			for (let i = 0; i < 2; i++) {
				await page.reload();
				expect(await settled()).toBe(0);
				await expect(page.locator('.clock .tabular')).toHaveText(/^\d\d:\d\d:\d\d$/);
				await down();
			}
			// an address with a section still opens there, and its reload starts at the top
			await open(page, '/#work');
			await expect.poll(y).toBeGreaterThan(500);
			await page.reload();
			expect(await settled()).toBe(0);
			expect(new URL(page.url()).hash).toBe('');

			// to a project and back: where it was
			await down();
			const left = await y();
			await page.evaluate(() =>
				document.querySelector<HTMLElement>('a[href^="/projects/"]:not([href*="."])')!.click()
			);
			await expect(page).toHaveURL(/projects\//);
			await page.goBack();
			await expect.poll(async () => Math.abs((await y()) - left)).toBeLessThan(200);
		});

	test('both belts run from the ruler to the right edge of the screen', async ({ page }) => {
		for (const width of [768, 1280]) {
			await page.setViewportSize({ width, height: 900 });
			await open(page);
			const ruler = await page
				.locator('.ruler')
				.evaluate((el) =>
					getComputedStyle(el).display === 'none' ? 0 : el.getBoundingClientRect().right
				);
			// the ruler shows only on a wide screen; without it a belt starts at the screen's edge
			expect(ruler).toBe(width >= 960 ? 20 : 0);
			for (const belt of ['#work .reel', '#offscreen .strip']) {
				const b = (await page.locator(belt).boundingBox())!;
				expect(Math.abs(b.x - ruler)).toBeLessThanOrEqual(0.5);
				expect(Math.abs(b.x + b.width - width)).toBeLessThanOrEqual(0.5);
			}
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
		}
	});

	test('the car orbits on drag without changing the palette and Reset brings it back', async ({
		page
	}) => {
		await open(page);
		const method = page.locator('#method');
		const view = method.getByRole('img', { name: /911 in bricks/ });
		await method.locator('.stage').scrollIntoViewIfNeeded();
		await expect(view).toBeVisible({ timeout: 10000 });
		const spec = method.locator('.stage-spec .s');
		await expect(spec).toContainText('yaw 45°');
		const before = await page.locator('html').getAttribute('data-palette');
		const box = (await view.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 + 150, box.y + box.height / 2 - 40, { steps: 8 });
		await page.mouse.up();
		await expect(spec).not.toContainText('yaw 45°');
		expect(await page.locator('html').getAttribute('data-palette')).toBe(before);
		await method.getByRole('button', { name: 'Reset' }).click();
		await expect(spec).toContainText('yaw 45° · pitch 35°');
		await expect(method.getByRole('button', { name: 'Reset' })).toHaveAttribute(
			'aria-disabled',
			'true'
		);
	});

	test('turning the globe and letting go off it is not a palette click', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/#offscreen');
		const globe = page.locator('#offscreen .globe');
		await globe.scrollIntoViewIfNeeded();
		await expect(globe.locator('canvas')).toBeVisible({ timeout: 10000 });
		const before = await page.locator('html').getAttribute('data-palette');
		const box = (await globe.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		// out past its edge, onto the page
		await page.mouse.move(box.x - 60, box.y + box.height / 2 + 30, { steps: 10 });
		await page.mouse.up();
		await page.waitForTimeout(300);
		expect(await page.locator('html').getAttribute('data-palette')).toBe(before);
	});

	test('a typed name labels the cursor and typing x in it does not toggle Clear mode', async ({
		page
	}) => {
		await open(page);
		const field = page.getByRole('textbox', { name: /stalker/i });
		await field.fill('Ada x');
		await expect(page.locator('html')).not.toHaveClass(/clear/);
		await page.mouse.move(400, 400);
		await page.mouse.move(420, 420);
		await expect(page.locator('[data-x="CursorTag"]')).toHaveText('Ada x');
		await field.fill('');
		await expect(page.locator('[data-x="CursorTag"]')).toHaveCount(0);
	});

	test('Carlos, the first link, takes you back to the top, every time', async ({ page }) => {
		await open(page);
		const carlos = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', {
			name: /Carlos/
		});
		for (const section of ['Work', 'Anatomy']) {
			await page
				.getByRole('navigation', { name: 'Sections' })
				.getByRole('link', { name: new RegExp(section) })
				.click();
			await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(400);
			await carlos.click();
			await expect.poll(() => page.evaluate(() => scrollY), { timeout: 5000 }).toBe(0);
		}
	});

	test('with a mouse the sound starts on, and is remembered off', async ({ page }) => {
		await open(page);
		const sound = page.locator('.snd');
		await expect(sound).toHaveAttribute('aria-pressed', 'true');
		await sound.click();
		await page.reload();
		await expect(sound).toHaveAttribute('aria-pressed', 'false');
	});

	test('the page shows the right speaker before it wakes', async ({ browser }) => {
		for (const touch of [true, false]) {
			const context = await browser.newContext({
				javaScriptEnabled: false,
				hasTouch: touch,
				isMobile: touch
			});
			const page = await context.newPage();
			await page.goto('/');
			await expect(page.locator('.snd .by-touch')).toBeVisible({ visible: touch });
			await expect(page.locator('.snd .by-mouse')).toBeVisible({ visible: !touch });
			await context.close();
		}
	});

	test('X toggles Clear mode', async ({ page }) => {
		await open(page);
		await page.keyboard.press('x');
		await expect(page.locator('html')).toHaveClass(/clear/);
		await page.keyboard.press('Escape');
		await expect(page.locator('html')).not.toHaveClass(/clear/);
	});

	test('a mark alone answers the pointer by itself: no square comes up under it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/#talk');
		const mark = page.locator('#talk .links a').last();
		await mark.scrollIntoViewIfNeeded();
		await mark.hover();
		await expect
			.poll(() =>
				mark.evaluate((a) => [
					getComputedStyle(a).backgroundColor,
					getComputedStyle(a.querySelector('svg')!).translate
				])
			)
			.toEqual(['rgba(0, 0, 0, 0)', '0px -2px']);
	});

	test('the hand shows over what can be clicked, and only there', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/#work');
		const cursor = (selector: string) =>
			page
				.locator(selector)
				.first()
				.evaluate((e) => getComputedStyle(e).cursor);
		const arrow = await cursor('html');
		expect(arrow).toContain('url(');
		for (const clickable of ['#work .row .link', '#work .past > summary', 'header.nav button']) {
			const c = await cursor(clickable);
			expect([clickable, c.includes('url(') && c !== arrow]).toEqual([clickable, true]);
		}
		// the words round them keep the arrow
		expect(await cursor('#work .row .years')).toBe(arrow);
	});

	test('the inspector tells each thing by what it is: a drawing has no font, words do', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/#human');
		// Kai could stand on what is pointed at, and a scroll puts the tip away
		await page.addStyleTag({ content: '.companion { display: none !important }' });
		await page.keyboard.press('x');
		await expect(page.locator('html')).toHaveClass(/clear/);
		const tip = page.locator('.tip[data-inspector]');
		const at = async (selector: string) => {
			const target = page.locator(selector).first();
			await target.scrollIntoViewIfNeeded();
			await page.waitForTimeout(300);
			const box = (await target.boundingBox())!;
			await page.mouse.move(box.x + box.width / 2 - 2, box.y + box.height / 2 - 2);
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		};
		// a skill's shape, drawn in pixels: its grid and its inks
		await at('#human .spin svg');
		await expect(tip).toContainText('pixels');
		await expect(tip).toContainText('inks');
		await expect(tip).not.toContainText('font');
		// its name: words, so a font
		await at('#human .skill .name');
		await expect(tip).toContainText('font');
		await expect(tip).not.toContainText('pixels');
	});

	test('a shared link says both sentences, and its image has the address of its version', async ({
		page,
		request
	}) => {
		await page.goto('/');
		const meta = (p: string) => page.locator(`meta[property="${p}"]`).getAttribute('content');
		expect(await meta('og:description')).toBe(
			'I design things and build them myself, with no handoff in between. Product, code and AI, start to finish.'
		);
		const image = new URL((await meta('og:image'))!);
		const file = await request.get(image.pathname + image.search);
		expect(file.headers()['content-type']).toBe('image/png');
		const hash = createHash('sha256').update(await file.body());
		expect(image.searchParams.get('v')).toBe(hash.digest('hex').slice(0, 8));
	});

	test('agent files are served and generated from content', async ({ request }) => {
		const llms = await request.get('/llms.txt');
		expect(llms.ok()).toBe(true);
		expect(await llms.text()).toContain('# Carlos Lucero');

		const skill = await (await request.get('/skill/SKILL.md')).text();
		expect(skill).toMatch(/^---\nname: carlos-lucero\ndescription: /);

		const json = await (await request.get('/portfolio.json')).json();
		expect(json.name).toBe('Carlos Lucero');
		expect(json.experience.length).toBeGreaterThan(0);
	});

	test('Kai opens the chat behind the ruler and lives on it while it is open', async ({ page }) => {
		await page.setViewportSize({ width: 1600, height: 900 });
		await open(page);
		const kai = page.locator('.companion');
		await expect(kai).toHaveClass(/\bshown\b/, { timeout: 8000 });
		await page.getByRole('button', { name: 'Ask Kai' }).click();
		const chat = page.getByRole('complementary', { name: 'Kai' });
		await expect(chat).toBeVisible();
		await expect(page.locator('#side-q')).toBeFocused();
		// Carlos says who it is
		await expect(chat).toContainText('This is Kai, my agent. He can answer questions about me.');
		// the page moves over beside it, under the nav: the ruler starts where the chat ends,
		// the nav stays across the window
		const x = (sel: string) => page.locator(sel).evaluate((el) => el.getBoundingClientRect().x);
		await expect.poll(() => x('.ruler')).toBe(360);
		await expect.poll(() => x('main')).toBe(360);
		expect(await x('header.nav')).toBe(0);
		const under = await page.evaluate(
			() =>
				document.querySelector('#side-chat')!.getBoundingClientRect().top >=
				document.querySelector('header.nav')!.getBoundingClientRect().bottom - 1
		);
		expect(under).toBe(true);
		// Kai jumps over and stands on the question field
		await expect(kai).toHaveClass(/\bdocked\b/);
		const onField = () =>
			page.evaluate(() => {
				const k = document.querySelector('.companion')!.getBoundingClientRect();
				const f = document.querySelector('#side-chat [data-perch]')!.getBoundingClientRect();
				return Math.abs(k.bottom - f.top) <= 3 && k.left >= 0 && k.right <= 360;
			});
		await expect.poll(onField).toBe(true);
		// no suggested questions, only the field; dictation and voice are there, and off
		await expect(chat.locator('.chip')).toHaveCount(0);
		for (const name of [/^Dictate/, /^Talk with Kai by voice/])
			await expect(chat.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
		// it answers from the page, and says so when the page does not know
		await page.locator('#side-q').fill('Are you available?');
		await page.keyboard.press('Enter');
		await expect(chat.getByRole('log')).toContainText('To ask about availability');
		await page.locator('#side-q').fill('favourite pizza?');
		await chat.getByRole('button', { name: 'Send' }).click();
		await expect(chat.getByRole('log')).toContainText("don't guess");
		// Escape shuts it: Kai goes back to the page, and the focus to Kai
		await page.locator('#side-q').focus();
		await page.keyboard.press('Escape');
		await expect(chat).toBeHidden();
		await expect.poll(() => x('.ruler')).toBe(0);
		await expect(kai).not.toHaveClass(/\bdocked\b/);
		await expect(page.getByRole('button', { name: 'Ask Kai' })).toBeFocused();
		// a click on Kai opens it, and on the chat a click on Kai shuts it again
		await expect(kai).toHaveClass(/\bshown\b/, { timeout: 8000 });
		await page.getByRole('button', { name: 'Ask Kai' }).click();
		await expect(chat).toBeVisible();
		await expect(kai).toHaveClass(/\bdocked\b/);
		await expect.poll(onField).toBe(true);
		await page.getByRole('button', { name: 'Ask Kai' }).click();
		await expect(chat).toBeHidden();
		// once the page is still it lands on something, never on air
		await expect(kai).not.toHaveClass(/\bdocked\b/, { timeout: 3000 });
		await expect
			.poll(
				() =>
					page.evaluate(() => {
						const k = document.querySelector('.companion .me')!.getBoundingClientRect();
						const under = document.elementFromPoint(k.left + k.width / 2, k.bottom + 2);
						return !!under && under !== document.body && under.tagName !== 'HTML';
					}),
				{ timeout: 5000 }
			)
			.toBe(true);
	});

	test('the chat glides with its ruler, whole, and the page keeps its place', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/#human');
		// the four names the first thing under the nav: what the reader has at the top
		const name = page.locator('#human .name').first();
		const top = () => name.evaluate((el) => Math.round(el.getBoundingClientRect().top));
		// the page is still on its way to #human when it opens: placed again until it stays
		await expect(async () => {
			await name.evaluate((el) =>
				scrollBy({ top: el.getBoundingClientRect().top - 90, behavior: 'instant' })
			);
			await page.waitForTimeout(400);
			expect(await top()).toBe(90);
		}).toPass({ timeout: 8000 });
		const before = await top();
		await page.locator('.ruler').evaluate((el) => el.focus({ preventScroll: true }));
		for (const end of ['336', '0']) {
			const seen = await page.evaluate(async () => {
				const ruler = document.querySelector('.ruler')!;
				const chat = document.querySelector('#side-chat')!;
				const start = performance.now();
				ruler.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
				let [apart, hidden, still] = [0, false, 0];
				const places = new Set<number>();
				while (document.documentElement.classList.contains('side-moving')) {
					await new Promise(requestAnimationFrame);
					if (!document.documentElement.classList.contains('side-moving')) break;
					const [r, c] = [ruler.getBoundingClientRect(), chat.getBoundingClientRect()];
					apart = Math.max(apart, Math.abs(r.left - c.right));
					hidden ||= getComputedStyle(chat).visibility !== 'visible';
					places.add(Math.round(r.left));
					still = performance.now() - start;
				}
				return { apart, hidden, still, places: places.size };
			});
			expect(seen.apart).toBeLessThan(1);
			expect(seen.hidden).toBe(false);
			// all of its time, in the built page too, and through places on the way
			expect(seen.still).toBeGreaterThan(380);
			expect(seen.places).toBeGreaterThan(4);
			await expect(page.locator('.ruler')).toHaveAttribute('aria-valuenow', end);
			expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(2);
		}
		// nothing is left moved, stretched or cut
		expect(
			await page.evaluate(() => document.querySelectorAll('.bleed[style*="margin"]').length)
		).toBe(0);
	});

	test('the ruler drags the chat out and back, and takes keys', async ({ page }) => {
		await page.setViewportSize({ width: 1600, height: 900 });
		await open(page);
		const chat = page.getByRole('complementary', { name: 'Kai' });
		const ruler = page.getByRole('separator', { name: 'Chat' });
		await expect(chat).toBeHidden();
		const drag = async (from: number, to: number) => {
			await page.mouse.move(from, 450);
			await page.mouse.down();
			await page.mouse.move((from + to) / 2, 450, { steps: 8 });
			await page.mouse.move(to, 450, { steps: 8 });
			await page.mouse.up();
		};
		// out from the window's edge, to the 8 px unit
		await drag(10, 400);
		await expect(chat).toBeVisible();
		await expect(ruler).toHaveAttribute('aria-valuenow', '392');
		// back near the edge: it shuts
		await drag(402, 40);
		await expect(ruler).toHaveAttribute('aria-valuenow', '0');
		await expect(chat).toBeHidden();
		// Enter opens it as wide as it was and keeps the focus, an arrow widens it a unit
		await ruler.focus();
		await page.keyboard.press('Enter');
		await expect(ruler).toHaveAttribute('aria-valuenow', '392');
		await expect(ruler).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect(ruler).toHaveAttribute('aria-valuenow', '400');
		// never so wide that the page has less than a desktop's 960 px, zoomed to 115 %
		await page.keyboard.press('End');
		await expect(ruler).toHaveAttribute('aria-valuenow', '496');
		await expect(ruler).toHaveAttribute('aria-valuemax', '496');
		// with it open, the eraser rubs out where the pointer is: its layer covers the window
		// (once the chat has finished gliding out, so the page is still under the pointer)
		await page.waitForTimeout(700);
		await page.mouse.move(800, 420);
		for (let i = 0; i < 8; i++) await page.mouse.move(i % 2 ? 800 : 860, 420);
		await expect(page.locator('html')).toHaveClass(/\berasing\b/);
		const layer = (await page.locator('.eraser-layer').boundingBox())!;
		expect([layer.x, layer.y, layer.width]).toEqual([0, 0, 1600]);
	});

	test('in a window too narrow for both, the chat lies over the page instead', async ({ page }) => {
		await page.setViewportSize({ width: 1024, height: 800 });
		await open(page);
		const left = () => page.locator('main').evaluate((el) => el.getBoundingClientRect().left);
		const before = await left();
		await page.getByRole('separator', { name: 'Chat' }).focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('complementary', { name: 'Kai' })).toBeVisible();
		await expect(page.getByRole('separator', { name: 'Chat' })).toHaveAttribute(
			'aria-valuenow',
			'280'
		);
		// the page keeps its width and its place: nothing reflows under it
		await page.waitForTimeout(300);
		expect(await left()).toBe(before);
	});

	test('Kai says it can be asked, for a moment, once it stands in sight', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page);
		const hint = page.locator('.companion .hint');
		await expect(hint).toHaveText('Ask me something', { timeout: 10000 });
		// over its head, and no second name for a screen reader
		await expect(hint).toHaveAttribute('aria-hidden', 'true');
		const [h, k] = await Promise.all([
			hint.boundingBox(),
			page.locator('.companion .me').boundingBox()
		]);
		expect(h!.y + h!.height).toBeLessThanOrEqual(k!.y + 4);
		await expect(hint).toHaveCount(0, { timeout: 6000 });
	});

	test('every title and subtitle starts on one left edge, the number over the title and the opening line beside it', async ({
		page
	}) => {
		await open(page, '/');
		for (const width of [375, 768, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const off = await page.evaluate(() => {
				const out: string[] = [];
				for (const s of document.querySelectorAll('section[id]')) {
					const h2 = s.querySelector('.head h2');
					if (!h2) continue;
					// the page's left edge: the wrap's content box
					const wrap = s.querySelector('.wrap')!;
					const edge =
						wrap.getBoundingClientRect().left + parseFloat(getComputedStyle(wrap).paddingLeft);
					const title = h2.getBoundingClientRect();
					if (Math.abs(title.left - edge) > 0.5)
						out.push(`${s.id}: the title at ${Math.round(title.left - edge)}`);
					// Where I've volunteered stands beside Where I've studied on a desktop
					const reading = s.querySelectorAll(
						innerWidth >= 960
							? 'h3.subhead:not([data-x="Volunteering"] *), .human .mail'
							: 'h3.subhead, .human .mail'
					);
					for (const el of reading) {
						const r = el.getBoundingClientRect();
						if (r.width && Math.abs(r.left - edge) > 0.5)
							out.push(
								`${s.id}: ${el.textContent!.trim().slice(0, 24)} at ${Math.round(r.left - edge)}`
							);
					}
					const num = s.querySelector('.head .num .pixel')!.getBoundingClientRect();
					if (Math.abs(num.left - edge) > 0.5 || num.bottom > title.top + 1)
						out.push(`${s.id}: the number not over the title`);
					// the opening line: under the title, margin to margin; beside it on a desktop,
					// its capitals level with the title's (both boxes start at their capitals)
					const lede = s.querySelector('.head .lede')?.getBoundingClientRect();
					if (lede?.width) {
						const desk = innerWidth >= 960;
						// a desktop: from the first column a gutter clear of the title (the eighth at
						// the latest) to the right margin, a hairline down its left side
						const wrap = s.querySelector('.wrap')!;
						const st = getComputedStyle(wrap);
						const box = wrap.getBoundingClientRect();
						const right = box.right - parseFloat(st.paddingRight);
						const hs = getComputedStyle(s.querySelector('.head')!);
						const gap = parseFloat(hs.columnGap);
						const cols = hs.gridTemplateColumns.split(' ').map(parseFloat);
						const starts = cols.map(
							(_, i) => edge + cols.slice(0, i).reduce((a, c) => a + c + gap, 0)
						);
						const clear = starts.slice(0, 8).find((x) => x >= title.right + gap) ?? starts[7];
						const ps = getComputedStyle(s.querySelector('.head .lede')!);
						const ok = desk
							? Math.abs(lede.left - clear) <= 1 &&
								Math.abs(lede.right - right) <= 1 &&
								Math.abs(lede.top - title.top) <= 1 &&
								ps.borderLeftStyle === 'solid'
							: Math.abs(lede.left - edge) <= 0.5 &&
								Math.abs(lede.right - right) <= 1 &&
								lede.top > title.bottom;
						if (!ok)
							out.push(
								`${s.id}: the opening line at ${Math.round(lede.left - edge)}, ${Math.round(lede.top - title.top)}`
							);
					}
				}
				return out;
			});
			expect([width, off]).toEqual([width, []]);
		}
	});

	test('the hero says one sentence on a phone, and both on wider screens', async ({ page }) => {
		await open(page);
		const lead = page.locator('#top .about .lead');
		for (const [width, both] of [
			[375, false],
			[768, true],
			[1440, true]
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			const said = (await lead.innerText()).trim();
			expect(said).toBe(
				'I design things and build them myself, with no handoff in between.' +
					(both ? ' Product, code and AI, start to finish.' : '')
			);
		}
	});

	test('Talk has no chat box: the human on one side, the extras on the other', async ({ page }) => {
		await open(page, '/#talk');
		const talk = page.locator('#talk');
		const line = async (width: number) => {
			const mail = talk.locator('.mail');
			const lh = await mail.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
			expect([width, (await mail.boundingBox())!.height < lh * 1.5]).toEqual([width, true]);
			// every file's name on one line
			const names = await talk
				.locator('.doc .nm')
				.evaluateAll((els) =>
					els.map(
						(el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)
					)
				);
			expect([width, names.every((n) => n < 1.5)]).toEqual([width, true]);
			// all measured in one go, so a scroll in between cannot move one of them
			const at = () =>
				talk.evaluate((t) => {
					const r = (q: string) => t.querySelector(q)!.getBoundingClientRect();
					return {
						linksFirst: r('.links').top < r('.docs').top,
						// how far the address, the files and the languages start from the title's
						// edge, the page's left edge; and the machine, under them on a phone
						axis: Math.max(
							...['.mail', '.docs', '.langs'].map((q) => Math.abs(r(q).left - r('.head h2').left))
						),
						machine: Math.abs(r('.faves-slot').left - r('.head h2').left),
						sides: r('.extras').left > r('.human').right - 1,
						// the container query's own width: the wrap's content box
						room: (() => {
							const w = t.querySelector('.wrap')!;
							const st = getComputedStyle(w);
							const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
							const inner =
								w.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
							return inner >= 62 * rem;
						})(),
						top: Math.round(r('.extras').top - r('.human').top)
					};
				});
			// every width: the files right under the address, the links under them, spread across
			// the first two files, CV and Portfolio (the marks, not their targets, at the edges)
			expect([width, (await at()).linksFirst]).toEqual([width, false]);
			const span = await talk.evaluate((t) => {
				const marks = [...t.querySelectorAll('.links svg')].map((m) => m.getBoundingClientRect());
				const tiles = [...t.querySelectorAll('.doc')].map((d) => d.getBoundingClientRect());
				return Math.round(
					Math.max(
						Math.abs(marks[0].left - tiles[0].left),
						Math.abs(marks.at(-1)!.right - tiles[1].right)
					)
				);
			});
			expect([width, span]).toEqual([width, 0]);
			// what he speaks, under the links: a flag and a level each, the flags one size; one
			// line wherever the four fit (a phone's too), its first flag and last level at the
			// column's edges, two by two only where they do not
			const langs = await talk.evaluate((t) => {
				const box = t.querySelector('.langs')!.getBoundingClientRect();
				const items = [...t.querySelectorAll('.langs li')].map((n) => n.getBoundingClientRect());
				const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
				return {
					under: box.top > t.querySelector('.links')!.getBoundingClientRect().bottom,
					lines: new Set(items.map((l) => Math.round(l.top))).size,
					room: box.width >= 128 + 10.5 * rem,
					spread: Math.round(
						Math.max(Math.abs(items[0].left - box.left), Math.abs(items.at(-1)!.right - box.right))
					),
					inside: items.every((i) => i.right <= box.right + 0.5),
					flags: new Set(
						[...t.querySelectorAll('.langs .flag')].map((f) => {
							const r = f.getBoundingClientRect();
							return `${r.width}x${r.height}`;
						})
					).size
				};
			});
			expect([width, langs.under, langs.flags, langs.inside]).toEqual([width, true, 1, true]);
			expect([width, langs.lines]).toEqual([width, langs.room ? 1 : 2]);
			if (langs.room) expect([width, langs.spread]).toEqual([width, 0]);
			if (width < 704) {
				// a phone: one column on the left edge, the machine under the languages
				const a = await at();
				expect([width, Math.round(a.axis), Math.round(a.machine)]).toEqual([width, 0, 0]);
			} else {
				if (width < 960) {
					// a tablet: the languages as wide as the files over them, not the whole column
					const [lw, dw] = await talk.evaluate((t) =>
						['.langs', '.docs'].map((q) =>
							Math.round(t.querySelector(q)!.getBoundingClientRect().width)
						)
					);
					expect([width, lw]).toEqual([width, dw]);
				}
				// from a tablet up, two sides, from the same line: the human on the left edge, the
				// extras beside it, even on a narrow page (the chat open). Polled whole, so a chat
				// still gliding open settles first
				await expect
					.poll(
						async () => {
							const a = await at();
							return a.sides && a.top === 0 && Math.round(a.axis) === 0;
						},
						{ message: `${width}` }
					)
					.toBe(true);
				// the machine and the cassette one size, always: beside each other and level with
				// room, the machine over the cassette without. Read in one go and polled, so a
				// chat still gliding cannot change the room between two reads
				await expect
					.poll(
						() =>
							talk.evaluate((t) => {
								const w = t.querySelector('.wrap')!;
								const st = getComputedStyle(w);
								const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
								const room =
									w.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) >=
									62 * rem;
								const machine = t.querySelector('.machine .case')!.getBoundingClientRect();
								const tape = t.querySelector('.tape .shell')!.getBoundingClientRect();
								const beside =
									tape.left > machine.right && Math.round(tape.top - machine.top) === 0;
								const over =
									tape.top > machine.bottom && Math.round(tape.left - machine.left) === 0;
								return [
									Math.round(tape.width - machine.width),
									Math.round(tape.height - machine.height),
									room ? beside : over
								];
							}),
						{ message: `${width}` }
					)
					.toEqual([0, 0, true]);
			}
			if (width >= 960) {
				// one block as wide as the address: the files share it
				const edges = await talk.evaluate((t) => {
					const r = (q: string) => t.querySelector(q)!.getBoundingClientRect();
					const mail = r('.mail');
					return Math.round(
						Math.max(Math.abs(r('.docs').left - mail.left), Math.abs(r('.docs').right - mail.right))
					);
				});
				expect([width, edges]).toEqual([width, 0]);
				// the two end on a line of the mat, a line every 64 px from the page's top, at
				// least 160 px tall
				await expect
					.poll(() =>
						talk.evaluate((t) => {
							const box = t.querySelector('.machine .case')!.getBoundingClientRect();
							const mat = document.querySelector('[data-x="Mat"]')!.getBoundingClientRect();
							const off = Math.round(box.bottom - mat.top) % 64;
							return [Math.min(off, 64 - off), box.height >= 160];
						})
					)
					.toEqual([0, true]);
			}
		};
		for (const width of [375, 704, 768, 900, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 900 });
			await expect(talk.getByRole('textbox')).toHaveCount(0);
			// "Or" answers Kai, so it is there only where Kai is
			await expect(talk.getByText('Or ask the human.')).toBeVisible({ visible: width >= 960 });
			await line(width);
		}
		// the chat behind the ruler narrows the page: Talk still fits
		for (const width of [1280, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await page.getByRole('separator', { name: 'Chat' }).focus();
			const still = () => expect(page.locator('html')).not.toHaveClass(/side-moving/);
			await page.keyboard.press('End');
			await still();
			await line(width);
			await page.keyboard.press('Home');
			await still();
		}
	});

	test('the languages keep their names for a screen reader, and the cassette waits for its playlist', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/#talk');
		const langs = page.locator('#talk .langs');
		// a desktop draws a flag where the name was; the name is still read
		for (const [name, level] of [
			['Spanish', 'Native'],
			['English', 'Fluent'],
			['Danish', 'Learning'],
			['French', 'Learning']
		])
			await expect(langs.getByRole('listitem').filter({ hasText: name })).toContainText(level);
		await expect(langs.locator('.flag')).toHaveCount(4);
		// no playlist yet: a cassette that says so, and nothing to press
		const deck = page.locator('#talk .tape');
		await expect(deck).toHaveAttribute('role', 'img');
		await expect(deck).toHaveAccessibleName('A playlist, soon');
		await expect(page.locator('#talk .music a')).toHaveCount(0);
		// a phone keeps the flags, on one line, the names still read, and no cassette; the
		// smallest phone has them two by two
		await page.setViewportSize({ width: 375, height: 900 });
		await expect(langs.locator('.flag')).toHaveCount(4);
		await expect(langs.locator('.flag').first()).toBeVisible();
		await expect(langs.getByRole('listitem').filter({ hasText: 'Spanish' })).toContainText(
			'Native'
		);
		const rows = await langs
			.getByRole('listitem')
			.evaluateAll((ls) => new Set(ls.map((l) => Math.round(l.getBoundingClientRect().top))).size);
		expect(rows).toBe(1);
		await expect(deck).toBeHidden();
		await page.setViewportSize({ width: 320, height: 900 });
		await expect
			.poll(() =>
				langs
					.getByRole('listitem')
					.evaluateAll(
						(ls) => new Set(ls.map((l) => Math.round(l.getBoundingClientRect().top))).size
					)
			)
			.toBe(2);
	});

	test('a phone and a tablet have no Kai, and Talk opens with the address', async ({ page }) => {
		for (const width of [375, 768]) {
			await page.setViewportSize({ width, height: 900 });
			await open(page, '/#talk');
			const talk = page.locator('#talk');
			await expect(talk.locator('.mail')).toBeVisible();
			await expect(talk.locator('.mail')).toBeInViewport();
			// Kai stays on a desktop: they keep the page as it was
			await page.waitForTimeout(3000);
			await expect(page.locator('.companion')).toHaveCount(0);
			await expect(page.getByRole('separator', { name: 'Chat' })).toBeHidden();
		}
	});

	test('a phone shows the three flags where wider screens show the letters', async ({ page }) => {
		await open(page);
		const rows = page.locator('#offscreen .tally .row');
		for (const [width, flags] of [
			[375, true],
			[768, false],
			[1440, false]
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			for (const [i, name, code] of [
				[0, 'Denmark', 'DK'],
				[1, 'Chile', 'CL'],
				[2, 'Spain', 'ES']
			] as const) {
				const value = rows.nth(i).locator('.n');
				await expect(value.locator('svg')).toBeVisible({ visible: flags });
				await expect(value.getByText(code, { exact: true })).toBeVisible({ visible: !flags });
				await expect(value.locator('.sr-only')).toHaveText(name);
			}
		}
	});

	test('the favorites machine is as long as the three files on a phone, beside them wider, and stays on the screen', async ({
		page
	}) => {
		await open(page, '/#talk');
		for (const width of [320, 375, 430, 700, 768, 1024, 1280, 1440, 1920]) {
			await page.setViewportSize({ width, height: 900 });
			const files = (await page.locator('#documents').boundingBox())!;
			const machine = (await page.locator('#talk .case').boundingBox())!;
			// under them on a phone, as long; from a tablet up on the other side
			if (width < 704)
				expect([width, machine.x, machine.width]).toEqual([width, files.x, files.width]);
			else expect([width, machine.x > files.x + files.width]).toEqual([width, true]);
			// the lever stands in the margin, on the screen
			const ball = (await page.locator('#talk .ball').boundingBox())!;
			expect(ball.x + ball.width).toBeLessThan(width);
			const wide = await page.evaluate(() => document.documentElement.scrollWidth);
			expect(wide).toBeLessThanOrEqual(width);
		}
	});

	test('the pile turns round and the design system has as many layers as the code stack', async ({
		page
	}) => {
		await open(page, '/#anatomy');
		// slabs are painted bottom-up; data-i counts from the top of the pile
		const slabs = page.locator('#anatomy .slab');
		const count = await slabs.count();
		const top = page.locator('#anatomy .slab[data-i="0"]');
		const bottom = page.locator(`#anatomy .slab[data-i="${count - 1}"]`);
		await expect(top).toHaveAttribute('aria-label', /Vitest/);
		await page.getByRole('button', { name: 'Design system' }).click();
		await expect(slabs).toHaveCount(count);
		await expect(top).toHaveAttribute('aria-label', /Motion/);
		await expect(bottom).toHaveAttribute('aria-label', /Grid/);
	});

	test('a missing page gets the letter that never arrived, with a 404', async ({ page }) => {
		const res = await page.goto('/no/such/page');
		expect(res?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nothing on the table here.');
		await expect(page.getByRole('img', { name: /Return to sender/i })).toBeVisible();
		await expect(page.locator('.addr')).toContainText('/no/such/page');
	});

	test('the companion comes down the page with you, standing on something', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await open(page);
		const pal = page.locator('.companion');
		await expect(pal).toHaveClass(/\bshown\b/, { timeout: 8000 });
		const onScreen = async () => {
			const r = (await pal.boundingBox())!;
			return r.y > 0 && r.y + r.height < 800;
		};
		await expect.poll(onScreen).toBe(true);
		// down a few screens, a wheel at a time, as a reader goes
		for (let i = 0; i < 30; i++) {
			await page.mouse.wheel(0, 120);
			await page.waitForTimeout(40);
		}
		await expect.poll(onScreen, { timeout: 4000 }).toBe(true);
		await page.waitForTimeout(1200);
		// under its feet there is something, not the page's empty ground
		const under = await pal.evaluate((el) => {
			const r = el.getBoundingClientRect();
			return document.elementFromPoint(r.left + r.width / 2, r.bottom + 3)?.tagName ?? 'none';
		});
		expect(['BODY', 'HTML', 'MAIN', 'SECTION', 'none']).not.toContain(under);
		// only the creature takes a click, not the box it is drawn in
		await expect(pal).toHaveCSS('pointer-events', 'none');
		await expect(pal.getByRole('button', { name: 'Ask Kai' })).toHaveCSS('pointer-events', 'auto');
	});

	test('the companion takes the form of the palette', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await open(page);
		const pal = page.locator('.companion');
		await expect(pal).toHaveAttribute('data-form', 'water', { timeout: 8000 });
		await page.getByRole('button', { name: 'Nacht palette' }).click();
		await expect(pal).toHaveAttribute('data-form', 'moon');
		await page.getByRole('button', { name: 'Rot palette' }).click();
		await expect(pal).toHaveAttribute('data-form', 'ember');
	});
});
