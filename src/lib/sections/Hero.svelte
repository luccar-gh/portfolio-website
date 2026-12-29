<script lang="ts">
	import Redline from '#lib/clear/Redline.svelte';
	import Spec from '#lib/clear/Spec.svelte';
	import { profile } from '#lib/content/profile.ts';
	import AgentBlock from './AgentBlock.svelte';
	import HeroName from './HeroName.svelte';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { outArrow, pin } from '#lib/pixel/sprites.ts';
	import { preview } from '#lib/state/preview.svelte.ts';

	// the two sites, looked at in the agent box while the pointer rests on their button
	const { studio, focus } = profile;
	// the first sentence, and the rest, which a phone leaves out (Carlos, 27 Dec 2026)
	const cutAt = profile.about[0].indexOf('. ') + 1;
	const [first, more] = [profile.about[0].slice(0, cutAt), profile.about[0].slice(cutAt)];
	// a click opens the site in a new tab, and the pointer may come back somewhere else
	$effect(() => {
		const hide = () => preview.hide();
		const onvisibility = () => document.hidden && hide();
		addEventListener('blur', hide);
		document.addEventListener('visibilitychange', onvisibility);
		return () => {
			removeEventListener('blur', hide);
			document.removeEventListener('visibilitychange', onvisibility);
			hide();
		};
	});

	// the live sites start loading, out of sight, once the pointer moves over the hero
	// and the page itself has loaded: by the time it reaches a button, past their intros
	let hero = $state<HTMLElement>();
	$effect(() => {
		const el = hero;
		if (!el) return;
		const onmove = (e: PointerEvent) => {
			if (e.pointerType !== 'mouse') return;
			el.removeEventListener('pointermove', onmove);
			preview.warmUp(studio.href, focus.href);
		};
		const arm = () => el.addEventListener('pointermove', onmove);
		if (document.readyState === 'complete') arm();
		else addEventListener('load', arm, { once: true });
		return () => {
			removeEventListener('load', arm);
			el.removeEventListener('pointermove', onmove);
		};
	});

	let h1 = $state<HTMLElement>();
	let row = $state<HTMLElement>();

	// the visitor's own clock, to the second so it reads as alive: their time zone, read after mount
	let time = $state('');
	let zone = $state({ short: '', id: '' });
	$effect(() => {
		const fmt = new Intl.DateTimeFormat('en-GB', {
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
		const id = fmt.resolvedOptions().timeZone;
		const short =
			new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' })
				.formatToParts(new Date())
				.find((p) => p.type === 'timeZoneName')?.value ?? '';
		zone = { short, id: id.replace(/_/g, ' ') };
		// on the second, so the digits turn with the visitor's own clock
		let t: ReturnType<typeof setTimeout>;
		const tick = () => {
			const now = new Date();
			time = fmt.format(now);
			t = setTimeout(tick, 1000 - now.getMilliseconds());
		};
		tick();
		return () => clearTimeout(t);
	});
</script>

<section id="top" class="hero" data-section data-x="Hero" bind:this={hero}>
	<div class="wrap inner">
		<!-- where he is on the left, the visitor's own time on the right, on one line -->
		<div class="pixel status">
			<p class="based">
				<Pixels map={pin} colors={{ k: 'var(--c-ink)', r: 'var(--c-red)' }} size={1} class="pin" />
				<span>{profile.status}</span>
			</p>
			<p class="clock" title={zone.id ? `Your time, ${zone.id}` : 'Your time'}>
				<span class="sr-only">Your time,</span>
				{zone.short}
				<span class="tabular">{time || '--:--:--'}</span>
			</p>
		</div>

		<!--
			the person on the left, the copy-paste for agents on the right: the box runs from
			the top of the name to the bottom of the buttons
		-->
		<div class="cols top">
			<!-- as wide as the name: the paragraph and the two buttons take its width -->
			<div class="person col-span-4 md:col-span-8 lg:col-span-7">
				<div class="intro">
					<HeroName bind:el={h1} />
					<div class="specline">
						<Spec target={h1} kind="font" prefix="h1 · " />
					</div>
					<div class="about" bind:this={row}>
						<!-- the page says it once; agents get the whole about (agents.ts) -->
						<p class="lead">{first}<span class="more">{more}</span></p>
					</div>
					<Redline a={h1} b={row} axis="y" at={0} />
				</div>

				<div class="act">
					<div class="ctas">
						<a
							class="cta"
							href={profile.studio.href}
							target="_blank"
							rel="noopener"
							onpointerenter={(e) => preview.show(e, studio)}
							onpointerleave={() => preview.hide()}
						>
							{profile.studio.label}
							<Pixels map={outArrow} colors={{ k: 'currentColor' }} size={2} /><span
								class="sr-only"
							>
								(opens in a new tab)
							</span>
						</a>
						<a
							class="cta alt"
							href={profile.focus.href}
							target="_blank"
							rel="noopener"
							onpointerenter={(e) => preview.show(e, focus)}
							onpointerleave={() => preview.hide()}
						>
							{profile.focus.label}
							<Pixels map={outArrow} colors={{ k: 'currentColor' }} size={2} /><span
								class="sr-only"
							>
								(opens in a new tab)
							</span>
						</a>
					</div>
				</div>
			</div>

			<div class="side col-span-4 md:col-span-8 lg:col-span-5">
				<AgentBlock />
			</div>
		</div>
	</div>
</section>

<style>
	.hero {
		position: relative;
		padding-block: calc(var(--spacing) * 6) var(--section-pad);
	}
	.inner {
		position: relative;
	}
	/* where he is and the visitor's time: the pixel face at its reading size, a step over
	   the labels' 11 px (Carlos, 29 Dec 2026: it read too small for the first line seen) */
	.status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 4px calc(var(--spacing) * 2);
		color: var(--c-muted);
		font-size: var(--text-pixel-read);
		line-height: var(--text-pixel-read--line-height);
		margin-bottom: calc(var(--spacing) * 6);
	}
	/* the place is never broken: where the two do not fit on one line (a small phone, a
	   long time zone), the clock goes under it, on the right */
	.based {
		display: flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
	}
	.clock {
		margin-left: auto;
		white-space: nowrap;
	}
	.tabular {
		font-variant-numeric: tabular-nums;
	}
	/* the pin's ink edge keeps it seen where red alone is under 3:1 (Blau) */
	.based :global(.pin) {
		display: block;
		flex: none;
		/* three blinks, then it stays lit: nothing on the page blinks for more than 5 s */
		animation: blink 1.6s steps(2, jump-none) 3;
	}
	@keyframes blink {
		50% {
			opacity: 0.25;
		}
	}
	/* stacked: person, buttons, prompt box, shapes */
	.top {
		align-items: start;
	}
	.side {
		margin-top: calc(var(--spacing) * 8);
	}
	@media (max-width: 43.98rem) {
		.side {
			margin-top: calc(var(--spacing) * 5);
		}
	}
	/*
	 * The name sets the width. Everything under it is contained, so it adds nothing to
	 * the block's width and fills it instead: the paragraph wraps at the end of
	 * "design engineer." and the buttons share that same width.
	 */
	.person {
		width: fit-content;
		max-width: 100%;
	}
	/* stacked (a phone, a narrow tablet): the name is narrower than the screen, so the
	   paragraph and the buttons run margin to margin instead, a line or two shorter
	   (Carlos, 26 Dec 2026), and nothing is left empty on the right (27 Dec) */
	@media (max-width: 46.49rem) {
		.person {
			width: auto;
		}
	}
	.specline,
	.about,
	.act {
		contain: inline-size;
	}
	.act {
		container-type: inline-size;
	}
	/*
	 * Side by side: two shared rows, so the right column lines up with the left. From
	 * 744 px, half and half of the eight columns, where the prompt box is first wide
	 * enough for its three tabs (Carlos, 27 Dec 2026: it went under too soon); from
	 * 960 px, seven and five of twelve.
	 */
	@media (min-width: 46.5rem) {
		.person {
			grid-row: 1 / span 2;
			grid-column: 1 / span 4;
			display: grid;
			grid-template-rows: subgrid;
		}
		.intro {
			grid-row: 1;
		}
		.act {
			grid-row: 2;
		}
		.side {
			grid-row: 1 / span 2;
			grid-column: 5 / span 4;
			align-self: stretch;
			display: flex;
			margin-top: 0;
		}
	}
	@media (min-width: 60rem) {
		.person {
			grid-column: 1 / span 7;
		}
		.side {
			grid-column: 8 / span 5;
		}
	}
	.intro {
		position: relative;
	}
	/* under the name, flush right; on the narrowest phones it would run off the left
	   edge, so there it starts at the margin and wraps */
	/* a line of the pixel face is 16 px at any zoom; held to 2u, the gap from the name to
	   the paragraph stays 9u when the page zooms in */
	.specline {
		margin-top: calc(var(--spacing) * 2);
		min-height: calc(var(--spacing) * 2);
		display: flex;
		justify-content: flex-end;
		flex-wrap: wrap;
		min-width: 0;
	}
	@media (max-width: 400px) {
		.specline {
			justify-content: flex-start;
		}
		.specline :global(.spec) {
			white-space: normal;
		}
	}
	.about {
		margin-top: calc(var(--spacing) * 5);
	}

	.about {
		color: var(--c-ink);
	}
	.lead {
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		letter-spacing: var(--text-lead--letter-spacing);
	}
	/* the one call to action on the page: inked, with a hard shadow in the redline color */
	/* two buttons side by side, one width each, as wide as the name together; on a narrow
	   tablet the name is too narrow for two, so they stack, still at its width */
	.ctas {
		display: grid;
		gap: 16px;
		margin-top: calc(var(--spacing) * 3);
	}
	@container (min-width: 22rem) {
		.ctas {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.cta {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 16px 24px;
		min-height: 56px;
		background: var(--c-ink);
		color: var(--c-bg);
		border: 1px solid var(--c-ink);
		font-weight: 700;
		font-size: 1.125rem;
		letter-spacing: -0.01em;
		--drop: 4px;
		box-shadow: var(--drop) var(--drop) 0 var(--c-redline);
	}
	/* the lift steps --drop, not the shadow: a palette change recolors it at once */
	@media (prefers-reduced-motion: no-preference) {
		.cta {
			transition:
				transform 120ms steps(2),
				--drop 120ms steps(2);
		}
	}
	.cta:focus-visible {
		transform: translate(-2px, -2px);
		--drop: 6px;
	}
	@media (hover: hover) {
		.cta:hover {
			transform: translate(-2px, -2px);
			--drop: 6px;
		}
	}
	@media (hover: none) {
		.cta:active {
			transform: translate(2px, 2px);
			--drop: 2px;
		}
	}
	/* the second one: same shape, outlined */
	.cta.alt {
		background: var(--c-bg);
		color: var(--c-ink);
		box-shadow: var(--drop) var(--drop) 0 var(--c-ink);
	}
	/* beside the prompt box, a column too narrow for both labels and their arrows (about
	   1000 px wide): the arrows go, never a label onto two lines, as on a phone */
	@media (min-width: 44rem) {
		.cta {
			white-space: nowrap;
		}
		@container (min-width: 22rem) and (max-width: 26.99rem) {
			.cta {
				justify-content: center;
				padding-inline: 16px;
			}
			.cta :global(svg) {
				display: none;
			}
		}
	}
	/* a phone: lower buttons, still side by side (Carlos, 27 Dec 2026). The arrows go
	   where they would break a label in two, and the label takes the middle */
	@media (max-width: 43.98rem) {
		.more {
			display: none;
		}
		/* so the last word is not left alone on its line */
		.about .lead {
			text-wrap: balance;
		}
		.ctas {
			gap: 12px;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.cta {
			justify-content: center;
			min-height: 48px;
			padding: 12px 8px;
			font-size: 1rem;
			white-space: nowrap;
		}
		.cta :global(svg) {
			display: none;
		}
		@container (min-width: 23rem) {
			.cta {
				justify-content: space-between;
				padding-inline: 16px;
			}
			.cta :global(svg) {
				display: block;
			}
		}
	}
</style>
