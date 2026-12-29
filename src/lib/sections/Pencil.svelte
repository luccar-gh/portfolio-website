<!--
	Easter egg: hold the click down on the page and the cursor turns into a pencil.
	Move while holding and it draws, in pixels, in the cursor's own color. Let go and
	the drawing fades. A quick click still changes the palette; clicking fast still trips
	acid mode (+layout.svelte). For a mouse or a pen on a desktop: a finger
	only scrolls and taps, and on a phone it is off (eggsOff, state/eggs.svelte.ts).
	The drawing belongs to the page, not the window (Carlos, 29 Dec 2026): a scroll carries
	it away with what it was drawn on. Each layer is a window's size, laid on the page
	where the window was; a scroll while drawing lays another one where the window went.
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
	import { eggs, eggsOff } from '#lib/state/eggs.svelte.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';

	type Props = { interactive: string };
	let { interactive }: Props = $props();

	/** How long the press has to stay still before the pencil comes out. */
	const HOLD = 320;
	/** Pixel size of the lead, in CSS px. */
	const PX = 3;
	const LINGER = 500;
	const FADE = 900;

	let timer: ReturnType<typeof setTimeout> | undefined;
	let down: { x: number; y: number; id: number } | null = null;
	type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; x: number; y: number };
	/** The layers of this drawing, the last one under the window; points in page pixels. */
	let drawing: { layers: Layer[]; last: { x: number; y: number } } | null = null;

	function onpointerdown(e: PointerEvent) {
		held = false;
		if (e.button !== 0 || e.pointerType === 'touch' || eggsOff()) return;
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const t = e.target as Element | null;
		if (!t || t.closest(`${interactive}, [data-no-pencil]`)) return;
		down = { x: e.clientX, y: e.clientY, id: e.pointerId };
		clearTimeout(timer);
		timer = setTimeout(start, HOLD);
	}

	// a pen held still would open the menu
	function oncontextmenu(e: Event) {
		if (drawing) e.preventDefault();
	}

	function start() {
		if (!down) return;
		held = true;
		document.documentElement.classList.add('drawing');
		window.getSelection()?.removeAllRanges();
		const at = { x: down.x + scrollX, y: down.y + scrollY };
		drawing = { layers: [layer()], last: at };
		dot(at.x, at.y);
		sfx.play('step');
		eggs.find('pencil');
	}

	/** A window-sized canvas laid on the page where the window is now. On the root, so the
	    page's own boxes (the body pushed aside by the chat) never move it. */
	function layer(): Layer {
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const canvas = document.createElement('canvas');
		canvas.className = 'pencil-layer';
		// the window without its scrollbars, so the layer never widens the page
		const { clientWidth: w, clientHeight: h } = document.documentElement;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		Object.assign(canvas.style, {
			left: `${scrollX}px`,
			top: `${scrollY}px`,
			width: `${w}px`,
			height: `${h}px`
		});
		canvas.setAttribute('aria-hidden', 'true');
		document.documentElement.append(canvas);
		const ctx = canvas.getContext('2d')!;
		ctx.scale(dpr, dpr);
		ctx.fillStyle = cursorColors(palette.current).fill;
		return { canvas, ctx, x: scrollX, y: scrollY };
	}

	// the window went on while drawing: the rest of the line on a layer where it is now
	function onscroll() {
		if (!drawing) return;
		const top = drawing.layers.at(-1)!;
		if (top.x !== scrollX || top.y !== scrollY) drawing.layers.push(layer());
	}

	/** On the page's pixel grid, so the lead lines up across layers. */
	const snap = (v: number) => Math.floor(v / PX) * PX;
	function dot(x: number, y: number) {
		const l = drawing!.layers.at(-1)!;
		l.ctx.fillRect(snap(x) - l.x, snap(y) - l.y, PX, PX);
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
		for (const p of points.length ? points : [e]) line(p.clientX + scrollX, p.clientY + scrollY);
	}

	function cancel() {
		clearTimeout(timer);
		down = null;
	}

	function finish() {
		cancel();
		document.documentElement.classList.remove('drawing');
		if (!drawing) return;
		const { layers } = drawing;
		drawing = null;
		// it stays a moment, then fades in a few hard steps, like the rest of the page
		for (const { canvas } of layers) {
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
	}

	function onselectstart(e: Event) {
		if (drawing) e.preventDefault();
	}
</script>

<svelte:window
	{onpointerdown}
	{onpointermove}
	onpointerup={finish}
	onpointercancel={finish}
	onblur={finish}
	{oncontextmenu}
	{onscroll}
/>
<svelte:document {onselectstart} />

<style>
	/* laid on the page where the window was, a window's size (both set in place) */
	:global(.pencil-layer) {
		position: absolute;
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
	}
</style>
