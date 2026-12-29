<!--
	The hobbies as post-its stuck on the page, each with a drawing. Grab one (mouse, touch
	or pen) and put it anywhere on the site, not just here: with a mouse or pen, near the
	top or bottom of the window the page scrolls along. Under a finger only the note moves,
	never the page (Carlos, 27 Dec 2026). The one in hand comes to the front. With the keyboard:
	focus one and use the arrow keys, Shift for bigger steps. They stay where they are put
	until the page reloads. Moving one is never a palette click, and holding one is never
	the pencil. They sit over the page's content and under the nav, Clear and the pencil.
-->
<script lang="ts">
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { hobbyIcons, printed } from '#lib/pixel/sprites.ts';
	import { notes } from '#lib/content/offscreen.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';
	import { printedOn } from '#lib/design/palettes.ts';
	import { side } from '#lib/state/side.svelte.ts';
	import { untrack } from 'svelte';

	// printed paper in fixed --obj-* colors, like the stamps and patches; the text is
	// whatever is printed on that stock (printedOn, docs/design-system.md §6)
	const STOCKS = ['yellow', 'cream', 'blue', 'red'] as const;
	const TONES = STOCKS.map((bg) => ({ bg, ink: printedOn[bg] }));
	// stuck on by hand: each a little crooked, each a little lower or higher (× 8 px)
	const TILT = [-3, 2, -1.5, 3, -2, 1.5];
	const DROP = [3, 0, 5, 1, 4, 2];
	// above the page (its own layers go up to 5), under the rulers (40) and the nav (50)
	const Z = 20;

	let els = $state<HTMLElement[]>([]);
	let at = $state(notes.map(() => ({ x: 0, y: 0 })));
	let order = $state(notes.map((_, i) => i));
	let held = $state(-1);
	let lifted = $state(false);
	// where the press started (offset, and the pointer on the page), the page's height
	// then, and the pointer in the window now
	let from = { x: 0, y: 0, px: 0, py: 0 };
	let floor = 0;
	let pointer = { x: 0, y: 0 };

	const front = (i: number) => (order = [...order.filter((j) => j !== i), i]);

	/** an offset for note i that keeps it on the page */
	function keep(i: number, x: number, y: number, bottom = document.documentElement.scrollHeight) {
		const el = els[i];
		if (!el) return { x, y };
		const r = el.getBoundingClientRect();
		// where the note would be on the page with no offset (a translation moves its box whole)
		const left = r.left + scrollX - at[i].x;
		const up = r.top + scrollY - at[i].y;
		// 8 px clear of the sides: let go, a note tilts again and its box grows a little. The
		// page's sides: the left one moves over when the chat behind the ruler is open
		const right = document.documentElement.clientWidth - 8;
		const start = document.body.getBoundingClientRect().left + scrollX + 8;
		return {
			x: Math.min(right - r.width - left, Math.max(start - left, x)),
			y: Math.min(bottom - r.height - up, Math.max(-up, y))
		};
	}

	/** put the note in hand under the pointer, wherever the page has scrolled to */
	function follow() {
		if (held < 0 || !lifted) return;
		const dx = pointer.x + scrollX - from.px;
		const dy = pointer.y + scrollY - from.py;
		at[held] = keep(held, from.x + dx, from.y + dy, floor);
	}

	// near the top or bottom of the window, the page scrolls along with the note in hand
	// (not under a finger: there the page holds still)
	const EDGE_TOP = 96; // the nav is up there
	const EDGE_BOTTOM = 64;
	function carry() {
		if (held < 0 || !lifted) return;
		const y = pointer.y;
		const push =
			y < EDGE_TOP
				? -(EDGE_TOP - y) / 3
				: y > innerHeight - EDGE_BOTTOM
					? (y - innerHeight + EDGE_BOTTOM) / 3
					: 0;
		if (push) window.scrollBy({ top: Math.max(-24, Math.min(24, push)), behavior: 'instant' });
		requestAnimationFrame(carry);
	}

	// once pressed, the pointer is followed across the whole window: a quick flick leaves
	// the note before it has moved, and the note would lose it
	function onpointerdown(e: PointerEvent, i: number) {
		if (e.button !== 0) return;
		held = i;
		lifted = false;
		pointer = { x: e.clientX, y: e.clientY };
		from = { x: at[i].x, y: at[i].y, px: e.clientX + scrollX, py: e.clientY + scrollY };
		floor = document.documentElement.scrollHeight;
		front(i);
		const id = e.pointerId;
		const move = (e: PointerEvent) => {
			if (e.pointerId !== id || held !== i) return;
			pointer = { x: e.clientX, y: e.clientY };
			if (!lifted) {
				// a press that has not moved yet is still a click, not a move
				if (Math.hypot(e.clientX + scrollX - from.px, e.clientY + scrollY - from.py) < 4) return;
				lifted = true;
				sfx.play('peel');
				if (e.pointerType !== 'touch') requestAnimationFrame(carry);
			}
			follow();
		};
		const up = (e: PointerEvent) => {
			if (e.pointerId !== id) return;
			removeEventListener('pointermove', move);
			removeEventListener('pointerup', up);
			removeEventListener('pointercancel', up);
			if (held !== i) return;
			if (lifted) {
				sfx.play('stamp');
				// the click that ends a move can land off the note: it follows no link and
				// changes no palette, wherever it lands
				const swallow = (e: MouseEvent) => {
					lifted = false;
					e.preventDefault();
					e.stopPropagation();
				};
				addEventListener('click', swallow, { capture: true, once: true });
				setTimeout(() => removeEventListener('click', swallow, { capture: true }));
			}
			held = -1;
		};
		addEventListener('pointermove', move);
		addEventListener('pointerup', up);
		addEventListener('pointercancel', up);
	}
	// the click that ends a move follows no link
	function onclickcapture(e: MouseEvent) {
		if (!lifted) return;
		lifted = false;
		e.preventDefault();
		e.stopPropagation();
	}
	function onkeydown(e: KeyboardEvent, i: number) {
		const step = e.shiftKey ? 40 : 8;
		const d = (
			{
				ArrowLeft: [-step, 0],
				ArrowRight: [step, 0],
				ArrowUp: [0, -step],
				ArrowDown: [0, step]
			} as Record<string, [number, number]>
		)[e.key];
		if (!d || e.target !== e.currentTarget) return;
		e.preventDefault();
		front(i);
		at[i] = keep(i, at[i].x + d[0], at[i].y + d[1]);
		els[i]?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
	}

	$effect(() => {
		// a wheel turned while holding one: the note stays under the pointer
		const onscroll = () => follow();
		// a narrower window: anything now off the page comes back onto it
		const onresize = () => (at = at.map((p, i) => (p.x || p.y ? keep(i, p.x, p.y) : p)));
		window.addEventListener('scroll', onscroll, { passive: true });
		window.addEventListener('resize', onresize);
		return () => {
			window.removeEventListener('scroll', onscroll);
			window.removeEventListener('resize', onresize);
		};
	});

	// the chat behind the ruler opened or changed width: the page is narrower, the same
	// as a narrower window, once its steps (160 ms) are done
	$effect(() => {
		void side.width;
		const later = setTimeout(
			() => untrack(() => (at = at.map((p, i) => (p.x || p.y ? keep(i, p.x, p.y) : p)))),
			side.ms + 80
		);
		return () => clearTimeout(later);
	});
</script>

<div class="board" data-x="Hobbies">
	<header class="bh">
		<h3 class="subhead">What I'm into</h3>
		<p class="sr-only" id="notes-hint">Drag one, or focus it and use the arrow keys</p>
	</header>
	<ul class="notes">
		{#each notes as n, i (n.name)}
			<li
				class="slot"
				style:margin-top="{DROP[i % DROP.length] * 8}px"
				style:z-index={Z + order.indexOf(i)}
			>
				<!-- a post-it is moved, not activated: it takes focus for the arrow keys -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
				<div
					class={['note', { held: held === i && lifted }]}
					bind:this={els[i]}
					role="group"
					aria-roledescription="post-it"
					aria-labelledby="note-{i}"
					aria-describedby="notes-hint"
					tabindex="0"
					data-no-palette
					data-x="PostIt"
					style:--n-bg="var(--obj-{TONES[i % TONES.length].bg})"
					style:--n-ink="var(--obj-{TONES[i % TONES.length].ink})"
					style:--tilt="{TILT[i % TILT.length]}deg"
					style:translate="{at[i].x}px {at[i].y}px"
					onpointerdown={(e) => onpointerdown(e, i)}
					{onclickcapture}
					onkeydown={(e) => onkeydown(e, i)}
				>
					<h3 class="name" id="note-{i}">{n.name}</h3>
					{#if hobbyIcons[n.name]}
						<div class="icon"><Pixels map={hobbyIcons[n.name]} colors={printed} size={1} /></div>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</div>

<style>
	.board {
		padding-bottom: calc(var(--spacing) * 4);
		/* the notes read their width from here */
		container-type: inline-size;
	}
	.bh {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px 16px;
		margin-bottom: calc(var(--spacing) * 3);
	}
	/*
	 * Margin to margin at every width (Carlos, 27 Dec 2026): the six fill the board, two
	 * rows of three, then one row of six. A note grows with its share of the row, and its
	 * name, icon and padding with it. The row of six comes on a 40rem board, where a note
	 * of three would outgrow the biggest a desktop shows (about 200 px, six across 90rem):
	 * from there a tablet's notes are a phone's size, never giant (Carlos, 29 Dec 2026; at
	 * 56rem, a tablet's three went up to 290 px).
	 */
	.notes {
		--per: 3;
		--gap: calc(var(--spacing) * 2);
		display: grid;
		grid-template-columns: repeat(var(--per), minmax(0, 1fr));
		align-items: start;
		gap: var(--gap);
	}
	@container (min-width: 40rem) {
		.notes {
			--per: 6;
		}
	}
	.slot {
		position: relative;
	}
	.note {
		/* its share of the row, less the gaps */
		--fit: calc((100cqi - var(--gap) * (var(--per) - 1)) / var(--per));
		width: 100%;
		min-height: var(--fit);
		display: flex;
		flex-direction: column;
		gap: 8px;
		/* 16 px on a 184 px note, 10 at the least, 24 at the most */
		padding: clamp(10px, calc(var(--fit) * 0.087), 24px);
		color: var(--n-ink);
		/* the sticky strip along the top is a shade darker */
		background:
			linear-gradient(
				color-mix(in srgb, var(--obj-ink) 7%, var(--n-bg)) 0 var(--spacing),
				transparent 0
			),
			var(--n-bg);
		box-shadow: 3px 3px 0 color-mix(in srgb, var(--obj-ink) 35%, transparent);
		rotate: var(--tilt);
		cursor: grab;
		/* a finger on a note moves the note, in any direction, and never scrolls the page */
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}
	.note.held {
		cursor: grabbing;
		rotate: 0deg;
		scale: 1.04;
		box-shadow: 8px 8px 0 color-mix(in srgb, var(--obj-ink) 35%, transparent);
	}
	/*
	 * The name grows with the note: 20 px on a 184 px note, at most 28. On a small one it
	 * keeps to 15 px, or less where the note is under 94 px (a 320 px phone, 80 px notes),
	 * so Outdoors stays inside.
	 */
	.name {
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: 1.25rem;
		font-size: clamp(min(0.9375rem, calc(var(--fit) * 0.16)), calc(var(--fit) * 0.11), 1.75rem);
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	/* the icon in the middle of what is left under the name, at whole pixels: 16 × 16 at
	   half the note's width, rounded down to whole pixels, 3 to 8 px a pixel */
	.icon {
		margin: auto;
	}
	.icon :global(svg) {
		--icon: clamp(48px, round(down, calc(var(--fit) * 0.5), 16px), 128px);
		display: block;
		width: 80px;
		height: 80px;
		width: var(--icon);
		height: var(--icon);
		pointer-events: none;
	}
	/* a phone: a little tighter between the name and the icon */
	@media (max-width: 43.98rem) {
		.note {
			gap: 4px;
		}
	}
</style>
