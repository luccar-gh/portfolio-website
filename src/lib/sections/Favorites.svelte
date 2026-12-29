<script lang="ts">
	import { tick } from 'svelte';
	import { favorites } from '#lib/content/favorites.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';

	const n = favorites.items.length;
	/**
	 * A new order on every visit (Carlos, 26 Dec 2026). The prerendered page keeps the
	 * file's order, so hydration matches, and the shuffle happens once it is mounted.
	 */
	let items = $state.raw(favorites.items);
	$effect(() => {
		const deck = [...favorites.items];
		for (let i = deck.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[deck[i], deck[j]] = [deck[j], deck[i]];
		}
		items = deck;
	});
	/**
	 * One face of the reel: the screen shows exactly one. 64 px, one line of pick; a desktop
	 * gives the machine half the extras' side, so it stands taller, 96 px with up to two
	 * lines (Carlos, 29 Dec 2026). Measured, since the page's width decides it, and to the
	 * fraction: a whole pixel rounded off, times the thirty faces of a spin, left the new
	 * face 13 px high at the end, and it dropped into place (Carlos, 29 Dec 2026).
	 */
	let face = $state(64);

	let at = $state(0);
	let pulling = $state(false);
	let strip = $state<HTMLElement>();
	let reduce = false;
	$effect(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	});

	$effect(() => {
		const first = strip?.querySelector<HTMLElement>('.face');
		if (!first) return;
		const ro = new ResizeObserver(() => (face = first.getBoundingClientRect().height));
		ro.observe(first);
		return () => ro.disconnect();
	});

	const y = (pos: number) => `translateY(${-pos * face}px)`;
	const two = (k: number) => String(k).padStart(2, '0');
	const said = (f: (typeof items)[number]) => `${f.what}, ${f.pick}${f.by ? ` (${f.by})` : ''}`;

	/** Once round the reel and one more; then back to the same face on the first copy. */
	async function pull() {
		if (pulling) return;
		const from = at;
		const next = (at + 1) % n;
		sfx.play('step');
		if (reduce || !strip) {
			at = next;
			return;
		}
		pulling = true;
		// the reel clicks over one face at a time, fast at first and slower at the end;
		// like the rest of the page it moves in steps, never on a curve. Each face shows
		// until the next keyframe, so the new face arrives early (at about two thirds) and
		// holds to the end: the longest wait is on the new face, never the old one.
		const faces = n + 1;
		const frames = [
			...Array.from({ length: faces + 1 }, (_, k) => ({
				transform: y(from + k),
				offset: 1 - Math.cbrt(1 - k / (faces + 1)),
				easing: 'steps(1, end)'
			})),
			{ transform: y(from + faces), offset: 1 }
		];
		const run = strip.animate(frames, { duration: 1200, fill: 'forwards' });
		await run.finished.catch(() => {});
		at = next;
		await tick();
		run.cancel();
		pulling = false;
		sfx.play('tap');
	}
</script>

<div class="faves">
	<p class="head"><span class="pixel title">{favorites.title}</span></p>
	<!-- the whole machine is the button: a click anywhere on it pulls the lever -->
	<button
		class={['machine', { pulling }]}
		onclick={pull}
		aria-label="{favorites.hint}: next favorite"
		title={said(items[at])}
		data-x="Machine"
	>
		<!-- a printed object: a cream case, a phosphor screen, a plate with the count -->
		<span class="case" aria-hidden="true">
			<span class="screen">
				<span class="strip" bind:this={strip} style:transform={y(at)}>
					{#each [0, 1, 2] as copy (copy)}
						{#each items as f (f.what)}
							<span class="face">
								<span class="pixel what">{f.what}</span>
								<span class="pick">
									{#if f.swatch}<span class="chip" style:background={f.swatch}></span>{/if}<span
										class="pt"
									>
										{f.pick}
									</span>
								</span>
							</span>
						{/each}
					{/each}
				</span>
				<span class="glass"></span>
			</span>
			<span class="plate">
				<span class="grill"></span>
				<span class="pixel count">{two(at + 1)} / {two(n)}</span>
			</span>
		</span>
		<span class="lever" aria-hidden="true">
			<span class="arm"><span class="ball"></span></span>
		</span>
	</button>
	<p class="sr-only" aria-live="polite">{said(items[at])}</p>
</div>

<style>
	/* the longest pick never sets the width: it ends in an ellipsis instead */
	.faves {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-width: 0;
		gap: 8px;
	}
	.head {
		display: flex;
	}
	.title {
		color: var(--c-muted);
	}
	/*
	 * A printed object, like the post-its and stamps: fixed stock and ink in every palette.
	 * The case is as long as its slot: the three files' length where it stands under them,
	 * its side's on a desktop; the lever stands outside, in the margin (Carlos, 27 Dec 2026).
	 * A machine you could buy, not a box: a case round a screen, a plate under it with the
	 * grille and the count (Carlos, 29 Dec 2026).
	 */
	.machine {
		position: relative;
		display: block;
		width: 100%;
		text-align: left;
		color: var(--obj-ink);
		transition: transform 80ms steps(2);
	}
	.machine:active {
		transform: translate(2px, 2px);
	}
	.case {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 10px 8px;
		background: var(--obj-cream);
		border: 2px solid var(--obj-ink);
		box-shadow: 6px 6px 0 var(--obj-ink);
	}
	/* the screen: amber phosphor on black, sunk into the case */
	.screen {
		position: relative;
		display: block;
		height: 68px;
		overflow: hidden;
		background: var(--obj-ink);
		border: 2px solid var(--obj-ink);
		box-shadow: inset 0 0 0 2px var(--obj-wood);
	}
	.strip {
		display: block;
		will-change: transform;
	}
	.face {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 4px;
		height: 64px;
		padding: 8px 12px;
	}
	.what {
		color: var(--obj-cream-dark);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* the pick in the screen's own type, at twice its grid, glowing a little */
	.pick {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		font-family: var(--font-inside);
		font-size: 22px;
		line-height: 22px;
		color: var(--obj-yellow);
		text-shadow: 0 0 6px color-mix(in srgb, var(--obj-yellow) 45%, transparent);
		white-space: nowrap;
	}
	.pt {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.chip {
		flex: none;
		width: 12px;
		height: 12px;
		border: 1px solid var(--obj-cream);
	}
	/* the screen's lines, over whatever it shows */
	.glass {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: repeating-linear-gradient(
			to bottom,
			transparent 0 2px,
			color-mix(in srgb, var(--obj-ink) 55%, transparent) 2px 3px
		);
	}
	.plate {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 14px;
	}
	/* the speaker: five slots punched in the case */
	.grill {
		width: 32px;
		height: 8px;
		background: repeating-linear-gradient(to right, var(--obj-ink) 0 2px, transparent 2px 7px);
	}
	.count {
		color: var(--obj-muted);
	}
	/*
	 * Beside the cassette, from a tablet up: its size (Talk's --tall), so a taller screen,
	 * where the pick takes up to two lines. A phone has the machine alone, shorter.
	 */
	@media (min-width: 44rem) {
		/* the case is the screen and 42 px round it: as tall as Talk asks (--tall) */
		.screen {
			height: calc(var(--tall, 142px) - 42px);
		}
		.face {
			height: calc(var(--tall, 142px) - 46px);
			gap: 6px;
		}
		.pick {
			align-items: flex-start;
			white-space: normal;
		}
		.pt {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
		.chip {
			margin-top: 5px;
		}
	}
	/* the lever: a stick with a red ball on a small mount, at the screen's middle; a pull
	   flips it down and back */
	.lever {
		position: absolute;
		top: 40px;
		right: -10px;
		width: 10px;
		height: 14px;
		background: var(--obj-ink);
	}
	@media (min-width: 44rem) {
		.lever {
			top: 56px;
		}
	}
	.arm {
		position: absolute;
		left: 4px;
		bottom: 7px;
		width: 3px;
		height: 30px;
		background: var(--obj-ink);
		transform-origin: 50% 100%;
	}
	.ball {
		position: absolute;
		left: -5px;
		top: -10px;
		width: 13px;
		height: 13px;
		border-radius: 50%;
		background: var(--obj-red);
		border: 2px solid var(--obj-ink);
	}
	.pulling .arm {
		animation: yank 480ms steps(4);
	}
	@keyframes yank {
		45% {
			transform: scaleY(-1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pulling .arm {
			animation: none;
		}
	}
</style>
