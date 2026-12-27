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
	/** one face of the reel: the window shows exactly one */
	const FACE = 64;

	let at = $state(0);
	let pulling = $state(false);
	let strip = $state<HTMLElement>();
	let reduce = false;
	$effect(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	});

	const y = (pos: number) => `translateY(${-pos * FACE}px)`;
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
	<p class="head">
		<span class="pixel title">{favorites.title}</span>
	</p>
	<!-- the whole machine is the button: a click anywhere on it pulls the lever -->
	<button
		class={['machine', { pulling }]}
		onclick={pull}
		aria-label="{favorites.hint}: next favorite"
		title={said(items[at])}
		data-x="Machine"
	>
		<span class="window" aria-hidden="true">
			<span class="strip" bind:this={strip} style:transform={y(at)}>
				{#each [0, 1, 2] as copy (copy)}
					{#each items as f, i (f.what)}
						<span class="face">
							<span class="pixel what">
								<span>{f.what}</span><span>{two(i + 1)} / {two(n)}</span>
							</span>
							<span class="pick">
								{#if f.swatch}<span class="chip" style:background={f.swatch}></span>{/if}{f.pick}
							</span>
						</span>
					{/each}
				{/each}
			</span>
		</span>
		<span class="lever" aria-hidden="true">
			<span class="arm"><span class="ball"></span></span>
		</span>
	</button>
	<p class="sr-only" aria-live="polite">{said(items[at])}</p>
</div>

<style>
	/* the longest pick never sets the width: it ends in an ellipsis instead (320 px) */
	.faves {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-width: 0;
		gap: 8px;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		column-gap: 12px;
	}
	.title {
		color: var(--c-muted);
	}
	/* a printed object, like the post-its and stamps: fixed stock and ink in every palette */
	.machine {
		position: relative;
		display: block;
		/* the window is as long as the three files above it; the lever stands outside, in
		   the margin (Carlos, 27 Dec 2026) */
		width: 100%;
		text-align: left;
		color: var(--obj-ink);
		transition: transform 80ms steps(2);
	}
	.machine:active {
		transform: translate(2px, 2px);
	}
	.window {
		display: block;
		height: 68px;
		overflow: hidden;
		background: var(--obj-cream);
		border: 2px solid var(--obj-ink);
		box-shadow: 6px 6px 0 var(--obj-ink);
	}
	.strip {
		display: block;
		will-change: transform;
	}
	.face {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		height: 64px;
		padding: 8px 12px;
	}
	.what {
		display: flex;
		justify-content: space-between;
		color: var(--obj-muted);
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: 1.125rem;
		line-height: 1.5rem;
		letter-spacing: -0.02em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.chip {
		flex: none;
		width: 12px;
		height: 12px;
		border: 1px solid var(--obj-ink);
	}
	/* the lever: a stick with a red ball on a small mount; a pull flips it down and back */
	.lever {
		position: absolute;
		top: 26px;
		right: -10px;
		width: 10px;
		height: 14px;
		background: var(--obj-ink);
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
