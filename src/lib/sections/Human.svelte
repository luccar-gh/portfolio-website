<script lang="ts">
	import SectionHead from './SectionHead.svelte';
	import Redline from '#lib/clear/Redline.svelte';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { minus, plus, shape } from '#lib/pixel/sprites.ts';
	import { human } from '#lib/content/human.ts';
	import { manifesto } from '#lib/content/manifesto.ts';
	import { phone } from '#lib/state/phone.svelte.ts';

	let section = $state<HTMLElement>();
	let names = $state<HTMLElement[]>([]);
	let texts = $state<HTMLElement[]>([]);
	let open = $state(false);
	$effect(() => phone.watch());

	/*
	 * A phone swipes the twelve, and it has to be plain that it can (Carlos, 26 Dec
	 * 2026): each one is a card with the next one's edge showing, a count with arrows
	 * sits under them, and the first time the fold opens the row slides a little way
	 * and back.
	 */
	const total = manifesto.theses.length;
	let rail = $state<HTMLOListElement>();
	let at = $state(0);
	let shown = false;
	const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const step = (r: HTMLElement) => {
		const [a, b] = r.children as HTMLCollectionOf<HTMLElement>;
		return b ? b.offsetLeft - a.offsetLeft : r.clientWidth;
	};
	function onRail() {
		if (!rail) return;
		const end = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 2;
		at = end ? total - 1 : Math.round(rail.scrollLeft / step(rail));
	}
	function go(dir: 1 | -1) {
		if (!rail) return;
		const i = Math.min(total - 1, Math.max(0, at + dir));
		rail.scrollTo({ left: i * step(rail), behavior: reduce() ? 'auto' : 'smooth' });
	}
	$effect(() => {
		if (!open || !phone.on || !rail || shown || reduce()) return;
		shown = true;
		const r = rail;
		// snapping would pull a short slide straight back, so it waits until the slide is over
		r.style.scrollSnapType = 'none';
		const t = [
			setTimeout(() => r.scrollTo({ left: 72, behavior: 'smooth' }), 350),
			setTimeout(() => r.scrollTo({ left: 0, behavior: 'smooth' }), 950),
			setTimeout(() => (r.style.scrollSnapType = ''), 1500)
		];
		return () => {
			t.forEach(clearTimeout);
			r.style.scrollSnapType = '';
		};
	});
</script>

<section id="human" class="human" data-section data-x="Human" bind:this={section}>
	<div class="wrap">
		<SectionHead n="03" title={human.title} {section} />

		<div class="cols">
			<p class="statement col-span-4 md:col-span-8 lg:col-span-9 lg:col-start-3">
				{human.statement}
			</p>
		</div>

		<ol class="cols skills">
			{#each human.skills as s, i (s.name)}
				<li class="skill col-span-4 md:col-span-4 lg:col-span-3" data-x="Skill">
					<div class="top">
						<span class="pixel idx">{String(i + 1).padStart(2, '0')}</span>
						<span class="spin">
							<Pixels
								map={shape(s.shape, 10)}
								colors={{ x: `var(--c-${s.color})`, o: 'var(--c-ink)' }}
								size={8}
							/>
						</span>
					</div>
					<h3 class="name" bind:this={names[i]}>{s.name}</h3>
					<p class="text" bind:this={texts[i]}>{s.text}</p>
					{#if i === 0}
						<Redline a={names[0]} b={texts[0]} axis="y" at={1} />
					{/if}
				</li>
			{/each}
		</ol>

		<!-- the longer opinion, folded: there for whoever asks, out of the way for everyone else -->
		<details class="manifesto" data-x="Manifesto" bind:open>
			<summary data-sfx={open ? 'close' : 'open'}>
				<span class="mq">{manifesto.title}</span>
				<span class="mtoggle" aria-hidden="true">
					<Pixels map={open ? minus : plus} colors={{ k: 'currentColor' }} size={3} />
				</span>
			</summary>
			<ol class="cols theses rail" bind:this={rail} onscroll={onRail}>
				{#each manifesto.theses as t (t.n)}
					<li class="col-span-4 md:col-span-4 lg:col-span-4">
						<span class="pixel tn">{t.n}</span>
						<h3 class="th">{t.head}</h3>
						<p class="tt">{t.text}</p>
					</li>
				{/each}
			</ol>
			<div class="swipe" data-x="Swipe">
				<span class="pixel count" aria-hidden="true">
					{String(at + 1).padStart(2, '0')} / {total}
				</span>
				<span class="bar" aria-hidden="true">
					<span class="fill" style:width="{((at + 1) / total) * 100}%"></span>
				</span>
				<button
					class="pxbtn"
					onclick={() => go(-1)}
					aria-label="Previous thesis"
					aria-disabled={at === 0}
					data-sfx="step"
				>
					←
				</button>
				<button
					class="pxbtn"
					onclick={() => go(1)}
					aria-label="Next thesis"
					aria-disabled={at === total - 1}
					data-sfx="step"
				>
					→
				</button>
			</div>
		</details>
	</div>
</section>

<style>
	.spin {
		display: block;
	}
	/* the shape turns like a coin, in steps, once per hover */
	@media (prefers-reduced-motion: no-preference) {
		@media (hover: hover) {
			.skill:hover .spin {
				animation: spin 720ms steps(12) both;
			}
		}
	}
	@keyframes spin {
		to {
			transform: rotateY(360deg);
		}
	}
	.human {
		position: relative;
		padding-block: var(--section-pad);
	}
	.statement {
		font-family: var(--font-outside-display);
		font-size: clamp(1.5rem, 2.6vw, 2.25rem);
		line-height: 1.2;
		letter-spacing: -0.025em;
		/* a statement, not a title: book weight on every screen (Carlos, 26 Dec 2026) */
		font-weight: 400;
		/* the full nine columns: big type, few lines */
		max-width: 48ch;
		text-wrap: pretty;
	}
	.skills {
		margin-top: calc(var(--spacing) * 8);
		row-gap: calc(var(--spacing) * 6);
		list-style: none;
	}
	.skill {
		position: relative;
		padding-top: calc(var(--spacing) * 3);
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		margin-bottom: calc(var(--spacing) * 4);
	}
	.idx {
		color: var(--c-muted);
	}
	.name {
		font-family: var(--font-outside-display);
		font-weight: 780;
		font-size: var(--text-h3);
		line-height: var(--text-h3--line-height);
		letter-spacing: var(--text-h3--letter-spacing);
	}
	.text {
		margin-top: calc(var(--spacing) * 2);
		color: var(--c-muted);
		max-width: 34ch;
	}
	.manifesto {
		margin-top: calc(var(--spacing) * 8);
	}
	.manifesto > summary {
		list-style: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 16px;
		border: 1px solid var(--c-ink);
		background: var(--c-bg);
		box-shadow: 4px 4px 0 var(--c-ink);
	}
	.manifesto > summary::-webkit-details-marker {
		display: none;
	}
	@media (hover: hover) {
		.manifesto > summary:hover {
			background: var(--c-ink);
			color: var(--c-bg);
		}
	}
	@media (hover: none) {
		.manifesto > summary:active {
			background: var(--c-ink);
			color: var(--c-bg);
		}
	}
	.mq {
		flex: 1;
		font-family: var(--font-outside-display);
		font-weight: 760;
		font-size: clamp(1.25rem, 2.2vw, 1.75rem);
		line-height: 1.15;
		letter-spacing: -0.03em;
	}
	/* a drawn plus and minus, 24 px: a glyph at this size sat low and read small */
	.mtoggle :global(svg) {
		display: block;
	}
	.theses {
		list-style: none;
		margin-top: calc(var(--spacing) * 6);
		row-gap: calc(var(--spacing) * 5);
	}
	.tn {
		color: var(--c-muted);
	}
	.th {
		margin-top: 8px;
		font-family: var(--font-outside-display);
		font-weight: 760;
		font-size: 1.375rem;
		line-height: 1.2;
		letter-spacing: -0.025em;
		text-wrap: balance;
	}
	.tt {
		margin-top: 8px;
		color: var(--c-muted);
		max-width: 38ch;
	}
	.swipe {
		display: none;
	}
	/*
	 * A phone: the four are only their names, two by two, each with its shape, and
	 * nothing to swipe (Carlos, 26 Dec 2026); the sentences wait for a wider screen. The
	 * twelve, folded, still run sideways (.rail), a card and a bit at a time.
	 */
	@media (max-width: 43.98rem) {
		/* a step lighter at this size: at 520 it read as a second title (Carlos, 26 Dec 2026) */
		.statement {
			letter-spacing: -0.015em;
		}
		/* no boxes, a size up (Carlos, 26 Dec 2026): the shape and the name are enough */
		.skills {
			margin-top: calc(var(--spacing) * 4);
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: calc(var(--spacing) * 3) calc(var(--spacing) * 2);
		}
		.skill {
			grid-column: auto;
			display: flex;
			align-items: center;
			gap: 12px;
			padding: 0;
		}
		.top {
			flex: none;
			margin: 0;
		}
		.idx,
		.text {
			display: none;
		}
		.spin :global(svg) {
			display: block;
			width: 32px;
			height: 32px;
		}
		.name {
			font-size: 1.375rem;
			line-height: 2rem;
		}
		.theses {
			align-items: stretch;
		}
		/* cards, so the next one's edge plainly shows at the right */
		.theses > li {
			flex-basis: 78%;
			padding: calc(var(--spacing) * 2);
			border: 1px solid var(--c-ink);
			background: var(--c-surface);
		}
		.swipe {
			display: flex;
			align-items: center;
			gap: 8px;
			margin-top: calc(var(--spacing) * 2);
		}
		.count {
			min-width: 7ch;
		}
		/* how far along the twelve, a step per card */
		.bar {
			flex: 1;
			height: 8px;
			margin-right: 8px;
			border: 1px solid var(--c-ink);
		}
		.fill {
			display: block;
			height: 100%;
			background: var(--c-ink);
		}
		.theses {
			margin-top: calc(var(--spacing) * 4);
		}
	}
	/* the narrowest phones: Judgment still fits its half */
	@media (max-width: 23.4rem) {
		.skill {
			gap: 8px;
		}
		.spin :global(svg) {
			width: 24px;
			height: 24px;
		}
		.name {
			font-size: 1.125rem;
		}
	}
</style>
