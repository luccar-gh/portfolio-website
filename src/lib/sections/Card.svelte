<!--
	The card (Carlos, 29 Dec 2026): the first thing a visit to the home page sees, a business
	card over the whole screen. Swiss and still, and nothing like the page under it: near
	black in every palette (--card-*, palettes.ts), Helvetica only, hairlines, no pixels, so
	peeling it off is a change of room. What he does and where, how to reach him, his name and
	title big at the bottom, flush left on the page's grid. Nothing scrolls.

	Its top right corner is folded down. The pointer near it lifts the fold a little; held, it
	follows the pointer like paper, and let go far enough the card peels off the page under it,
	the real site, at the top. A click or Enter on the corner peels it too, as does Escape.
	Every load of the home page opens on it, a reload too (Carlos, 29 Dec 2026); an address
	with a #section skips it, and moving about inside the site never brings it back. The decision is made before the first paint, by the script in
	app.html (html.facade), so the page never flashes under it; without scripts there is no card.

	The fold: C is the corner, P where it is held. The fold line is the perpendicular bisector
	of CP; the card keeps the side away from C, and what is past the line is turned over it,
	its back showing (the flap: the cut part reflected across the line).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { profile, jobMail, ownStudio } from '#lib/content/profile.ts';
	import { experience, isCurrent } from '#lib/content/work.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';
	import { card } from '#lib/design/palettes.ts';
	import { palette } from '#lib/state/palette.svelte.ts';

	/** a phone's bar in the card's black while it is up, the page's color after */
	const bar = (color: string) =>
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);

	// his own studio first, then the rest as the CV has them
	const now = experience
		.filter(isCurrent)
		.sort((a, b) => +(b.name === ownStudio) - +(a.name === ownStudio));
	const [first, last] = profile.name.split(' ');
	const [word, ...words] = profile.role.split(' ');
	const { city, country, timeZone } = profile.location;

	let shown = $state(true);
	let el = $state<HTMLElement>();
	let W = $state(0);
	let H = $state(0);
	/** the corner, where it is held */
	let px = $state(0);
	let py = $state(0);
	/** measured: the fold drawn from P, no longer the CSS rest fold */
	let live = $state(false);
	let held = $state(false);
	let mode: 'rest' | 'drag' | 'back' | 'away' = 'rest';

	/** the resting fold's legs, and how far the pointer near it lifts it */
	const legAt = () => (W < 704 ? 40 : 56);
	const LIFT = 1.5;
	const NEAR = 240;
	let lift = 0;
	let liftTo = 0;
	let frame = 0;
	const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	function rest() {
		const leg = legAt() * (1 + (LIFT - 1) * (1 - (1 - lift) ** 2));
		px = W - leg;
		py = leg;
	}

	type Pt = [number, number];
	const fold = $derived.by(() => {
		const nx0 = W - px;
		const ny0 = -py;
		const len = Math.hypot(nx0, ny0);
		const rect: Pt[] = [
			[0, 0],
			[W, 0],
			[W, H],
			[0, H]
		];
		if (len < 0.5) return { sheet: rect, flap: [] as Pt[] };
		const [nx, ny] = [nx0 / len, ny0 / len];
		const [mx, my] = [(W + px) / 2, py / 2];
		const side = (p: Pt) => (p[0] - mx) * nx + (p[1] - my) * ny;
		// the rectangle cut by the fold line: s = 1 keeps the card, -1 the part past the line
		const cut = (s: number) => {
			const out: Pt[] = [];
			rect.forEach((a, i) => {
				const b = rect[(i + 1) % rect.length];
				const [da, db] = [s * side(a), s * side(b)];
				if (da <= 0) out.push(a);
				if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
					const t = da / (da - db);
					out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
				}
			});
			return out;
		};
		const flap = cut(-1).map((p): Pt => {
			const d = side(p);
			return [p[0] - 2 * d * nx, p[1] - 2 * d * ny];
		});
		return { sheet: cut(1), flap };
	});
	/*
	 * The back of the corner, shaded like paper bending: darker at the fold, light toward the
	 * tip. A gradient across the whole layer, its stops put where the fold and the tip are.
	 */
	const shading = $derived.by(() => {
		const len = Math.hypot(W - px, py);
		if (len < 0.5 || !W) return undefined;
		const [dx, dy] = [(px - W) / len, py / len];
		const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
		const span = Math.abs(W * dx) + Math.abs(H * dy);
		const at = (x: number, y: number) => (x - W / 2) * dx + (y - H / 2) * dy + span / 2;
		const fold = at((W + px) / 2, py / 2);
		const tip = at(px, py);
		const px_ = (v: number) => `${v.toFixed(1)}px`;
		return `linear-gradient(${deg.toFixed(2)}deg, var(--card-back-shade) ${px_(fold)}, var(--card-back) ${px_(fold + (tip - fold) * 0.55)}, var(--card-back) ${px_(tip)})`;
	});
	const poly = (pts: Pt[]) =>
		pts.length < 3
			? 'polygon(0 0, 0 0, 0 0)'
			: `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;

	/** P from where it is to `to`, eased, then `then` */
	function glide(to: Pt, ms: number, ease: (t: number) => number, then: () => void) {
		cancelAnimationFrame(frame);
		if (still()) {
			[px, py] = to;
			then();
			return;
		}
		const from: Pt = [px, py];
		const t0 = performance.now();
		const step = (t: number) => {
			const k = Math.min(1, (t - t0) / ms);
			const e = ease(k);
			px = from[0] + (to[0] - from[0]) * e;
			py = from[1] + (to[1] - from[1]) * e;
			if (k < 1) frame = requestAnimationFrame(step);
			else then();
		};
		frame = requestAnimationFrame(step);
	}
	const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
	const out = (t: number) => 1 - (1 - t) ** 3;

	/** peel it all off: the fold line goes past the far corner, then the card is gone */
	function away() {
		if (mode === 'away') return;
		mode = 'away';
		glide([W - 2.1 * W, 2.1 * H], 720, inOut, done);
	}
	function back() {
		mode = 'back';
		const leg = legAt();
		glide([W - leg, leg], 260, out, () => {
			mode = 'rest';
			lift = liftTo = 0;
		});
	}

	let freed: Element[] = [];
	function done() {
		shown = false;
		document.documentElement.classList.remove('facade');
		bar(palette.current.colors.bg);
		// Kai's way in: no audio warm-up in the middle of it
		sfx.hold(1500);
		for (const e of freed) (e as HTMLElement).inert = false;
		freed = [];
		// Kai comes now (the layout waits for this)
		dispatchEvent(new Event('luccar:facade'));
	}

	/* the corner, held: it follows the pointer; let go far enough, the card peels off */
	let start: Pt = [0, 0];
	let moved = false;
	function ondown(e: PointerEvent) {
		if (mode === 'away' || e.button > 0) return;
		e.preventDefault();
		cancelAnimationFrame(frame);
		(e.currentTarget as Element).setPointerCapture(e.pointerId);
		mode = 'drag';
		held = true;
		start = [e.clientX, e.clientY];
		moved = false;
	}
	function onmove(e: PointerEvent) {
		if (mode !== 'drag') return;
		if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 4) moved = true;
		if (!moved) return;
		px = Math.min(e.clientX, W - 1);
		py = Math.max(e.clientY, 1);
	}
	function onup() {
		if (mode !== 'drag') return;
		held = false;
		if (!moved || Math.hypot(W - px, py) > Math.min(W, H) * 0.3) away();
		else back();
	}
	// a key on the corner: Enter or Space (a pointer's click is handled on its way up)
	function onclick(e: MouseEvent) {
		if (e.detail === 0) away();
	}

	/* the pointer near the corner lifts the fold, the nearer the more */
	function near(e: PointerEvent) {
		if (e.pointerType !== 'mouse' || mode !== 'rest') return;
		liftTo = Math.max(0, 1 - Math.hypot(W - e.clientX, e.clientY) / NEAR);
		if (still()) {
			lift = liftTo;
			rest();
			return;
		}
		if (!frame || Math.abs(lift - liftTo) > 0.001) settle();
	}
	function settle() {
		cancelAnimationFrame(frame);
		const step = () => {
			if (mode !== 'rest') return;
			lift += (liftTo - lift) * 0.22;
			if (Math.abs(lift - liftTo) < 0.002) lift = liftTo;
			rest();
			frame = lift === liftTo ? 0 : requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
	}

	function measure() {
		W = document.documentElement.clientWidth;
		H = innerHeight;
		if (mode === 'rest') rest();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && shown) away();
	}

	/* Copenhagen's time, to the minute */
	let time = $state('');
	onMount(() => {
		if (!document.documentElement.classList.contains('facade')) {
			shown = false;
			return;
		}
		scrollTo(0, 0);
		bar(card.bg);
		measure();
		live = true;
		// the page under the card is out of reach until it is peeled off
		for (const e of el!.parentElement!.children)
			if (e !== el && !(e as HTMLElement).inert) {
				(e as HTMLElement).inert = true;
				freed.push(e);
			}
		const fmt = new Intl.DateTimeFormat('en-GB', {
			hour: '2-digit',
			minute: '2-digit',
			timeZone,
			timeZoneName: 'short'
		});
		let t: ReturnType<typeof setTimeout>;
		const tick = () => {
			const d = new Date();
			time = fmt.format(d);
			t = setTimeout(tick, 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()));
		};
		tick();
		return () => {
			clearTimeout(t);
			cancelAnimationFrame(frame);
			for (const e of freed) (e as HTMLElement).inert = false;
		};
	});
</script>

<svelte:window
	onresize={shown ? measure : undefined}
	onpointermove={shown ? near : undefined}
	{onkeydown}
/>

{#if shown}
	<div
		class="calling"
		bind:this={el}
		role="dialog"
		aria-modal="true"
		aria-label={profile.name}
		data-no-palette
		data-no-pencil
		data-no-perch
	>
		<div class="edge">
			<div class="sheet" style:clip-path={live ? poly(fold.sheet) : undefined}>
				<div class="wrap face">
					<div class="cols facts">
						<!--
							The order a stranger asks in (Carlos, 29 Dec 2026): where he is, what he does
							now, how to reach him there, and where else to see him.
						-->
						<div class="fact where col-span-4 md:col-span-4 lg:col-span-3">
							<p class="label">Based in</p>
							<p>{city}, {country}</p>
							<p class="tabular">{time}&nbsp;</p>
						</div>
						<!-- a short screen, with no room for the jobs: the studio's address alone -->
						<div class="fact contact col-span-4 md:col-span-4 lg:col-span-3">
							<p class="label">Contact</p>
							<p><a href="mailto:{profile.email}">{profile.email}</a></p>
						</div>
						<!-- what he does now, each job with its own address beside it (Carlos, 29 Dec 2026) -->
						<div class="jobs col-span-4 md:col-span-8 lg:col-span-6">
							<p class="label head">Now</p>
							<p class="label head mails">Contact</p>
							{#each now as e (e.name)}
								<p class="job">
									{e.role},
									{#if e.name === ownStudio && e.href}<a
											href={e.href}
											rel="noopener"
											target="_blank"
										>
											{e.name}
										</a>{:else}{e.name}{/if}
								</p>
								<p class="mail">
									{#if jobMail[e.name]}
										<a href="mailto:{jobMail[e.name]}">{jobMail[e.name]}</a>
									{/if}
								</p>
							{/each}
						</div>
						<!-- the rest of him online, last: where to see more once you know who and how to reach -->
						<div class="fact ways col-span-4 md:col-span-4 lg:col-span-3">
							<p class="label">Elsewhere</p>
							<ul>
								{#each profile.links as l (l.href)}
									<li><a href={l.href} rel="noopener" target="_blank">{l.label}</a></li>
								{/each}
							</ul>
						</div>
					</div>
					<div class="cols bottom">
						<p class="big name col-span-4 md:col-span-8 lg:col-span-12">
							<span>{first}</span> <span>{last}</span>
						</p>
						<p class="big role col-span-4 md:col-span-8 lg:col-span-12">
							<span>{word}</span> <span>{words.join(' ')}</span>
						</p>
					</div>
				</div>
			</div>
		</div>
		<div class="lifted" aria-hidden="true">
			<div
				class="flap"
				style:clip-path={live ? poly(fold.flap) : undefined}
				style:background={live ? shading : undefined}
			></div>
		</div>
		<button
			class={['corner', { held }]}
			aria-label="Open the site"
			onpointerdown={ondown}
			onpointermove={onmove}
			onpointerup={onup}
			onpointercancel={onup}
			{onclick}
		></button>
	</div>
{/if}

<style>
	/*
	 * Nothing scrolls while the card is there, at any size (Carlos, 29 Dec 2026): not the page
	 * under it, not a phone's bounce or pull, and a finger on the card pans nothing; links
	 * still take a tap and the corner its drag.
	 */
	:global(html.facade) {
		overflow: hidden;
		overscroll-behavior: none;
	}
	.calling {
		display: none;
		position: fixed;
		inset: 0;
		/* over the page and its pencil, stickers and eraser; under Negativ's layer */
		z-index: 200;
		--leg: 56px;
		/* its own room: the system's arrow and hand, not the page's pixel cursor */
		cursor: default;
		touch-action: none;
		overscroll-behavior: none;
	}
	:global(html.facade) .calling {
		display: block;
	}
	@media (max-width: 43.98rem) {
		.calling {
			--leg: 40px;
		}
	}
	.calling ::selection {
		background: var(--card-ink);
		color: var(--card-bg);
	}
	/* the card's cut edge casts a soft shadow on the page under it */
	.edge {
		position: absolute;
		inset: 0;
		filter: drop-shadow(0 0 12px color-mix(in srgb, var(--card-shadow) 30%, transparent));
	}
	.sheet {
		position: absolute;
		inset: 0;
		background: var(--card-bg);
		color: var(--card-ink);
		font-family: var(--font-outside);
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		/* the resting fold, until the script draws it */
		clip-path: polygon(0 0, calc(100% - var(--leg)) 0, 100% var(--leg), 100% 100%, 0 100%);
	}
	/* the corner turned over: the card's paper white back, a soft shadow under it */
	.lifted {
		position: absolute;
		inset: 0;
		pointer-events: none;
		filter: drop-shadow(-3px 4px 6px color-mix(in srgb, var(--card-shadow) 55%, transparent));
	}
	.flap {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			225deg,
			var(--card-back) 0,
			var(--card-back) calc(var(--leg) * 0.4),
			var(--card-back-shade) calc(var(--leg) * 0.71)
		);
		clip-path: polygon(
			calc(100% - var(--leg)) 0,
			100% var(--leg),
			calc(100% - var(--leg)) var(--leg)
		);
	}
	.corner {
		position: absolute;
		top: 0;
		right: 0;
		width: calc(var(--spacing) * 12);
		height: calc(var(--spacing) * 12);
		background: none;
		border: 0;
		padding: 0;
		touch-action: none;
		cursor: pointer;
	}
	.corner.held {
		cursor: grabbing;
	}
	.corner:focus-visible {
		outline: 1px solid var(--card-muted);
		outline-offset: -8px;
	}

	.face {
		height: 100%;
		/* the name is sized by the grid's width (cqi), not the window's */
		container-type: inline-size;
		display: grid;
		grid-template-rows: auto 1fr;
		padding-block: var(--margin);
	}
	/* the facts, each under a hairline, as on a printed card */
	.facts {
		row-gap: calc(var(--spacing) * 3);
		font-size: var(--text-small);
		line-height: 1.375rem;
		align-content: start;
	}
	.fact {
		border-top: 1px solid var(--card-line);
		padding-top: calc(var(--spacing) * 2);
		text-wrap: pretty;
	}
	.label {
		color: var(--card-muted);
		margin-bottom: 8px;
	}
	.fact ul {
		list-style: none;
	}
	/*
	 * The jobs and their addresses: two columns of the card's grid (subgrid), each address
	 * level with its job, under a hairline each like the other facts; a job that takes two
	 * lines stays apart from the next. The studio's address alone where they do not show.
	 */
	.facts .contact {
		display: none;
	}
	.jobs {
		display: grid;
		grid-template-columns: subgrid;
		row-gap: 8px;
		align-content: start;
		text-wrap: pretty;
	}
	.jobs > * {
		grid-column: span 3;
	}
	.head {
		margin-bottom: 0;
		border-top: 1px solid var(--card-line);
		padding-top: calc(var(--spacing) * 2);
	}
	.mail {
		overflow-wrap: anywhere;
	}
	/*
	 * A tablet: two by two, as the desktop's four facts in two rows (Carlos, 29 Dec 2026).
	 * Based in and Elsewhere on the first, the jobs and their addresses under them; on its
	 * own, Elsewhere left the top right corner empty and took a third row. Still read last.
	 */
	@media (min-width: 44rem) and (max-width: 59.98rem) {
		.jobs > * {
			grid-column: span 4;
		}
		.ways {
			grid-row: 1;
			grid-column: 5 / span 4;
		}
	}
	.tabular {
		font-variant-numeric: tabular-nums;
	}
	.calling a {
		color: inherit;
		cursor: pointer;
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 0.25em;
		text-decoration-color: color-mix(in srgb, var(--card-ink) 35%, transparent);
		transition: text-decoration-color 200ms ease;
	}
	.calling a:focus-visible {
		text-decoration-color: var(--card-ink);
	}
	@media (hover: hover) {
		.calling a:hover {
			text-decoration-color: var(--card-ink);
		}
	}
	.calling a:focus-visible {
		outline: 1px solid var(--card-muted);
		outline-offset: 4px;
	}
	.bottom {
		align-content: end;
		row-gap: 0;
	}
	/*
	 * the name and the title, as big as the grid is wide: "Design engineer" fills it, to the
	 * right margin. It measures 6.96 em in Helvetica Neue at this spacing (6.78 in Schibsted
	 * Grotesk), less the 0.05 em it hangs left: 6.92, the wider of the two, so it never runs
	 * past. A word a line on a phone: "engineer", 3.72 em, so 3.68. Capped
	 * by the small viewport's height (svh), so a phone with its bars showing still fits it
	 */
	.big {
		font-family: var(--font-name);
		font-weight: 500;
		/* tight, never touching: at -0.055em the r of Carlos met the l (Carlos, 29 Dec 2026) */
		letter-spacing: -0.035em;
		line-height: 0.9;
		font-size: min(calc(100cqi / 6.92), 21svh);
		white-space: nowrap;
		margin-left: -0.05em;
	}
	.role {
		color: var(--card-muted);
		padding-bottom: 0.06em;
	}

	/* a phone: two facts on the first line, the jobs a line each, one word a line big */
	@media (max-width: 43.98rem) {
		.facts {
			row-gap: calc(var(--spacing) * 2);
			font-size: 0.8125rem;
			line-height: 1.25rem;
		}
		.fact,
		.head {
			padding-top: 8px;
		}
		/* one column: each job, its address under it */
		.jobs {
			row-gap: 0;
		}
		.jobs > * {
			grid-column: 1 / -1;
		}
		.jobs .mails {
			display: none;
		}
		.jobs .head {
			margin-bottom: 8px;
		}
		.mail + .job {
			margin-top: 8px;
		}
		/*
		 * Elsewhere beside Based in, half the grid each, so the card is a fact shorter
		 * (Carlos, 29 Dec 2026); still last to be read, after the jobs
		 */
		.where {
			grid-column: 1 / span 2;
		}
		.ways {
			grid-row: 1;
			grid-column: 3 / span 2;
		}
		/* two by two, the second of each line under the one above it (Carlos, 29 Dec 2026) */
		.ways ul {
			display: grid;
			grid-template-columns: repeat(2, auto);
			justify-content: start;
			column-gap: calc(var(--spacing) * 2);
		}
		.big span {
			display: block;
		}
		.big {
			font-size: min(calc(100cqi / 3.68), 11svh);
		}
	}
	/* a tablet held upright: one word a line too, as big as the height allows */
	@media (min-width: 44rem) and (max-width: 59.98rem) and (orientation: portrait) {
		.big span {
			display: block;
		}
		.big {
			font-size: min(calc(100cqi / 3.68), 11svh);
		}
	}
	/* a short screen (a phone on its side) keeps to the facts and the name */
	@media (max-height: 520px) {
		.face {
			padding-block: calc(var(--spacing) * 3);
		}
		.jobs {
			display: none;
		}
		.facts .contact {
			display: block;
		}
		.big {
			font-size: min(calc(100cqi / 6.92), 17svh);
		}
	}
	/* a phone of middling height: the name a little smaller, so it clears the facts */
	@media (max-width: 43.98rem) and (max-height: 740px) {
		.big {
			font-size: min(calc(100cqi / 3.68), 10svh);
		}
	}
	/* a short phone keeps the card on one screen: the jobs go */
	@media (max-width: 43.98rem) and (max-height: 600px) {
		.jobs {
			display: none;
		}
		.facts .contact {
			display: block;
		}
	}
</style>
