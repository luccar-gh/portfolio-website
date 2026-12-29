<script lang="ts">
	import { hasWebGL } from '#lib/three/gl.ts';
	import type { Component } from 'svelte';
	import SectionHead from './SectionHead.svelte';
	import Notes from './Notes.svelte';
	import Stamp from './Stamp.svelte';
	import ink from '#lib/data/ink.json';
	import Flag, { hasFlag } from './Flag.svelte';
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
	 * Under a finger, on a phone or a tablet, the row drifts as the belt does, but it is
	 * not a scroller: a finger taps a stamp or hurries the row, and can never drag it (Carlos, 27 Dec
	 * 2026). One animation of the browser's own carries it, from the first stamp to the
	 * start of the second copy, which looks the same, and round again. No script runs per
	 * frame: the belt there was placed by script while the phone scrolled it too, and it
	 * blinked out, came back and raced.
	 */
	let touch = $state(false);
	$effect(() => {
		const mq = matchMedia('(pointer: coarse), (max-width: 43.98rem)');
		const read = () => (touch = mq.matches);
		read();
		mq.addEventListener('change', read);
		return () => mq.removeEventListener('change', read);
	});
	let track = $state<HTMLElement>();
	let drift = $state.raw<Animation>();
	let inside = $state(false);
	/** px per second, as the belt */
	const SPEED = 22;
	/** the second copy only has to fill the widest tablet: this many stamps do */
	const TAIL = 16;
	/** it starts this many rounds in, so it can be pushed backwards and never meet its start */
	const ROUNDS = 20;
	/** where the row was, as a share of the round, so a turned phone carries on from there */
	let share = 0;
	/** how far round it is, 0 to 1 */
	const lap = (a: Animation) => a.effect?.getComputedTiming().progress ?? 0;
	$effect(() => {
		// the stamps change size with the phone layout
		void phone.on;
		const [head, tail] = track?.children ?? [];
		if (!track || !tail) return;
		const round = tail.getBoundingClientRect().left - head.getBoundingClientRect().left;
		const duration = (round / SPEED) * 1000;
		const anim = track.animate(
			{ transform: ['translateX(0)', `translateX(${-round}px)`] },
			{ duration, iterations: Infinity }
		);
		anim.pause();
		anim.currentTime = (ROUNDS + share) * duration;
		drift = anim;
		return () => {
			share = lap(anim);
			anim.cancel();
			drift = undefined;
		};
	});
	/** put stamp n (0 to 32, parts too) at the left edge */
	const seek = (a: Animation, n: number) => {
		const items = ordered.length;
		const { duration } = a.effect!.getComputedTiming();
		a.currentTime = (ROUNDS + (((n % items) + items) % items) / items) * Number(duration);
	};
	const rolling = $derived(belt.running && !focus && !inside);
	$effect(() => {
		if (rolling) return drift?.play();
		calm();
		drift?.pause();
	});

	/*
	 * A swipe hurries the row, as a wheel or a drag does the belt, but never holds it: the
	 * row does not follow the finger, it only runs faster on its own line for a moment, the
	 * way the finger went, and slows down in steps (Carlos, 27 Dec 2026). Only the speed of
	 * the animation changes, so nothing can be left out of place.
	 */
	const PUSH = [5, 12, 24]; // times its own speed: a slow, a quick and a hard swipe
	const COAST = 320; // ms at each speed on the way down
	let pushed = 0; // 0 none, else the step of PUSH it is on, from 1; below 0, backwards
	let coasting: ReturnType<typeof setTimeout> | undefined;
	function calm() {
		clearTimeout(coasting);
		pushed = 0;
		drift?.updatePlaybackRate(1);
	}
	function run(step: number) {
		clearTimeout(coasting);
		if (!step) return calm();
		if (step !== pushed) drift?.updatePlaybackRate(Math.sign(step) * PUSH[Math.abs(step) - 1]);
		pushed = step;
		coasting = setTimeout(() => run(step - Math.sign(step)), COAST);
	}
	let grip: { id: number; x: number; from: number; t: number } | null = null;
	let swiped = false;
	const swipes = {
		onpointerdown: (e: PointerEvent) => {
			swiped = false;
			grip = { id: e.pointerId, x: e.clientX, from: e.clientX, t: e.timeStamp };
		},
		onpointermove: (e: PointerEvent) => {
			if (!grip || e.pointerId !== grip.id) return;
			if (Math.abs(e.clientX - grip.from) > 12) swiped = true;
			const dt = e.timeStamp - grip.t;
			// measured over a few moves, so one uneven sample is not a hard swipe
			if (!swiped || dt < 30) return;
			const v = ((grip.x - e.clientX) / dt) * 1000;
			grip.x = e.clientX;
			grip.t = e.timeStamp;
			if (!rolling || Math.abs(v) < 60) return;
			const step = Math.sign(v) * (Math.abs(v) < 400 ? 1 : Math.abs(v) < 1100 ? 2 : 3);
			// the same way, a slower stretch of the swipe does not brake it
			run(step * pushed > 0 && Math.abs(pushed) > Math.abs(step) ? pushed : step);
		},
		onpointerup: () => (grip = null),
		onpointercancel: () => (grip = null),
		// the end of a swipe takes no stamp
		onclickcapture: (e: MouseEvent) => {
			if (!swiped) return;
			swiped = false;
			e.preventDefault();
			e.stopPropagation();
		}
	};
	$effect(() => () => clearTimeout(coasting));

	let easing = 0;
	/** one stamp along: the belt nudges itself, the row is eased there */
	const turn = (dir: 1 | -1) => {
		if (!touch) return belt.nudge(dir);
		const a = drift;
		if (!a) return;
		cancelAnimationFrame(easing);
		const from = lap(a) * ordered.length;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return seek(a, from + dir);
		const start = performance.now();
		const step = (now: number) => {
			if (a !== drift) return;
			const t = Math.min(1, Math.max(0, now - start) / 280);
			seek(a, from + dir * (1 - (1 - t) ** 3));
			if (t < 1) easing = requestAnimationFrame(step);
		};
		easing = requestAnimationFrame(step);
	};
	/** a keyboard on a tablet: the row waits and shows the stamp in focus */
	function onfocusin(e: FocusEvent, i: number) {
		if (!(e.target as Element).matches(':focus-visible')) return;
		inside = true;
		if (drift) seek(drift, i);
	}

	// the key counts its own shapes from the data
	const of = (k: Place['kind']) => travel.places.filter((p) => p.kind === k);
	const based = of('based')[0];
	const row = (label: string, p: Place | undefined) =>
		p && { label, value: p.code, name: p.name, note: [p.where, p.name].filter(Boolean).join(', ') };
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
									<dd class="n">
										{#if 'name' in t && hasFlag(t.value)}
											<!-- a phone shows the flag, wider the letters -->
											<span class="letters">{t.value}</span>
											<span class="printed">
												<Flag code={t.value} height={24} /><span class="sr-only">{t.name}</span>
											</span>
										{:else}{t.value}{/if}
									</dd>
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
								aria-label="Previous stamp"
								data-sfx="step"
							>
								←
							</button>
							<button
								class="pxbtn turn"
								onclick={() => turn(1)}
								aria-label="Next stamp"
								data-sfx="step"
							>
								→
							</button>
							<button
								class="pxbtn turn"
								onclick={() => (belt.running = !belt.running)}
								data-sfx={belt.running ? 'off' : 'on'}
							>
								{belt.running ? 'Pause' : 'Play'}
							</button>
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
				<div id="stamps" style:--ink="url({ink.tile})">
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
						<div class="hand bleed" data-no-pencil role="group" aria-label="Stamps" {...swipes}>
							<div class="track" bind:this={track}>
								<!-- the row, then its start again; only the first is read out -->
								{#each [ordered, ordered.slice(0, TAIL)] as copy, c (c)}
									<div class="copy" aria-hidden={c === 1 || undefined} {@attach c === 1 && untab}>
										{#each copy as p, i (p.id)}
											<div
												class={['slot', { on: focus === p.id }]}
												style:z-index={c * ordered.length + i + 1}
												onfocusin={(e) => onfocusin(e, i)}
												onfocusout={() => (inside = false)}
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
					{:else}
						<!-- shingled like a stockbook row: each stamp overlaps the last -->
						<div
							class={['strip', 'bleed', { grabbing: belt.grabbing }]}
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
	.printed {
		display: none;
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
	/* the row under a finger: clipped, not a scroller, so there is nothing to drag */
	.hand {
		overflow: hidden;
		overflow: clip;
		touch-action: pan-y;
		padding: calc(var(--spacing) * 3) 8px;
		isolation: isolate;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	.hand .track {
		will-change: transform;
	}
	/* the next stamp covers the last 32 px: the words wrap before it */
	.track :global(:is(.name, .meta)) {
		max-width: calc(100% - 17px);
	}
	/* the next stamp covers the right 32 px: strike the postmark where it shows */
	.track :global(.postmark) {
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
	 * smaller and drift by edge to edge, and the album goes.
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
		.who,
		.letters {
			display: none;
		}
		/* where he is based, from and rooted: the flag, not two letters (Carlos, 27 Dec 2026),
		   standing on the line the figures stand on */
		.printed {
			display: flex;
			align-items: center;
			height: 28px;
		}
		.stampbar {
			margin-top: calc(var(--spacing) * 4);
		}
		.ctl > :not(.turn) {
			display: none;
		}
		/* smaller stamps, so a screen holds more of them: four and a bit (Carlos, 26 Dec 2026) */
		.hand {
			--stamp-k: 0.72;
			margin-inline: calc(var(--margin) * -1);
			padding-inline: var(--margin);
		}
		.slot + .slot,
		.copy + .copy {
			margin-left: calc(-32px * 0.72);
		}
	}
</style>
