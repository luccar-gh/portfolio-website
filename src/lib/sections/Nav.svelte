<!-- The outside layer: grotesk, Swiss, quiet. -->
<script lang="ts">
	import { MAX_NAME, visitor } from '#lib/state/visitor.svelte.ts';
	import { allPalettes, seen, type Palette } from '#lib/design/palettes.ts';
	import { eggs } from '#lib/state/eggs.svelte.ts';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { clear } from '#lib/state/clear.svelte.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { sections } from '#lib/content/nav.ts';

	/*
	 * numbered as the sections are: the hero is 01, so the first link takes you back to the
	 * top. It scrolls there itself: a second click on #top, once the address already ends
	 * in it, moved nothing
	 */
	function toTop(e: MouseEvent) {
		e.preventDefault();
		scrollTo({ top: 0 });
	}
	const links = sections.map((l) => ({ href: `#${l.id}`, label: l.label }));

	// the tight laptops, where seven links share the bar, get the short placeholder
	let narrow = $state(false);
	$effect(() => {
		const mq = matchMedia('(min-width: 60rem) and (max-width: 83.99rem)');
		narrow = mq.matches;
		const on = () => (narrow = mq.matches);
		mq.addEventListener('change', on);
		return () => mq.removeEventListener('change', on);
	});

	// pixel speaker; the waves become an x when muted
	const speakerOn = [
		'....x....',
		'...xx..x.',
		'xxxxx...x',
		'xxxxx.x.x',
		'xxxxx.x.x',
		'xxxxx...x',
		'...xx..x.',
		'....x....'
	];
	const speakerOff = [
		'....x....',
		'...xx....',
		'xxxxx.x.x',
		'xxxxx..x.',
		'xxxxx..x.',
		'xxxxx.x.x',
		'...xx....',
		'....x....'
	];
	const iconInk = { x: 'currentColor' };

	/* the sixth swatch is there from the start, empty and dashed, until the three eggs fill it */
	const locked = (p: Palette) => !!p.negative && !eggs.all;
	/** what a swatch shows: Negativ as the negative shows it */
	const shown = (p: Palette) =>
		p.negative
			? { bg: seen(p.colors.bg), ink: seen(p.colors.ink) }
			: { bg: p.colors.bg, ink: p.colors.ink };
	let nope = $state(false);
	function shake() {
		nope = false;
		requestAnimationFrame(() => (nope = true));
	}

	// the tight laptops get one swatch that steps to the next palette
	const upNext = $derived(palette.list[(palette.index + 1) % palette.list.length]);
</script>

<!--
	Fixed, not sticky: the page keeps scroll-padding-top so links and focus land below
	the bar, and Chrome applies that padding to the text cursor of a sticky field too,
	scrolling the page up on every letter typed in the name. A fixed bar is left alone.
	The spacer holds its place in the flow.
-->
<div class="nav-space" aria-hidden="true"></div>
<header class="nav" data-x="Nav">
	<div class="wrap bar">
		<!-- who is visiting: their name labels their cursor (CursorTag.svelte) -->
		<label class="who" data-x="Visitor">
			<!-- the same label from the first frame: nothing changes on scroll -->
			<span class="pixel ask">Stalker</span>
			<span class="sr-only">your name. It labels your cursor.</span>
			<input
				class="mark"
				type="text"
				placeholder={narrow ? 'Your name' : "What's your name?"}
				maxlength={MAX_NAME}
				autocomplete="off"
				spellcheck="false"
				value={visitor.name}
				oninput={(e) => visitor.set(e.currentTarget.value)}
				onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
			/>
		</label>

		<nav aria-label="Sections" class="links">
			{#each links as l, i (l.href)}
				<a href={l.href} onclick={l.href === '#top' ? toTop : undefined}>
					<span class="pixel idx">{String(i + 1).padStart(2, '0')}</span>{l.label}
				</a>
			{/each}
		</nav>

		<div class="tools">
			<button
				class="sw one"
				style:--sw={shown(palette.current).bg}
				style:--sw-ink={shown(palette.current).ink}
				aria-label="Palette: {palette.current.name}. Next: {upNext.name}"
				title="Next palette"
				data-sfx="none"
				onclick={() => palette.goto(palette.index + 1)}
			></button>

			<div class="swatches" role="group" aria-label="Palette">
				{#each allPalettes as p, i (p.id)}
					{#if locked(p)}
						<button
							class={['sw', 'locked', { nope }]}
							aria-label="A sixth palette, still locked"
							aria-disabled="true"
							title="Locked"
							data-sfx="off"
							onclick={shake}
							onanimationend={() => (nope = false)}
						></button>
					{:else}
						<button
							class={['sw', { neg: p.negative }]}
							style:--sw={shown(p).bg}
							style:--sw-ink={shown(p).ink}
							aria-label="{p.name} palette"
							aria-pressed={palette.index === i}
							title={p.name}
							data-sfx="none"
							onclick={() => palette.goto(i)}
						></button>
					{/if}
				{/each}
			</div>

			<button
				class="pxbtn clear-btn"
				aria-pressed={clear.on}
				onclick={() => clear.toggle()}
				title="Clear mode shows the grid, boxes and tokens (X)"
				data-sfx="none"
			>
				<span class={['dot', { on: clear.on }]}></span>
				Clear <kbd>X</kbd>
			</button>

			<button
				class={['pxbtn', 'snd', { unknown: !sfx.known }]}
				aria-pressed={sfx.on}
				aria-label="Sound"
				onclick={() => sfx.toggle()}
				title="Sound (M)"
				data-sfx="none"
			>
				{#if sfx.known}
					<Pixels map={sfx.on ? speakerOn : speakerOff} colors={iconInk} size={2} />
				{:else}
					<!-- until the page wakes: each kind of screen shows its own default -->
					<span class="by-mouse"><Pixels map={speakerOn} colors={iconInk} size={2} /></span>
					<span class="by-touch"><Pixels map={speakerOff} colors={iconInk} size={2} /></span>
				{/if}
			</button>
		</div>
	</div>
</header>

<style>
	.nav-space {
		height: calc(var(--spacing) * 8 + 1px);
	}
	.nav {
		position: fixed;
		top: 0;
		/* the whole window, over the chat behind the ruler too: only the ruler moves
		   (Carlos, 29 Dec 2026) */
		left: 0;
		right: 0;
		z-index: 50;
		background: var(--c-bg);
		border-bottom: 1px solid var(--c-line);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: calc(var(--spacing) * 2);
		height: calc(var(--spacing) * 8);
	}
	.who {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-width: 0;
	}
	.ask {
		color: var(--c-muted);
		white-space: nowrap;
	}
	/* the name labels a mouse cursor (CursorTag): a touch screen has none to label, and
	   the phone layout is made for one, so it goes there too (Carlos, 26 Dec 2026) */
	@media (hover: none) and (pointer: coarse), (max-width: 43.98rem) {
		.who {
			display: none;
		}
	}
	.mark {
		font: inherit;
		font-weight: 760;
		font-size: 1rem;
		line-height: 1.5rem;
		letter-spacing: -0.02em;
		color: var(--c-ink);
		background: transparent;
		border: 0;
		border-bottom: 1px dashed var(--c-muted);
		padding: 0;
		width: 18ch;
		max-width: 40vw;
		field-sizing: content;
		min-width: 9ch;
		cursor: text;
	}
	.mark::placeholder {
		color: var(--c-muted);
		opacity: 1;
		font-weight: 500;
	}
	.mark:focus {
		outline: none;
		border-bottom: 1px solid var(--c-ink);
	}
	.links {
		display: none;
		gap: calc(var(--spacing) * 3);
		margin-inline: auto;
		font-size: 0.875rem;
	}
	.links a {
		position: relative;
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
		white-space: nowrap;
		text-decoration: none;
		color: var(--c-ink);
	}
	/*
	 * One underline from the number to the end of the label. text-decoration draws one
	 * per font and stops at the gap, so the line is drawn here instead, just under the
	 * label's baseline, which sits 0.36em below the middle of the link.
	 */
	.links a::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: calc(50% + 0.46em);
		height: 1px;
		background: currentColor;
		visibility: hidden;
	}
	@media (hover: hover) {
		.links a:hover::after {
			visibility: visible;
		}
	}
	.idx {
		color: var(--c-muted);
	}
	@media (min-width: 60rem) {
		.links {
			display: flex;
		}
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
	}
	@media (min-width: 44rem) {
		.tools {
			gap: calc(var(--spacing) * 2);
		}
	}
	@media (min-width: 60rem) {
		.tools {
			margin-left: 0;
		}
	}
	.swatches {
		display: flex;
	}
	.one {
		display: none;
	}
	/* a phone: the name field is gone, so all six colors sit on the left where it was,
	   and sound on the right (Carlos, 26 Dec 2026). No Clear there (29 Dec 2026) */
	@media (max-width: 43.98rem) {
		.tools {
			flex: 1;
			margin-left: 0;
		}
		.swatches {
			margin-right: auto;
		}
	}
	@media (min-width: 44rem) {
		.bar {
			gap: calc(var(--spacing) * 3);
		}
	}
	/* 24 × 24 target, 16 × 16 chip: the hit area is the swatch plus its gap */
	.sw {
		width: 24px;
		height: 24px;
		position: relative;
	}
	.sw::before {
		content: '';
		position: absolute;
		inset: 4px;
		background: var(--sw);
		border: 1px solid var(--c-ink);
	}
	.sw[aria-pressed='true']::after,
	.one::after {
		content: '';
		position: absolute;
		inset: 8px;
		background: var(--sw-ink);
	}
	.one::before {
		box-shadow: 2px 2px 0 var(--c-ink);
	}
	.sw:focus-visible {
		outline-offset: 0;
	}
	/* the narrowest phones: the chips keep 16 px, the hit area gives up a little */
	@media (max-width: 22.49rem) {
		.sw {
			width: 22px;
		}
		.sw::before {
			inset: 4px 3px;
		}
		.sw[aria-pressed='true']::after {
			inset: 8px 7px;
		}
	}
	/* a finger: the same chip, its hit area 44 px tall (the bar is 64) */
	@media (pointer: coarse) {
		.sw {
			height: 44px;
		}
		.sw::before {
			inset-block: 14px;
		}
		.sw[aria-pressed='true']::after,
		.one::after {
			inset-block: 18px;
		}
	}
	/*
	 * 1024 to 1343: seven links share the bar with the name and the tools. The link
	 * numbers go and the gaps close by a unit. Under 1152 the six swatches fold into
	 * one, as on a phone: above it they stay, the locked sixth with them
	 */
	@media (min-width: 60rem) and (max-width: 83.99rem) {
		.idx {
			display: none;
		}
		.links {
			gap: calc(var(--spacing) * 2);
		}
		.tools {
			gap: 8px;
		}
	}
	@media (min-width: 60rem) and (max-width: 71.99rem) {
		.swatches {
			display: none;
		}
		.one {
			display: block;
		}
	}
	/* not found yet: an empty slot, dashed, where the sixth color will go */
	.sw.locked::before {
		background: none;
		border-style: dashed;
		border-color: var(--c-muted);
	}
	@media (prefers-reduced-motion: no-preference) {
		.sw.nope::before {
			animation: nope 240ms steps(4);
		}
		/* found: the negative's page color, turning like the page will */
		.sw.neg::before {
			animation: sw-drift 30s steps(30, end) infinite;
		}
	}
	@keyframes nope {
		25% {
			transform: translateX(-2px);
		}
		75% {
			transform: translateX(2px);
		}
	}
	@keyframes sw-drift {
		to {
			filter: hue-rotate(360deg);
		}
	}
	.snd {
		display: inline-grid;
		place-items: center;
		padding-inline: 8px;
	}
	.by-mouse {
		display: grid;
	}
	.by-touch {
		display: none;
	}
	@media (hover: none) and (pointer: coarse) {
		.by-mouse {
			display: none;
		}
		.by-touch {
			display: grid;
		}
		.snd.unknown {
			transform: none;
			box-shadow: 2px 2px 0 var(--c-ink);
		}
	}
	.clear-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	@media (max-width: 43.98rem) {
		.clear-btn {
			display: none;
		}
	}
	kbd {
		display: none;
		font: inherit;
	}
	/* shortcut hints only where there is a keyboard to press them */
	@media (min-width: 44rem) and (pointer: fine) {
		kbd {
			display: inline;
		}
	}
	.dot {
		width: 8px;
		height: 8px;
		border: 1px solid currentColor;
	}
	.dot.on {
		background: var(--c-redline);
		border-color: var(--c-redline);
	}
</style>
