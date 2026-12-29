<script lang="ts">
	import '@fontsource-variable/schibsted-grotesk';
	import '@fontsource/departure-mono';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import { onMount, type Component } from 'svelte';
	import { defaultPalette, DRIFT, paletteCss } from '#lib/design/palettes.ts';
	import { cursorCss } from '#lib/design/cursor.ts';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { clear } from '#lib/state/clear.svelte.ts';
	import { profile, SITE_URL } from '#lib/content/profile.ts';
	import GridOverlay from '#lib/clear/GridOverlay.svelte';
	import Inspector from '#lib/clear/Inspector.svelte';
	import Rulers from '#lib/clear/Rulers.svelte';
	import Mat from '#lib/clear/Mat.svelte';
	import CursorTag from '#lib/sections/CursorTag.svelte';
	import Panel from '#lib/chat/Panel.svelte';
	import Sticker from '#lib/sections/Sticker.svelte';
	import Pencil, { pencilPress } from '#lib/sections/Pencil.svelte';
	import Eraser from '#lib/sections/Eraser.svelte';
	import { eggs, eggsOff } from '#lib/state/eggs.svelte.ts';
	import og from '#lib/data/og.json';
	import { sfx, type Sound } from '#lib/sound/sfx.svelte.ts';

	let { children }: LayoutProps = $props();

	const styleTag = `<style id="palettes">${paletteCss()}\n${cursorCss()}</style>`;

	const INTERACTIVE =
		'a, button, input, textarea, select, label, summary, canvas, [role="button"], [role="tab"], [contenteditable], [data-no-palette]';

	/*
	 * A click on empty space changes the palette. Holding it down instead brings out
	 * the pencil (Pencil.svelte).
	 *
	 * Clicking fast trips acid mode: five palette changes inside two seconds and the
	 * colors run through the rainbow while the sticker lands. Clicks during the trip
	 * slap more stickers. Reduced motion: no rainbow, the sticker only. On a phone there is
	 * no acid mode, like the other eggs: every tap is a palette change.
	 */
	const BURST = 5;
	const WINDOW = 2000;
	const TRIP = 4200;
	let burst: number[] = [];
	let acid = $state(false);
	let tripping = false;
	let tripTimer: ReturnType<typeof setTimeout> | undefined;

	const stick = (x: number, y: number) =>
		window.dispatchEvent(new CustomEvent('luccar:sticker', { detail: { x, y } }));

	function trip(x: number, y: number) {
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		tripping = true;
		acid = !reduce;
		sfx.play('acid');
		eggs.find('acid');
		setTimeout(() => stick(x, y), reduce ? 0 : 560);
		clearTimeout(tripTimer);
		tripTimer = setTimeout(() => {
			acid = false;
			tripping = false;
		}, TRIP);
	}

	/*
	 * Fast clicks on the page are palette clicks, not text selection: a double or triple
	 * click there selects nothing. A press that ends a drag is not a click: selecting text,
	 * or turning the globe and letting go off it (Carlos, 29 Dec 2026). Nor is one that
	 * started on a control, wherever it ends.
	 */
	let downAt: { x: number; y: number } | null = null;
	let downOn: Element | null = null;
	function onmousedown(e: MouseEvent) {
		downAt = { x: e.clientX, y: e.clientY };
		downOn = e.target as Element | null;
		const t = e.target as Element | null;
		if (e.detail > 1 && t && !t.closest(INTERACTIVE)) e.preventDefault();
	}

	function onclick(e: MouseEvent) {
		// the press this click ends, if it began on the page: read once, then forgotten
		const [from, on] = [downAt, downOn];
		downAt = downOn = null;
		// a press held long enough to become the pencil is a drawing, not a click
		if (pencilPress()) return;
		if (e.button !== 0 || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
		const t = e.target as Element | null;
		if (!t || t.closest(INTERACTIVE) || on?.closest?.(INTERACTIVE)) return;
		if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 4) return;
		if (tripping) return stick(e.clientX, e.clientY);
		if (eggsOff()) return palette.next();
		const now = performance.now();
		burst = burst.filter((b) => now - b < WINDOW);
		burst.push(now);
		if (burst.length >= BURST) {
			burst = [];
			return trip(e.clientX, e.clientY);
		}
		palette.next();
	}

	/** Every control clicks. data-sfx picks a sound; "none" when the state change plays its own. */
	function sound(e: MouseEvent) {
		const el = (e.target as Element | null)?.closest(
			'[data-sfx], a, button, summary, label, select, [role="button"]'
		);
		if (!el) return;
		const name = el.getAttribute('data-sfx') ?? 'tap';
		if (name !== 'none') sfx.play(name as Sound);
	}

	// state changes play their own sound, whether a click, a key or a swatch did them
	let seenVersion = 0;
	$effect(() => {
		const v = palette.version;
		if (v !== seenVersion && !tripping) sfx.play('palette', palette.index);
		seenVersion = v;
	});
	$effect(() => clear.watch());
	let seenClear = false;
	$effect(() => {
		const on = clear.on;
		if (on !== seenClear) sfx.play(on ? 'on' : 'off');
		seenClear = on;
	});

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && clear.on) return clear.set(false);
		// one-letter keys only while nothing is focused, so they never fire inside a control
		// or for speech input (WCAG 2.1.4); the buttons do the same from anywhere
		const f = document.activeElement;
		if (f && f !== document.body) return;
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === 'x' || e.key === 'X') clear.toggle();
		if (e.key === 'm' || e.key === 'M') sfx.toggle();
	}

	/*
	 * All three eggs: the page turns Negativ, the secret palette, after acid mode has run
	 * its course if that was the last egg.
	 */
	function unlockSecret() {
		setTimeout(
			() => palette.goto(palette.list.findIndex((p) => p.negative)),
			tripping ? TRIP + 200 : 900
		);
	}

	/* Kai, the companion, comes once the page has settled, in its own chunk; a desktop only */
	let Companion = $state<Component>();

	onMount(() => {
		const desk = matchMedia('(min-width: 60rem)');
		// it waits for the card over the home page to be peeled off (Card.svelte)
		const call = () => {
			if (!desk.matches || Companion || document.documentElement.classList.contains('facade'))
				return;
			import('#lib/companion/Companion.svelte').then((m) => (Companion = m.default));
		};
		const idle = 'requestIdleCallback' in window ? requestIdleCallback(call, { timeout: 2500 }) : 0;
		const later = idle ? 0 : setTimeout(call, 1200);
		// a window made wide later gets it then
		desk.addEventListener('change', call);
		addEventListener('luccar:facade', call);
		sfx.load();
		const unwatch = sfx.watch();
		addEventListener('luccar:secret', unlockSecret);
		console.log(
			'%c CLEAR EDITION %c\nYou opened DevTools. Everything you see here is also in the source.\nPress X on the page to see the grid, the boxes and the tokens. M mutes the sound.\nSay hi at ' +
				profile.email,
			'background:#141414;color:#F4F0E6;font:700 12px monospace;padding:4px 6px',
			'font:12px monospace;line-height:1.6'
		);
		return () => {
			unwatch();
			desk.removeEventListener('change', call);
			removeEventListener('luccar:facade', call);
			removeEventListener('luccar:secret', unlockSecret);
			if (idle) cancelIdleCallback(idle);
			clearTimeout(later);
		};
	});
</script>

<svelte:head>
	<!-- the .ico for whatever asks for /favicon.ico first, made from the SVG by
	     scripts/favicon.ts (pnpm gen:favicon); the SVG for every browser that reads it -->
	<link rel="icon" href="/favicon.ico" sizes="32x32" />
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<meta name="theme-color" content={defaultPalette.colors.bg} />
	<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt" />
	<!-- the share image, made by scripts/og.ts (pnpm gen:og) from the same content; WhatsApp,
	     LinkedIn and the rest keep an image by its address, so a new one gets a new v -->
	<meta property="og:image" content="{SITE_URL}/og.png?v={og.v}" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="{profile.headline.join(' ')} {profile.status}." />
	<meta property="og:site_name" content={profile.name} />
	<meta name="twitter:card" content="summary_large_image" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html styleTag}
</svelte:head>

<!-- Safari on a phone shows :active only on a page that listens for a touch -->
<svelte:document ontouchstart={() => {}} {onclick} {onmousedown} onclickcapture={sound} />
<svelte:window {onkeydown} />

{@render children()}

<Mat />
<Panel />
<Rulers />
{#if clear.on}
	<GridOverlay />
	<Inspector />
{/if}
<Sticker />
<Pencil interactive={INTERACTIVE} />
<Eraser />
<CursorTag />
{#if Companion}
	<Companion />
{/if}
{#if acid}
	<div class="acid" aria-hidden="true"></div>
{/if}
<!-- Negativ: shown only while that palette is on (see the style below) -->
<div
	class="negative"
	aria-hidden="true"
	style:animation-duration="{DRIFT.ms}ms"
	style:animation-timing-function="steps({DRIFT.steps}, end)"
></div>

<style>
	/*
	 * Acid: the page's hues turn through the whole wheel, once every 1.6 s.
	 * A slow, even sweep (well under three flashes a second). Fixed, above the page
	 * and below the stickers, so the sticker lands in its own colors.
	 */
	.acid {
		position: fixed;
		inset: 0;
		z-index: 85;
		pointer-events: none;
		backdrop-filter: hue-rotate(0deg) saturate(1.9);
		animation:
			acid 1.6s linear infinite,
			acid-fade 4.2s linear forwards;
	}
	@keyframes acid {
		to {
			backdrop-filter: hue-rotate(360deg) saturate(1.9);
		}
	}
	/*
	 * Negativ, the secret palette: the page as a photographic negative. One layer over
	 * everything (photos, 3D, printed objects, the nav), inverted, its hue turned a step
	 * a second, one turn in 30 s: a slow acid. Reduced motion: the negative holds still.
	 * What each slot looks like at each step is seen() in palettes.ts, and tested.
	 */
	.negative {
		display: none;
		position: fixed;
		inset: 0;
		z-index: 1000;
		pointer-events: none;
		-webkit-backdrop-filter: invert(1) hue-rotate(0deg);
		backdrop-filter: invert(1) hue-rotate(0deg);
		animation-name: drift;
		animation-iteration-count: infinite;
	}
	:global(:root[data-palette='negativ']) .negative {
		display: block;
	}
	@keyframes drift {
		to {
			-webkit-backdrop-filter: invert(1) hue-rotate(360deg);
			backdrop-filter: invert(1) hue-rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.negative {
			animation: none;
		}
	}
	@keyframes acid-fade {
		0%,
		85% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
</style>
