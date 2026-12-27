<script lang="ts">
	import { hasWebGL } from '#lib/three/gl.ts';
	import type { Component } from 'svelte';
	import SectionHead from './SectionHead.svelte';
	import Notes from './Notes.svelte';
	import Stamp from './Stamp.svelte';
	import { Belt, untab } from '#lib/state/belt.svelte.ts';
	import { phone } from '#lib/state/phone.svelte.ts';
	import {
		placeStatus,
		placesByContinent,
		travel,
		visitsAbroad,
		type Place
	} from '#lib/content/offscreen.ts';

	let section = $state<HTMLElement>();
	let stage = $state<HTMLElement>();
	let Globe = $state<Component<{
		places: Place[];
		focus: string | null;
		active: boolean;
	}> | null>(null);
	let active = $state(false);
	let failed = $state(false);
	let focus = $state<string | null>(null);

	const album = placesByContinent();
	const ordered = album.flatMap((g) => g.places);
	/** stable per place, so a stamp keeps its tilt while the belt turns */
	const place = new Map(ordered.map((p, i) => [p.id, i]));
	let albumOpen = $state(false);
	// a phone has the belt only: the album added little there (Carlos, 26 Dec 2026)
	$effect(() => phone.watch());
	const showAlbum = $derived(albumOpen && !phone.on);
	const select = (id: string) => (focus = focus === id ? null : id);

	/* the belt: an endless row of stamps (see belt.svelte.ts); it holds still on a selected stamp */
	const SLOT = 136 - 32; // stamp width minus the shingle overlap
	const belt = new Belt({
		slot: SLOT,
		items: ordered.length,
		hold: () => !!focus
	});

	/*
	 * Under a finger, on a phone or a tablet, there is no belt: the stamps are one plain
	 * row, each printed once, that the browser itself scrolls sideways (Carlos, 27 Dec
	 * 2026). No script moves it: the belt there was 96 stamps placed on every frame while
	 * the phone scrolled them too, and they blinked out, came back and raced.
	 */
	let touch = $state(false);
	$effect(() => {
		const mq = matchMedia('(pointer: coarse), (max-width: 43.98rem)');
		const read = () => (touch = mq.matches);
		read();
		mq.addEventListener('change', read);
		return () => mq.removeEventListener('change', read);
	});
	let hand = $state<HTMLElement>();
	const turn = (dir: 1 | -1) => {
		if (!touch) return belt.nudge(dir);
		const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		// most of a screen at a time, so the last stamp seen stays in sight
		hand?.scrollBy({
			left: dir * (hand.clientWidth - SLOT),
			behavior: smooth ? 'smooth' : 'instant'
		});
	};

	// the key counts its own shapes from the data
	const of = (k: Place['kind']) => travel.places.filter((p) => p.kind === k);
	const based = of('based')[0];
	const row = (label: string, p: Place | undefined) =>
		p && { label, value: p.code, note: [p.where, p.name].filter(Boolean).join(', ') };
	const lived = of('lived');
	// the tally: big value + note, Swiss index style
	const tally = [
		row('Based in', based),
		row('From', of('from')[0]),
		row('Roots', of('roots')[0]),
		{ label: 'Lived in', value: lived.length, note: lived.map((p) => p.name).join(', ') },
		{ label: 'Countries', value: travel.places.length, note: `On ${album.length} continents` },
		{
			label: 'Trips',
			value: travel.trips ?? visitsAbroad(),
			note: travel.trips ? 'International' : 'Abroad, counted per country'
		}
	].filter((r) => !!r);
	const focused = $derived(travel.places.find((p) => p.id === focus));
	$effect(() => {
		if (!stage) return;
		// the globe draws only while on screen; it loads a little before
		const near = new IntersectionObserver(
			async ([e]) => {
				if (!e.isIntersecting || Globe || failed) return;
				near.disconnect();
				if (!hasWebGL()) {
					failed = true;
					return;
				}
				{
					try {
						Globe = (await import('#lib/three/Globe.svelte')).default;
					} catch {
						failed = true;
					}
				}
			},
			{ rootMargin: '400px' }
		);
		const io = new IntersectionObserver(([e]) => (active = e.isIntersecting));
		near.observe(stage);
		io.observe(stage);
		return () => {
			near.disconnect();
			io.disconnect();
		};
	});
</script>

<section id="offscreen" class="off" data-section data-x="Offscreen" bind:this={section}>
	<div class="wrap">
		<SectionHead n="05" title="What I do off-screen" {section} />

		<div class="cols grid">
			<!-- the hobbies: post-its to move around -->
			<div class="col-span-4 md:col-span-8 lg:col-span-12">
				<Notes />
			</div>

			<article class="places col-span-4 block md:col-span-8 lg:col-span-12" data-x="Countries">
				<header class="bh">
					<h3 class="subhead">{travel.title}</h3>
				</header>
				<div class="cols inner">
					<div class="col-span-4 md:col-span-4 lg:col-span-6">
						<div class="globe" bind:this={stage}>
							{#if Globe && !failed}
								<Globe places={travel.places} {focus} {active} />
							{:else}
								<p class="pixel fallback">
									{failed ? 'The globe needs WebGL.' : 'Loading the globe…'}
								</p>
							{/if}
						</div>
						<p class="pixel caption" aria-live="polite">
							{#if focused}
								{focused.code} · {focused.name} · {placeStatus(focused)}
								<button class="link" onclick={() => (focus = null)}>let it spin</button>
							{/if}
						</p>
					</div>
					<div class="col-span-4 md:col-span-4 lg:col-span-6">
						<p class="bt lead">{travel.text}</p>
						<dl class="tally">
							{#each tally as t (t.label)}
								<div class="row">
									<dt class="pixel">{t.label}</dt>
									<dd class="n">{t.value}</dd>
									<dd class="who">{t.note}</dd>
								</div>
							{/each}
						</dl>
					</div>
				</div>
				<div class="stampbar">
					<h4 class="pixel">Stamps <span class="muted">{ordered.length}</span></h4>
					<div class="ctl">
						{#if !showAlbum}
							<button
								class="pxbtn turn"
								onclick={() => turn(-1)}
								aria-label={touch ? 'Previous stamps' : 'Previous stamp'}
								data-sfx="step"
							>
								←
							</button>
							<button
								class="pxbtn turn"
								onclick={() => turn(1)}
								aria-label={touch ? 'Next stamps' : 'Next stamp'}
								data-sfx="step"
							>
								→
							</button>
							{#if !touch}
								<button
									class="pxbtn turn"
									onclick={() => (belt.running = !belt.running)}
									data-sfx={belt.running ? 'off' : 'on'}
								>
									{belt.running ? 'Pause' : 'Play'}
								</button>
							{/if}
						{/if}
						<button
							class="pxbtn"
							aria-expanded={albumOpen}
							aria-controls="stamps"
							onclick={() => (albumOpen = !albumOpen)}
							data-sfx={albumOpen ? 'close' : 'open'}
						>
							{albumOpen ? 'Close the album' : 'Open the album'}
						</button>
					</div>
				</div>
				<div id="stamps">
					{#if showAlbum}
						<div class="album">
							{#each album as g (g.continent)}
								<section class="sheet" aria-label={g.continent}>
									<h4 class="pixel sheet-h">
										<span>{g.continent}</span><span class="muted">{g.places.length}</span>
									</h4>
									<div class="stamps">
										{#each g.places as p (p.id)}
											<Stamp
												place={p}
												index={place.get(p.id) ?? 0}
												active={focus === p.id}
												onselect={() => select(p.id)}
											/>
										{/each}
									</div>
								</section>
							{/each}
						</div>
					{:else if touch}
						<div class="hand" role="group" aria-label="Stamps" bind:this={hand}>
							{#each ordered as p, i (p.id)}
								<div class={['slot', { on: focus === p.id }]} style:z-index={i + 1}>
									<Stamp
										place={p}
										index={place.get(p.id) ?? 0}
										active={focus === p.id}
										onselect={() => select(p.id)}
									/>
								</div>
							{/each}
						</div>
					{:else}
						<!-- shingled like a stockbook row: each stamp overlaps the last -->
						<div
							class={['strip', { grabbing: belt.grabbing }]}
							data-no-pencil
							role="group"
							aria-label="Stamps"
							bind:this={belt.el}
							{...belt.handlers}
						>
							<div class="track">
								<!-- the same row, printed again on both sides; only the middle one is read out -->
								{#each belt.copies as c (c)}
									<div class="copy" aria-hidden={c !== 1 || undefined} {@attach c !== 1 && untab}>
										{#each ordered as p, i (p.id)}
											<div
												class={['slot', { on: focus === p.id }]}
												style:z-index={c * ordered.length + i + 1}
											>
												<Stamp
													place={p}
													index={place.get(p.id) ?? 0}
													active={focus === p.id}
													onselect={() => select(p.id)}
												/>
											</div>
										{/each}
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			</article>
		</div>
	</div>
</section>

<style>
	.off {
		position: relative;
		padding-block: var(--section-pad);
	}
	.grid {
		row-gap: calc(var(--spacing) * 10);
	}
	.block {
		min-width: 0;
	}
	.bh {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px 16px;
		padding-bottom: 8px;
		margin-bottom: calc(var(--spacing) * 3);
	}
	.muted {
		color: var(--c-muted);
	}
	.bt {
		margin-top: calc(var(--spacing) * 3);
		color: var(--c-muted);
		max-width: 46ch;
	}
	.bt.lead {
		margin-top: 0;
		color: var(--c-ink);
	}
	/* printed objects: fixed ink and cream stock, like the stamps; the mat stops at their edge */
	.block .bt {
		margin-top: 8px;
	}
	.inner {
		row-gap: calc(var(--spacing) * 4);
	}
	.globe {
		position: relative;
		aspect-ratio: 1;
		max-height: 560px;
		cursor: grab;
		touch-action: pan-y;
	}
	.globe:active {
		cursor: grabbing;
	}
	/* a status, said as a sentence: as written, like the car's "Loading bricks…" */
	.fallback {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--c-muted);
		text-transform: none;
	}
	.caption {
		margin-top: calc(var(--spacing) * 2);
		color: var(--c-muted);
		text-transform: none;
		min-height: 16px;
	}
	.caption .link {
		margin-left: 8px;
	}
	.tally {
		margin-top: calc(var(--spacing) * 4);
	}
	.row {
		display: grid;
		grid-template-columns: calc(var(--spacing) * 12) calc(var(--spacing) * 7) 1fr;
		align-items: baseline;
		gap: calc(var(--spacing) * 2);
		padding-block: calc(var(--spacing) * 1.5);
	}
	.row dt {
		color: var(--c-muted);
	}
	.n {
		font-weight: 780;
		font-size: 1.75rem;
		line-height: 1;
		letter-spacing: -0.03em;
		font-variant-numeric: tabular-nums;
	}
	.who {
		color: var(--c-muted);
	}
	.stampbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: calc(var(--spacing) * 2);
		margin-top: calc(var(--spacing) * 6);
	}
	.ctl {
		display: flex;
		gap: 8px;
	}
	.track,
	.copy {
		display: flex;
		width: max-content;
	}
	.copy + .copy {
		margin-left: -32px;
	}
	.strip {
		overflow-x: auto;
		overscroll-behavior-x: contain;
		padding: calc(var(--spacing) * 3) 8px calc(var(--spacing) * 3);
		/* endless, so a scrollbar would only lie about where the ends are */
		scrollbar-width: none;
		cursor: grab;
		/* hard edges on both ends: stamps come in and go out, no fade */
		/* the stamps' overlap order stays inside the belt, under a post-it put on it */
		isolation: isolate;
	}
	.strip::-webkit-scrollbar {
		display: none;
	}
	.strip.grabbing {
		cursor: grabbing;
		user-select: none;
	}
	.slot {
		position: relative;
		flex: none;
	}
	.slot + .slot {
		margin-left: -32px;
	}
	/* the row a finger scrolls: the browser's own scrolling, with its ends */
	.hand {
		display: flex;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
		padding: calc(var(--spacing) * 3) 8px;
		isolation: isolate;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	.hand::-webkit-scrollbar {
		display: none;
	}
	/* the next stamp covers the last 32 px: the words wrap before it */
	:is(.track, .hand) :global(:is(.name, .meta)) {
		max-width: calc(100% - 17px);
	}
	/* the next stamp covers the right 32 px: strike the postmark where it shows */
	:is(.track, .hand) :global(.postmark) {
		right: calc(var(--pm-x) + 34px);
	}
	.slot:focus-within,
	.slot.on {
		z-index: 100 !important;
	}
	/* a finger leaves its hover behind on the last thing it tapped */
	@media (hover: hover) {
		.slot:hover {
			z-index: 100 !important;
		}
	}
	/* sheets sit side by side when they fit: small continents share a row */
	.album {
		display: flex;
		flex-wrap: wrap;
		gap: calc(var(--spacing) * 6);
		margin-top: calc(var(--spacing) * 3);
		isolation: isolate;
	}
	.sheet {
		flex: 0 1 auto;
		min-width: 0;
	}
	.sheet-h {
		display: flex;
		justify-content: space-between;
		padding-bottom: 8px;
	}
	.stamps {
		display: flex;
		flex-wrap: wrap;
		gap: calc(var(--spacing) * 3);
		padding-top: calc(var(--spacing) * 3);
	}

	/*
	 * A phone: the short version. The tally is six small figures in two rows (the notes
	 * wait for a wider screen), the sentence above it goes, and the stamps are
	 * smaller, swiped edge to edge, so the arrows and the album go too.
	 */
	@media (max-width: 43.98rem) {
		.grid {
			row-gap: calc(var(--spacing) * 6);
		}
		.bt.lead {
			display: none;
		}
		/* margin to margin (Carlos, 27 Dec 2026): each column as wide as its widest figure,
		   the first on the left margin, the last ending on the right one */
		.tally {
			margin-top: 0;
			display: grid;
			grid-template-columns: repeat(3, auto);
			justify-content: space-between;
			gap: calc(var(--spacing) * 3) calc(var(--spacing) * 2);
		}
		.row {
			display: flex;
			flex-direction: column-reverse;
			justify-content: flex-end;
			gap: 4px;
			padding-block: 0;
		}
		.who {
			display: none;
		}
		.stampbar {
			margin-top: calc(var(--spacing) * 4);
		}
		.ctl {
			display: none;
		}
		/* smaller stamps, so a screen holds more of them: four and a bit (Carlos, 26 Dec 2026) */
		.hand {
			--stamp-k: 0.72;
			margin-inline: calc(var(--spacing) * -3);
			padding-inline: calc(var(--spacing) * 3);
		}
		.slot + .slot {
			margin-left: calc(-32px * 0.72);
		}
	}
</style>
