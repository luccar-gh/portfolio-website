<!--
	Easter egg, the pencil's opposite: shake the mouse, short and fast, and the cursor
	turns into an eraser. Move it and it rubs the page out, in square pixels of the
	page's own background. The background and its grid are the canvas, so they stay.
	What is rubbed out belongs to the page, not the screen: scroll and it stays where it
	was rubbed. Stop for a moment and it is over: the page comes back in a few hard steps.
	With a mouse, never while a button is held (that is the pencil, a drag or a
	selection). On a touch screen a finger rubbed fast from side to side does it
	(Carlos, 26 Dec 2026), the touch version of the shake; then the page holds still
	while the finger rubs. The nav and Clear mode sit above it.
	The harder it is rubbed, the bigger it gets (Carlos, 27 Dec 2026): the eraser grows in
	whole pixels and rubs out a wider square, and shrinks back as it slows down.
-->
<script lang="ts">
	import { palette } from '#lib/state/palette.svelte.ts';
	import { eggs } from '#lib/state/eggs.svelte.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';
	import { ERASER_PIXELS, ERASER_TIP, eraserSvg } from '#lib/design/cursor.ts';

	/*
	 * The eraser is drawn on the page and follows the pointer, and the real cursor is
	 * hidden while it is out: macOS enlarges its own cursor when the mouse is shaken
	 * ("Shake mouse pointer to locate"), and a CSS cursor would turn back into that.
	 * That enlarged cursor is the system's own: a page can hide its cursor but cannot
	 * stop macOS drawing it, which is why the eraser itself grows when rubbed hard.
	 */
	const tip = `data:image/svg+xml,${encodeURIComponent(eraserSvg())}`;
	let at = $state<{ x: number; y: number } | null>(null);

	/*
	 * How hard it is being rubbed: every move adds the distance it covered, and it drains
	 * away with time (about a half every 0.3 s). Each GROW of it is one more px per pixel
	 * of the drawing, from 2 to 6, and the square it rubs out is 8 px wider each step.
	 */
	const DRAIN = 400;
	const GROW = 220;
	const MIN_PX = 2;
	const MAX_PX = 6;
	let force = 0;
	let forceAt = 0;
	let px = $state(MIN_PX);
	function push(distance: number, now: number) {
		force = force * Math.exp(-Math.max(0, now - forceAt) / DRAIN) + distance;
		forceAt = now;
		px = Math.min(MAX_PX, MIN_PX + Math.floor(force / GROW));
	}

	/* the shake: this many turns of direction, inside this long, in a short stretch */
	const TURNS = 4;
	const WINDOW = 650;
	const SPAN = 240;
	/** a turn only counts after a run at least this long, so a tremor is not a shake */
	const RUN = 14;
	/** the eraser's square, on the 8 px grid: 24 px at the smallest, 56 at the biggest */
	const UNIT = 8;
	const side = () => UNIT * (px + 1);
	/** stopped this long, the eraser goes back to being a cursor */
	const REST = 900;
	const LINGER = 300;
	const FADE = 1200;

	let dir = 0;
	let runFrom = 0;
	let turns: { t: number; x: number }[] = [];
	let rest: ReturnType<typeof setTimeout> | undefined;
	let rubbing: {
		canvas: HTMLCanvasElement;
		ctx: CanvasRenderingContext2D;
		/** the page with nothing on it: background and mat, as they are on screen now */
		blank: HTMLCanvasElement;
		dpr: number;
		last: { x: number; y: number };
	} | null = null;

	function onpointermove(e: PointerEvent) {
		if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
		if (rubbing) {
			at = { x: e.clientX, y: e.clientY };
			const points = e.getCoalescedEvents?.() ?? [e];
			const from = rubbing.last;
			push(Math.hypot(e.clientX - from.x, e.clientY - from.y), e.timeStamp);
			for (const p of points.length ? points : [e]) rub(p.clientX, p.clientY);
			clearTimeout(rest);
			rest = setTimeout(finish, REST);
			return;
		}
		watch(e.clientX, e.clientY, e.movementX, e.timeStamp);
	}

	/** count the turns of a back-and-forth; enough of them, close together, is a shake */
	function watch(x: number, y: number, dx: number, now: number) {
		const step = Math.sign(dx);
		if (!step) return;
		if (step === dir) return;
		const run = Math.abs(x - runFrom);
		dir = step;
		runFrom = x;
		if (run < RUN) return;
		turns = [...turns.filter((p) => now - p.t < WINDOW), { t: now, x }];
		const xs = turns.map((p) => p.x);
		if (turns.length >= TURNS && Math.max(...xs) - Math.min(...xs) < SPAN) start(x, y);
	}

	/*
	 * A finger: rubbed fast from side to side on the page, the same turns as a shake. Not
	 * on what a finger already moves sideways (a row of cards, the stamps, a post-it) or
	 * on a control. Once the eraser is out the page holds still under it, and a finger
	 * put back down before it rests keeps rubbing.
	 */
	let finger: { id: number; x: number } | null = null;
	const SIDEWAYS =
		'a, button, input, textarea, select, label, summary, canvas, [role="button"], [role="tab"], .rail, .note, [data-no-pencil]';
	function ontouchstart(e: TouchEvent) {
		finger = null;
		if (e.touches.length !== 1) return;
		const t = e.target as Element | null;
		if (!t || (!rubbing && t.closest(SIDEWAYS))) return;
		const p = e.touches[0];
		finger = { id: p.identifier, x: p.clientX };
		dir = 0;
		runFrom = p.clientX;
		turns = [];
		if (rubbing) {
			clearTimeout(rest);
			rubbing.last = { x: p.clientX, y: p.clientY };
			at = { x: p.clientX, y: p.clientY };
		}
	}
	function ontouchmove(e: TouchEvent) {
		const p = finger && [...e.changedTouches].find((t) => t.identifier === finger!.id);
		if (!p || !finger) return;
		if (rubbing) {
			if (e.cancelable) e.preventDefault();
			at = { x: p.clientX, y: p.clientY };
			const from = rubbing.last;
			push(Math.hypot(p.clientX - from.x, p.clientY - from.y), e.timeStamp);
			rub(p.clientX, p.clientY);
			return;
		}
		const dx = p.clientX - finger.x;
		finger.x = p.clientX;
		watch(p.clientX, p.clientY, dx, e.timeStamp);
	}
	function ontouchend(e: TouchEvent) {
		if (!finger || ![...e.changedTouches].some((t) => t.identifier === finger!.id)) return;
		finger = null;
		if (rubbing) {
			clearTimeout(rest);
			rest = setTimeout(finish, REST);
		}
	}
	// touchmove has to be able to stop the scroll, so it is not passive
	$effect(() => {
		addEventListener('touchstart', ontouchstart, { passive: true });
		addEventListener('touchmove', ontouchmove, { passive: false });
		addEventListener('touchend', ontouchend);
		addEventListener('touchcancel', ontouchend);
		return () => {
			removeEventListener('touchstart', ontouchstart);
			removeEventListener('touchmove', ontouchmove);
			removeEventListener('touchend', ontouchend);
			removeEventListener('touchcancel', ontouchend);
		};
	});

	function start(x: number, y: number) {
		turns = [];
		document.documentElement.classList.add('erasing');
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const canvas = document.createElement('canvas');
		canvas.className = 'eraser-layer';
		canvas.width = Math.round(innerWidth * dpr);
		canvas.height = Math.round(innerHeight * dpr);
		canvas.setAttribute('aria-hidden', 'true');
		// pinned to the page where it is on screen now, so it scrolls with what it rubbed out
		canvas.style.top = `${scrollY}px`;
		canvas.style.width = `${innerWidth}px`;
		canvas.style.height = `${innerHeight}px`;
		document.body.append(canvas);
		const ctx = canvas.getContext('2d')!;
		ctx.scale(dpr, dpr);
		rubbing = { canvas, ctx, blank: blankPage(dpr), dpr, last: { x, y } };
		force = 0;
		px = MIN_PX;
		at = { x, y };
		square(x, y);
		sfx.play('peel');
		eggs.find('eraser');
		// a finger still on the glass keeps it out until it lifts
		if (!finger) rest = setTimeout(finish, REST);
	}

	/**
	 * The page as it would look empty: the background and the cutting mat's hairlines
	 * (Mat.svelte), drawn where they are on screen right now. Rubbing copies squares of
	 * this, so the content goes and the grid stays.
	 */
	function blankPage(dpr: number): HTMLCanvasElement {
		const c = palette.current.colors;
		const blank = document.createElement('canvas');
		blank.width = Math.round(innerWidth * dpr);
		blank.height = Math.round(innerHeight * dpr);
		const g = blank.getContext('2d')!;
		g.scale(dpr, dpr);
		g.fillStyle = c.bg;
		g.fillRect(0, 0, innerWidth, innerHeight);
		const mat = document.querySelector<HTMLElement>('.mat');
		if (!mat) return blank;
		g.fillStyle = c.line;
		// across the page: a hairline every 8u, a stronger one on top every 16u
		const top = mat.getBoundingClientRect().top;
		const first = Math.ceil(-top / 64) * 64;
		for (let y = first; top + y < innerHeight; y += 64) {
			g.globalAlpha = 0.14;
			g.fillRect(0, top + y, innerWidth, 1);
			if (y % 128 === 0) {
				g.globalAlpha = 0.24;
				g.fillRect(0, top + y, innerWidth, 1);
			}
		}
		// down the page: both edges of every column that is showing
		g.globalAlpha = 0.14;
		for (const col of mat.querySelectorAll<HTMLElement>('.col')) {
			const r = col.getBoundingClientRect();
			if (!r.width) continue;
			g.fillRect(r.left, 0, 1, innerHeight);
			g.fillRect(r.right - 1, 0, 1, innerHeight);
		}
		return blank;
	}

	function square(x: number, y: number) {
		const { ctx, blank, dpr } = rubbing!;
		const size = side();
		const sx = Math.round((x - size / 2) / UNIT) * UNIT;
		const sy = Math.round((y - size / 2) / UNIT) * UNIT;
		ctx.drawImage(blank, sx * dpr, sy * dpr, size * dpr, size * dpr, sx, sy, size, size);
	}

	/** a square every grid step along the way, so a fast stroke leaves no gaps */
	function rub(x: number, y: number) {
		const { last } = rubbing!;
		const steps = Math.max(1, Math.ceil(Math.hypot(x - last.x, y - last.y) / UNIT));
		for (let i = 1; i <= steps; i++)
			square(last.x + ((x - last.x) * i) / steps, last.y + ((y - last.y) * i) / steps);
		rubbing!.last = { x, y };
	}

	/** the page comes back: the rubbed-out layer holds a moment, then goes in hard steps */
	function finish() {
		clearTimeout(rest);
		document.documentElement.classList.remove('erasing');
		at = null;
		if (!rubbing) return;
		const { canvas } = rubbing;
		rubbing = null;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			canvas.remove();
			return;
		}
		const gone = () => canvas.remove();
		const anim = canvas.animate(
			[
				{ opacity: 1, offset: 0 },
				{ opacity: 1, offset: LINGER / (LINGER + FADE), easing: 'steps(8, end)' },
				{ opacity: 0, offset: 1 }
			],
			{ duration: LINGER + FADE }
		);
		anim.onfinish = gone;
		anim.oncancel = gone;
	}

	/** the blank page was drawn for one scroll position: a scroll ends the rubbing */
	function onscroll() {
		if (rubbing) finish();
	}

	$effect(() => () => {
		clearTimeout(rest);
		rubbing?.canvas.remove();
	});
</script>

<svelte:window
	{onpointermove}
	{onscroll}
	onpointerdown={(e) => e.pointerType !== 'touch' && finish()}
	onblur={finish}
/>

{#if at}
	<img
		class="eraser-tip"
		src={tip}
		alt=""
		width={ERASER_PIXELS * px}
		height={ERASER_PIXELS * px}
		style:translate="{at.x - ERASER_TIP[0] * px}px {at.y - ERASER_TIP[1] * px}px"
	/>
{/if}

<style>
	/* over the page and the post-its (20), under the rulers (40) and the nav (50) */
	:global(.eraser-layer) {
		/* in the document, like the mat: body is the positioned box */
		position: absolute;
		left: 0;
		z-index: 30;
		pointer-events: none;
	}
	/* above everything, like a cursor */
	.eraser-tip {
		position: fixed;
		left: 0;
		top: 0;
		z-index: 99;
		pointer-events: none;
	}
	:global(html.erasing),
	:global(html.erasing *) {
		cursor: none !important;
	}
</style>
