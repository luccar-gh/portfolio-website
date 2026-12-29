<script lang="ts">
	import { gliding, MOVED } from '#lib/state/glide.ts';
	import SectionHead from './SectionHead.svelte';
	import { profile } from '#lib/content/profile.ts';
	import { icons } from '#lib/design/icons.ts';
	import Favorites from './Favorites.svelte';
	import Music from './Music.svelte';
	import Flag from './Flag.svelte';

	import { size } from '#lib/design/size.ts';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { download } from '#lib/pixel/sprites.ts';
	// a file that is not in yet comes as href null: the button waits (server/docs.ts)
	type Doc = { label: string; href: string | null; kind: string; kb: number | null };
	let { documents }: { documents: Doc[] } = $props();

	let section = $state<HTMLElement>();

	/*
	 * The machine and the cassette end on a line of the mat (Mat.svelte, a line every 64 px
	 * from the top of the page): the first one at least 160 px under their tops (Carlos,
	 * 29 Dec 2026). Their tops move with everything above them, so measured, again
	 * whenever the page changes size; until then, and under 60rem, the CSS height.
	 */
	const MAT = 64;
	const LEAST = 160;
	let extras = $state<HTMLElement>();
	let tall = $state<number>();
	$effect(() => {
		if (!extras) return;
		const desk = matchMedia('(min-width: 60rem)');
		const measure = () => {
			if (gliding()) return;
			const top = extras?.querySelector('.case')?.getBoundingClientRect().top;
			if (!desk.matches || top === undefined) return (tall = undefined);
			const y =
				top - (document.querySelector('[data-x="Mat"]')?.getBoundingClientRect().top ?? -scrollY);
			// whole pixels: crisp edges, and the machine's reel steps by a whole face
			tall = Math.round(Math.ceil((y + LEAST) / MAT) * MAT - y);
		};
		const ro = new ResizeObserver(measure);
		ro.observe(document.body);
		ro.observe(extras);
		desk.addEventListener('change', measure);
		addEventListener(MOVED, measure);
		return () => {
			ro.disconnect();
			desk.removeEventListener('change', measure);
			removeEventListener(MOVED, measure);
		};
	});
</script>

<section id="talk" class="talk" data-section data-x="Talk" bind:this={section}>
	<div class="wrap">
		<SectionHead n="07" title="Let's talk" {section} />

		<!--
			No chat box: Kai is who you ask, in the chat behind the ruler (Carlos, 29 Dec 2026).
			Two sides here (Carlos, 29 Dec 2026): the human on one, how to reach him (the address,
			the three files, his links) and what he speaks; the extras on the other, the
			favorites machine and the cassette.
		-->
		<div class="cols body">
			<div class="human">
				<p class="lead">Or ask the human.</p>
				<a class="mail" href="mailto:{profile.email}">
					<span>{profile.email.split('@')[0]}@</span><wbr /><span>
						{profile.email.split('@')[1]}
					</span>
				</a>
				<!-- the CV, the portfolio and the cover letter: a download each, or dashed and waiting until the file is in -->
				<!-- #documents: where Work's "more in my portfolio" lands while the PDF is not in -->
				<ul class="docs" id="documents">
					{#each documents as d (d.label)}
						<li>
							{#if d.href && d.kb !== null}
								<a class="doc" href={d.href} download title="{d.label}, {d.kind}, {size(d.kb)}">
									<span class="nm">{d.label}</span>
									<!-- the arrow and the size: one line even in a third of a phone -->
									<span class="foot">
										<span class="ic">
											<Pixels map={download} colors={{ x: 'currentColor' }} size={2} />
										</span>
										<span class="pixel meta">
											<span class="sr-only">{d.kind}, </span>{size(d.kb)}
										</span>
									</span>
								</a>
							{:else}
								<span class="doc waiting">
									<span class="nm">{d.label}</span>
									<span class="foot"><span class="pixel meta">Soon</span></span>
								</span>
							{/if}
						</li>
					{/each}
				</ul>
				<ul class="links">
					{#each profile.links as l (l.href)}
						<li>
							<a href={l.href} target="_blank" rel="noopener" aria-label={l.label} title={l.label}>
								<svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[l.icon]} /></svg>
							</a>
						</li>
					{/each}
				</ul>
				<!-- what he speaks, under his links: one line as wide as the address on a desktop -->
				<div class="langs">
					<h3 class="pixel">Languages I speak</h3>
					<ul>
						{#each profile.languages as l (l.name)}
							<li title="{l.name}, {l.level}">
								<span class="fl"><Flag code={l.flag} height={16} even /></span><span class="ln">
									{l.name}
								</span>
								<span class="pixel lv">{l.level}</span>
							</li>
						{/each}
					</ul>
				</div>
			</div>
			<div class="extras" bind:this={extras} style:--tall={tall ? `${tall}px` : undefined}>
				<!-- an extra for whoever wants to know a bit more -->
				<div class="faves-slot" data-x="Favorites">
					<Favorites />
				</div>
				<!-- on a desktop, beside the machine: his playlist, on a cassette -->
				<div class="music-slot" data-x="Music">
					<Music />
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.talk {
		position: relative;
		padding-block: var(--section-pad);
	}
	/*
	 * Every width reads the human the same way (Carlos, 29 Dec 2026): the address, the files
	 * under it, the links under them as wide as CV and Portfolio, then the languages (a flag
	 * and the level: margin to margin on a phone, as wide as the files on a tablet, as wide
	 * as the address on a desktop).
	 * A phone follows with the machine as long as the files. From a tablet up, two sides:
	 * the human, and beside it the machine over the cassette, or beside each other on a
	 * desktop with room. The page's own width decides the address's size (container talk):
	 * the chat behind the ruler narrows it.
	 */
	.wrap {
		container: talk / inline-size;
	}
	.body > * {
		grid-column: 1 / -1;
		min-width: 0;
	}
	.human {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		/* the files' gap, which the links read to be as wide as two files */
		--gap: calc(var(--spacing) * 2);
	}
	.human > * {
		max-width: 100%;
	}
	.docs {
		align-self: stretch;
		margin-top: calc(var(--spacing) * 3);
	}
	/* under the files, as wide as the first two, CV and Portfolio, as on a desktop: the marks,
	   not their targets, meet that width's two edges. The files are the column's width on a
	   phone, at most 26rem on a tablet */
	@media (max-width: 59.98rem) {
		.links {
			--files: 100%;
			justify-content: space-between;
			width: calc((var(--files) - var(--gap) * 2) * 2 / 3 + var(--gap) + 16px);
		}
	}
	@media (min-width: 44rem) and (max-width: 59.98rem) {
		.links {
			--files: min(100%, 26rem);
		}
		/* the languages as wide as the files over them, as on a desktop: margin to margin is
		   a phone's, and across a tablet's whole column the four drifted apart (Carlos,
		   29 Dec 2026) */
		.langs {
			max-width: min(100%, 26rem);
		}
	}
	.langs,
	.faves-slot {
		margin-top: calc(var(--spacing) * 4);
	}
	/*
	 * Two sides from a tablet up (Carlos, 29 Dec 2026): the human on one, the extras on the
	 * other, both from the same line. It was one column under 1100 px or so, the extras
	 * jumping over the address; the two sides hold on to just short of a phone, a little
	 * tighter instead. Half the grid each on a tablet, the machine over the cassette.
	 */
	@media (min-width: 44rem) {
		.human {
			grid-column: 1 / 5;
			grid-row: 1;
		}
		.extras {
			grid-column: 5 / -1;
			grid-row: 1;
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			row-gap: calc(var(--spacing) * 4);
			align-content: start;
		}
		.faves-slot,
		.music-slot {
			margin-top: 0;
		}
		/* the machine and the cassette one size, always (Carlos, 29 Dec 2026): as wide as
		   their column, as tall as this, or as the mat asks on a desktop (the script) */
		.extras {
			--tall: 142px;
		}
	}
	/*
	 * A desktop: the human is one block as wide as the address (Carlos, 29 Dec 2026). The
	 * address fills five columns (six on a narrow page, the chat open), and the block takes
	 * its width: the three files share it, the four links spread across it. A box with no
	 * width of its own and at least the whole block (width 0, min-width 100%) follows the
	 * block without widening it. The extras keep the six columns on the other side: the
	 * machine over the cassette on a narrow page, side by side with room.
	 */
	@media (min-width: 60rem) {
		.human {
			grid-column: 1 / 7;
			display: grid;
			grid-template-columns: minmax(0, max-content);
			align-content: start;
		}
		.human > :not(.mail) {
			width: 0;
			min-width: 100%;
		}
		/* the files right under the address, the links under them, edge to edge */
		.docs {
			max-width: none;
		}
		/* as wide as the first two files, CV and Portfolio (Carlos, 29 Dec 2026): the marks,
		   not their 48 px targets, meet that width's two edges */
		.human > .links {
			margin-top: calc(var(--spacing) * 4);
			justify-content: space-between;
			min-width: calc((100% - var(--gap) * 2) * 2 / 3 + var(--gap) + 16px);
		}
		/* what he speaks, under the links, across the address's width */
		.human > .langs {
			margin-top: calc(var(--spacing) * 4);
		}
		.extras {
			grid-column: 7 / -1;
			/* the two as tall as each other, 20u until measured onto the mat (the script) */
			--tall: 160px;
		}
	}
	/* a page with room: five columns for the human, one free, six for the machine and the
	   cassette side by side */
	@container talk (min-width: 62rem) {
		.human {
			grid-column: 1 / 6;
		}
		.extras {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: calc(var(--spacing) * 3);
		}
	}
	.lead {
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		color: var(--c-muted);
	}
	/* "Or" answers Kai, who lives on a desktop: a phone and a tablet open with the address */
	@media (max-width: 59.98rem) {
		.lead {
			display: none;
		}
		.mail {
			margin-top: 0;
		}
	}
	.mail {
		display: inline-block;
		margin-top: 8px;
		font-family: var(--font-outside-display);
		font-weight: 760;
		font-size: clamp(1.5rem, calc(var(--cw) * 2.75), 2.75rem);
		line-height: 1.15;
		letter-spacing: -0.02em;
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 0.15em;
		max-width: 100%;
	}
	/*
	 * On a desktop the address is the section's big line, on one line, as large as fills
	 * its columns: about 12.3 em long, so the columns' width over 12.6, a little to spare.
	 * Six columns are 50cqi less 5/12 of the 3u gutter's eleven, five 41.67cqi less 7/12
	 */
	@media (min-width: 60rem) {
		.mail {
			font-size: clamp(1.75rem, calc((50cqi - 0.75rem) / 12.6), 3.5rem);
			text-decoration-thickness: 3px;
		}
	}
	@container talk (min-width: 62rem) {
		.mail {
			font-size: clamp(1.75rem, calc((41.667cqi - 0.875rem) / 12.6), 3.5rem);
		}
	}
	/* the address breaks at the @ if it must, never inside a word */
	.mail span {
		white-space: nowrap;
	}
	@media (hover: hover) {
		.mail:hover {
			text-decoration-thickness: 4px;
		}
	}
	@media (hover: none) {
		.mail:active {
			text-decoration-thickness: 4px;
		}
	}
	.links {
		list-style: none;
		margin-top: calc(var(--spacing) * 3);
		display: flex;
		gap: 8px;
		/* the 40 px targets line up with the text above, not their own padding */
		margin-left: -8px;
	}
	.links a {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		color: var(--c-ink);
	}
	/*
	 * A mark alone answers by itself, no ground under it (Carlos, 29 Dec 2026: a dark
	 * square came up behind Medium): it lifts 2 px, as the files above lift; a finger
	 * presses it 1 px in
	 */
	.links svg {
		width: 24px;
		height: 24px;
		fill: currentColor;
	}
	@media (prefers-reduced-motion: no-preference) {
		.links svg {
			transition: translate 120ms steps(2);
		}
	}
	@media (hover: hover) {
		.links a:hover svg {
			translate: 0 -2px;
		}
	}
	@media (hover: none) {
		.links a:active svg {
			translate: 0 1px;
		}
	}
	/* from a tablet up, his links a size up: 32 px marks on 48 px targets */
	@media (min-width: 44rem) {
		.links a {
			width: 48px;
			height: 48px;
		}
		.links svg {
			width: 32px;
			height: 32px;
		}
	}
	/* the three files side by side, one short tile each: the name, and under it the size
	   and the arrow, or Soon (Carlos, 26 Dec 2026, in place of a column of three rows) */
	.docs {
		list-style: none;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		/* 2u apart, a phone too (Carlos, 27 Dec 2026) */
		gap: var(--gap);
	}
	/* a phone: margin to margin, whatever its width (Carlos, 27 Dec 2026); wider, a third
	   of the column is too long a tile, so the three keep to 26rem. The machine is as long
	   as the files only on a phone, under them; wider, it is the cassette's size, beside */
	@media (min-width: 44rem) {
		.docs {
			max-width: 26rem;
		}
	}
	.docs > li {
		display: grid;
	}
	.doc {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 4px;
		padding: 8px 12px;
		border: 1px solid var(--c-ink);
		background: var(--c-bg);
		color: var(--c-ink);
		text-decoration: none;
		--drop: 3px;
		box-shadow: var(--drop) var(--drop) 0 var(--c-ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.doc {
			transition:
				transform 120ms steps(2),
				--drop 120ms steps(2);
		}
	}
	a.doc:focus-visible {
		transform: translate(-2px, -2px);
		--drop: 5px;
	}
	@media (hover: hover) {
		a.doc:hover {
			transform: translate(-2px, -2px);
			--drop: 5px;
		}
	}
	@media (hover: none) {
		a.doc:active {
			transform: translate(2px, 2px);
			--drop: 1px;
		}
	}
	.doc .nm {
		font-weight: 700;
		font-size: 0.9375rem;
		line-height: 1.25rem;
		letter-spacing: -0.01em;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
	}
	.doc .meta {
		color: var(--c-muted);
	}
	.doc .ic {
		display: grid;
	}
	/* a phone and a tablet's half: the tiles are a third of 300 to 400 px less the gaps, so
	   a little less padding and a name a pixel smaller keep Cover letter on one line */
	@media (max-width: 59.98rem) {
		.doc {
			padding: 8px;
		}
		.doc .nm {
			font-size: 0.875rem;
		}
	}
	/* under 375 px (a 360 or 320 phone) 2u leaves no room for the names: back to 1u; so too
	   on the smallest tablets, where the human has half the grid, with a little less padding */
	@media (max-width: 23.43rem) {
		.human {
			--gap: var(--spacing);
		}
	}
	@media (min-width: 44rem) and (max-width: 47.98rem) {
		.human {
			--gap: var(--spacing);
		}
		.doc {
			padding-inline: 6px;
		}
		/* the four 48 px targets fill CV and Portfolio's width: no gap of their own to add */
		.links {
			gap: 0;
		}
	}
	/* not in yet: dashed like the locked sixth swatch, flat, nothing to press */
	.doc.waiting {
		border-style: dashed;
		border-color: var(--c-muted);
		color: var(--c-muted);
		box-shadow: none;
	}
	.langs h3 {
		color: var(--c-muted);
	}
	/*
	 * What he speaks: one line wherever the four fit, two by two only where they do not
	 * (Carlos, 29 Dec 2026); the name stays for screen readers and in the tooltip. The
	 * levels measure about 14.3 times their size. With room for 24 px flags (176 px of
	 * flags and gaps) the levels run 13 to 16 px; with less, down to a phone's or a small
	 * tablet's half (296 px), the flags are 18 px and the gaps closer (120 px), the levels
	 * 12 to 14 px. Less than that, two by two at full size.
	 */
	.langs {
		container: langs / inline-size;
		/* as wide as the human's column: a size container has no width of its own to give */
		align-self: stretch;
	}
	.langs ul {
		list-style: none;
		margin-top: 12px;
		display: grid;
		grid-template-columns: repeat(2, max-content);
		gap: 8px calc(var(--spacing) * 3);
	}
	.langs li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.ln {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.lv {
		font-family: var(--font-outside);
		font-size: 1rem;
		line-height: 1.5rem;
		letter-spacing: normal;
		text-transform: none;
		/* a step lighter than bold: the flags carry it (Carlos, 29 Dec 2026) */
		font-weight: 500;
		color: var(--c-ink);
	}
	/* the cassette waits for a tablet: a phone keeps to the machine */
	.music-slot {
		display: none;
	}
	@media (min-width: 44rem) {
		.music-slot {
			display: block;
		}
	}
	@container langs (min-width: calc(128px + 10.5rem)) {
		.langs ul {
			display: flex;
			justify-content: space-between;
			column-gap: 8px;
		}
		.langs li {
			gap: 6px;
		}
		.fl :global(svg) {
			width: 18px;
			height: 12px;
		}
		.lv {
			font-size: clamp(0.75rem, calc((100cqi - 128px) / 14.6), 0.875rem);
		}
	}
	@container langs (min-width: calc(184px + 11.75rem)) {
		.langs ul {
			column-gap: calc(var(--spacing) * 2);
		}
		.langs li {
			gap: 8px;
		}
		.fl :global(svg) {
			width: 24px;
			height: 16px;
		}
		.lv {
			font-size: clamp(0.8125rem, calc((100cqi - 184px) / 14.6), 1rem);
		}
	}
</style>
