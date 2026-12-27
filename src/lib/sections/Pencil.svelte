<!--
	Easter egg: hold the click down on the page and the cursor turns into a pencil.
	Move while holding and it draws, in pixels, in the cursor's own color. Let go and
	the drawing fades. A quick click still changes the palette; clicking fast still trips
	acid mode (+layout.svelte). On a touch screen a finger held still does the same
	(Carlos, 26 Dec 2026): once the pencil is out the page holds still while it draws,
	and a finger that moves first is only scrolling.
-->
<script module lang="ts">
	let held = false;

	/** True once after a press that became a pencil, so its click changes nothing. */
	export function pencilPress(): boolean {
		const was = held;
		held = false;
		return was;
	}
</script>

<script lang="ts">
	import { palette } from '#lib/state/palette.svelte.ts';
	import { cursorColors } from '#lib/design/cursor.ts';
	import { eggs } from '#lib/state/eggs.svelte.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';

	type Props = { interactive: string };
	let { interactive }: Props = $props();

	/** How long the press has to stay still before the pencil comes out. */
	const HOLD = 320;
	/** a finger waits a little longer: a tap is longer than a click */
	const TOUCH_HOLD = 420;
	/** Pixel size of the lead, in CSS px. */
	const PX = 3;
	const LINGER = 500;
	const FADE = 900;

	let timer: ReturnType<typeof setTimeout> | undefined;
	let down: { x: number; y: number; id: number } | null = null;
	let drawing: {
		canvas: HTMLCanvasElement;
		ctx: CanvasRenderingContext2D;
		last: { x: number; y: number };
	} | null = null;

	function onpointerdown(e: PointerEvent) {
		held = false;
		if (e.button !== 0 || e.pointerType === 'touch') return;
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const t = e.target as Element | null;
		if (!t || t.closest(`${interactive}, [data-no-pencil]`)) return;
		down = { x: e.clientX, y: e.clientY, id: e.pointerId };
		clearTimeout(timer);
		timer = setTimeout(start, HOLD);
	}

	/* a finger: held still, the pencil; moved first, a scroll */
	let finger: number | null = null;
	function ontouchstart(e: TouchEvent) {
		held = false;
		finger = null;
		if (e.touches.length !== 1) return finish();
		const t = e.target as Element | null;
		if (!t || t.closest(`${interactive}, [data-no-pencil], .rail, .note`)) return;
		const p = e.touches[0];
		finger = p.identifier;
		down = { x: p.clientX, y: p.clientY, id: -1 };
		clearTimeout(timer);
		timer = setTimeout(start, TOUCH_HOLD);
	}
	function ontouchmove(e: TouchEvent) {
		const p = [...e.changedTouches].find((t) => t.identifier === finger);
		if (!p || !down) return;
		if (!drawing) {
			if (Math.hypot(p.clientX - down.x, p.clientY - down.y) > 8) cancel();
			return;
		}
		// the pencil is out: this finger draws, the page does not scroll
		if (e.cancelable) e.preventDefault();
		line(p.clientX, p.clientY);
	}
	function ontouchend(e: TouchEvent) {
		if ([...e.changedTouches].some((t) => t.identifier === finger)) {
			finger = null;
			finish();
		}
	}
	// touchmove has to be able to stop the scroll, so it is not passive
	$effect(() => {
		const opts = { passive: false };
		addEventListener('touchstart', ontouchstart, { passive: true });
		addEventListener('touchmove', ontouchmove, opts);
		addEventListener('touchend', ontouchend);
		addEventListener('touchcancel', ontouchend);
		return () => {
			removeEventListener('touchstart', ontouchstart);
			removeEventListener('touchmove', ontouchmove);
			removeEventListener('touchend', ontouchend);
			removeEventListener('touchcancel', ontouchend);
		};
	});
	// a held finger would open the phone's own menu or select a word
	function oncontextmenu(e: Event) {
		if (drawing || finger !== null) e.preventDefault();
	}

	function start() {
		if (!down) return;
		held = true;
		document.documentElement.classList.add('drawing');
		window.getSelection()?.removeAllRanges();
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const canvas = document.createElement('canvas');
		canvas.className = 'pencil-layer';
		canvas.width = Math.round(innerWidth * dpr);
		canvas.height = Math.round(innerHeight * dpr);
		canvas.setAttribute('aria-hidden', 'true');
		document.body.append(canvas);
		const ctx = canvas.getContext('2d')!;
		ctx.scale(dpr, dpr);
		ctx.fillStyle = cursorColors(palette.current).fill;
		drawing = { canvas, ctx, last: { x: down.x, y: down.y } };
		dot(down.x, down.y);
		sfx.play('step');
		eggs.find('pencil');
	}

	const snap = (v: number) => Math.floor(v / PX) * PX;
	function dot(x: number, y: number) {
		drawing!.ctx.fillRect(snap(x), snap(y), PX, PX);
	}

	/** A pixel line: one lead-sized square every pixel step, like a pencil tool at 1x. */
	function line(x: number, y: number) {
		const { last } = drawing!;
		const steps = Math.max(1, Math.ceil(Math.hypot(x - last.x, y - last.y) / (PX / 2)));
		for (let i = 1; i <= steps; i++)
			dot(last.x + ((x - last.x) * i) / steps, last.y + ((y - last.y) * i) / steps);
		drawing!.last = { x, y };
	}

	function onpointermove(e: PointerEvent) {
		if (!down || e.pointerId !== down.id) return;
		if (!drawing) {
			// moved before the pencil came out: a drag or a text selection, not a drawing
			if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) cancel();
			return;
		}
		const points = e.getCoalescedEvents?.() ?? [e];
		for (const p of points.length ? points : [e]) line(p.clientX, p.clientY);
	}

	function cancel() {
		clearTimeout(timer);
		down = null;
	}

	function finish() {
		cancel();
		document.documentElement.classList.remove('drawing');
		if (!drawing) return;
		const { canvas } = drawing;
		drawing = null;
		// it stays a moment, then fades in a few hard steps, like the rest of the page
		const anim = canvas.animate(
			[
				{ opacity: 1, offset: 0 },
				{ opacity: 1, offset: LINGER / (LINGER + FADE), easing: 'steps(6, end)' },
				{ opacity: 0, offset: 1 }
			],
			{ duration: LINGER + FADE }
		);
		anim.onfinish = () => canvas.remove();
		anim.oncancel = () => canvas.remove();
	}

	function onselectstart(e: Event) {
		if (drawing) e.preventDefault();
	}
</script>

<svelte:window
	{onpointerdown}
	{onpointermove}
	onpointerup={(e) => e.pointerType !== 'touch' && finish()}
	onpointercancel={(e) => e.pointerType !== 'touch' && finish()}
	onblur={finish}
	{oncontextmenu}
/>
<svelte:document {onselectstart} />

<style>
	:global(.pencil-layer) {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100vh;
		z-index: 84;
		pointer-events: none;
	}
	@media (pointer: fine) {
		:global(html.drawing),
		:global(html.drawing *) {
			cursor: var(--pencil), crosshair !important;
		}
	}
	:global(html.drawing),
	:global(html.drawing *) {
		user-select: none !important;
		-webkit-user-select: none !important;
		-webkit-touch-callout: none !important;
	}
</style>
