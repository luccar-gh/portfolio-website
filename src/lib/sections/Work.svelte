<script lang="ts">
	import SectionHead from './SectionHead.svelte';
	import Spec from '#lib/clear/Spec.svelte';
	import School from './School.svelte';
	import {
		capabilities,
		education,
		experience,
		isCurrent,
		projects,
		shownYears,
		volunteering,
		type Entry
	} from '#lib/content/work.ts';
	import { cover, PRIMARIES } from '#lib/design/cover.ts';
	import { printedOn } from '#lib/design/palettes.ts';
	import { Belt, untab } from '#lib/state/belt.svelte.ts';
	import { phone } from '#lib/state/phone.svelte.ts';
	import { size } from '#lib/design/size.ts';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { download } from '#lib/pixel/sprites.ts';

	// the portfolio's slot from the build (server/docs.ts): href null until its PDF is in
	type Doc = { label: string; href: string | null; kind: string; kb: number | null };
	let { portfolio }: { portfolio?: Doc } = $props();

	let section = $state<HTMLElement>();
	let firstRow = $state<HTMLElement>();
	let pastOpen = $state(false);

	/*
	 * A phone shows one part of the section at a time, picked from a row of tabs under the
	 * title (Carlos, 26 Dec 2026: five blocks in a row were two screens of scrolling).
	 * Wider screens show all of it and no tabs. The schools and the patches are one part,
	 * as they share a row on a desktop.
	 */
	const PARTS = [
		{ id: 'worked', label: 'Worked' },
		{ id: 'studied', label: 'Studied' },
		{ id: 'made', label: 'Made' },
		{ id: 'cando', label: 'Can do' }
	] as const;
	type Part = (typeof PARTS)[number]['id'];
	let part = $state<Part>('worked');
	const partEls: HTMLButtonElement[] = [];
	$effect(() => phone.watch());

	function onPartKey(e: KeyboardEvent) {
		if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
		e.preventDefault();
		const i = PARTS.findIndex((p) => p.id === part);
		const next = (i + (e.key === 'ArrowRight' ? 1 : PARTS.length - 1)) % PARTS.length;
		part = PARTS[next].id;
		partEls[next]?.focus();
	}
	/** a part's box: a tab panel on a phone, a plain block wider */
	const panel = (id: Part) => ({
		id: `part-${id}`,
		role: phone.on ? 'tabpanel' : undefined,
		'aria-labelledby': phone.on ? `part-tab-${id}` : undefined
	});

	// the index shows where I am now; where I was is one click away
	const current = experience.filter(isCurrent);
	const past = experience.filter((e) => !isCurrent(e));

	/*
	 * Four textures, so the section does not read as one long table:
	 * an index (experience), marks and objects (education as the schools' classic
	 * logos, volunteering as sew-on patches), a belt of case files (projects), and big
	 * type (capabilities). Languages are in the colophon.
	 */

	// patches are printed objects: fixed --obj-* colors, an overlocked ink edge so
	// they still read on a background of their own color. The color comes with the
	// place (work.ts); the thread is what is printed on that stock (printedOn).

	// each case file gets a Bauhaus primary, and its code and title whichever of ink or
	// paper reads better on it, in this palette (design/cover.ts)
	const covers = $derived(projects.map((_, i) => cover(i)));

	// the projects run on an endless belt, like the stamps; a mouse resting on one stops it
	const CARD = 280;
	const GAP = 24;
	const belt = new Belt({ slot: CARD + GAP, items: projects.length, stopOnHover: true });

	// "2026 –" (still going) reads "since 2026" after a role
	const since = (years: string) => years.replace(/^(\d{4}) –$/, 'since $1');

	const items = (s: string) => s.replace(/\.$/, '').split(', ');
</script>

<section id="work" class="work" data-section data-x="Work" bind:this={section}>
	<div class="wrap">
		<SectionHead n="04" title="What I've done so far" {section} />

		<!-- a phone: one part at a time, picked here; wider screens show all four and no tabs -->
		<div
			class="parts"
			role="tablist"
			aria-label="Parts of this section"
			tabindex="-1"
			onkeydown={onPartKey}
			data-x="Parts"
		>
			{#each PARTS as p, i (p.id)}
				<button
					bind:this={partEls[i]}
					role="tab"
					id="part-tab-{p.id}"
					aria-selected={part === p.id}
					aria-controls="part-{p.id}"
					tabindex={part === p.id ? 0 : -1}
					class="tab pixel"
					data-sfx="step"
					onclick={() => (part = p.id)}
				>
					{p.label}
				</button>
			{/each}
		</div>

		<!-- 1 · the index -->
		<div class={['part', { off: part !== 'worked' }]} {...panel('worked')}>
			<div class="index" data-x="IndexTable">
				<h3 class="subhead lhead dup">Where I've worked</h3>
				<!-- the years, then the companies -->
				<div class="cols thead pixel" aria-hidden="true">
					<span class="col-span-1 md:col-span-2 lg:col-span-2">Years</span>
					<span class="col-span-3 md:col-span-4 lg:col-span-7">Company</span>
					<span class="hidden text-right md:col-span-2 md:block lg:col-span-3">Role</span>
				</div>
				{#snippet row(r: Entry, first = false)}
					<div class="cols row" {@attach first && ((el) => void (firstRow = el))}>
						<span class="pixel years col-span-1 md:col-span-2 lg:col-span-2">
							{shownYears(r.years)}
						</span>
						<div class="col-span-3 md:col-span-4 lg:col-span-7">
							<h4 class="nm">
								{#if r.href}<a href={r.href} class="link" rel="noopener" target="_blank">
										{r.name}<span class="sr-only"> (opens in a new tab)</span>
									</a>{:else}{r.name}{/if}
								<span class="role-sm"><span class="sr-only">, </span>{r.role}</span>
							</h4>
							{#if r.text}<p class="tx">{r.text}</p>{/if}
						</div>
						<span class="role hidden md:col-span-2 md:block lg:col-span-3">{r.role}</span>
					</div>
				{/snippet}
				{#each current as r, i (r.name)}{@render row(r, i === 0)}{/each}
				{#if past.length}
					<details class="past" bind:open={pastOpen} data-x="PastExperience">
						<summary class="pxbtn" data-sfx={pastOpen ? 'close' : 'open'}>
							{pastOpen ? 'Hide past experience' : `Past experience · ${past.length}`}
						</summary>
						{#each past as r (r.name)}{@render row(r)}{/each}
					</details>
				{/if}
			</div>
			<div class="rowspec"><Spec target={firstRow} kind="padding" prefix="row · " /></div>
		</div>

		<!-- 2 · the schools' logos and sew-on patches -->
		<div class={['part', { off: part !== 'studied' }]} {...panel('studied')}>
			<!-- the schools and, beside them on a desktop, the patches: small tapes, they take
			     the narrow side (Carlos, 29 Dec 2026); a tablet has them under the schools -->
			<div class="cols pair">
				<div class="edu col-span-4 md:col-span-8 lg:col-span-8" data-x="Education">
					<h3 class="subhead lhead dup">Where I've studied</h3>
					<ul class="schools">
						{#each education as c (c.name)}<li><School {c} /></li>{/each}
					</ul>
				</div>
				<div class="vol col-span-4 md:col-span-8 lg:col-span-4" data-x="Volunteering">
					<h3 class="subhead lhead">Where I've volunteered</h3>
					<ul class="patches">
						{#each volunteering as r, i (r.name)}
							<li>
								<svelte:element
									this={r.href ? 'a' : 'div'}
									class="item"
									href={r.href}
									rel={r.href ? 'noopener' : undefined}
									target={r.href ? '_blank' : undefined}
									data-x="Patch"
								>
									<span
										class="patch"
										style:--p-bg="var(--obj-{r.patch})"
										style:--p-ink="var(--obj-{printedOn[r.patch]})"
										style:--tilt="{((i * 53) % 5) - 2}deg"
									>
										{r.name}
									</span>
									<span class="pixel pcap">{r.role} · {since(r.years)}</span>
								</svelte:element>
							</li>
						{/each}
					</ul>
				</div>
			</div>
		</div>

		<!-- 3 · a belt of case files -->
		<div class={['part', { off: part !== 'made' }]} {...panel('made')}>
			<div class="reelbar" id="projects">
				<div class="made">
					<h3 class="subhead">
						<span class="title">
							Some things I've made <span class="count">{projects.length}</span>
						</span>
					</h3>
					<!--
						the rest is in the portfolio (Carlos, 27 Dec 2026): a download once its PDF is in
						static/assets, until then down to the documents in Talk, where it waits
					-->
					{#if portfolio?.href && portfolio.kb !== null}
						<a
							class="pixel more"
							href={portfolio.href}
							download
							title="Portfolio, {portfolio.kind}, {size(portfolio.kb)}"
						>
							Check out more in my portfolio
							<Pixels map={download} colors={{ x: 'currentColor' }} size={1} />
						</a>
					{:else}
						<a class="pixel more" href="#documents">
							Check out more in my portfolio
							<Pixels map={download} colors={{ x: 'currentColor' }} size={1} />
						</a>
					{/if}
				</div>
				<div class="ctl">
					<button
						class="pxbtn"
						onclick={() => belt.nudge(-1)}
						aria-label="Previous project"
						data-sfx="step"
					>
						←
					</button>
					<button
						class="pxbtn"
						onclick={() => belt.nudge(1)}
						aria-label="Next project"
						data-sfx="step"
					>
						→
					</button>
					<button
						class="pxbtn"
						onclick={() => (belt.running = !belt.running)}
						data-sfx={belt.running ? 'off' : 'on'}
					>
						{belt.running ? 'Pause' : 'Play'}
					</button>
				</div>
			</div>
			<div
				class={['reel', 'bleed', { grabbing: belt.grabbing }]}
				style:--card="{CARD}px"
				style:--gap="{GAP}px"
				data-no-pencil
				role="group"
				aria-label="Projects"
				bind:this={belt.el}
				{...belt.handlers}
			>
				<div class="track">
					<!-- the same list, printed again on both sides; only the middle one is read out -->
					{#each belt.copies as c (c)}
						<ol class="copy" aria-hidden={c !== 1 || undefined} {@attach c !== 1 && untab}>
							{#each projects as p, i (p.slug)}
								<li class="case" data-x="CaseFile">
									<a class="file" href="/projects/{p.slug}">
										<div
											class="cover"
											style:background={covers[i].fill}
											style:color={covers[i].text}
										>
											<h4 class="pname">{p.name}</h4>
										</div>
										<div class="body">
											<p class="tx">{p.text}</p>
											<p class="pixel status">{p.year} · Read the case →</p>
										</div>
									</a>
								</li>
							{/each}
						</ol>
					{/each}
				</div>
			</div>
			<!-- a phone: the case files one under the other, small, nothing to swipe;
			     the belt is for wider screens -->
			<ol class="files" aria-label="Projects">
				{#each projects as p, i (p.slug)}
					<li>
						<a class="mini" href="/projects/{p.slug}">
							<span class="swatch" style:background={covers[i].fill} aria-hidden="true"></span>
							<span class="mname">{p.name}</span>
							<span class="pixel mmeta">{p.year} · Read the case →</span>
						</a>
					</li>
				{/each}
			</ol>
		</div>

		<!-- 4 · big type -->
		<div class={['part', { off: part !== 'cando' }]} {...panel('cando')}>
			<div class="cols caps">
				<h3 class="subhead kick dup col-span-4 md:col-span-8 lg:col-span-12">What I can do</h3>
				<div class="capgrid col-span-4 md:col-span-8 lg:col-span-12">
					{#each capabilities as c, i (c.area)}
						<div class="area">
							<h4 class="pixel aname">
								<span class="sq" style:background="var(--c-{PRIMARIES[i % 3]})" aria-hidden="true"
								></span>{c.area}
							</h4>
							<ul class="items">
								{#each items(c.items) as it (it)}<li>{it}</li>{/each}
							</ul>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.work {
		position: relative;
		padding-block: var(--section-pad);
	}
	.muted {
		color: var(--c-muted);
	}

	/* 1 · index */
	.thead {
		color: var(--c-muted);
		padding-bottom: 8px;
	}
	/*
	 * no rule between rows: the mat under the page already draws lines; space separates.
	 * No ground under a row on hover either: only the company's name is a link, and only
	 * it answers the pointer (Carlos, 29 Dec 2026: the whole row went dark, dates and role
	 * with it, as if all of it were a button).
	 */
	.row {
		padding-block: calc(var(--spacing) * 3);
	}
	.years {
		color: var(--c-muted);
		padding-top: 6px;
	}
	/* the name of a thing in a list, a company or a past role: the lead's size, bold, as
	   the theses in Human (Carlos, 29 Dec 2026) */
	.nm {
		font-weight: 700;
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		letter-spacing: -0.015em;
	}
	/* a phone: the company on its line, the whole role under it, no dot between
	   (Carlos, 26 Dec 2026: name and role on one line broke the role in two) */
	.role-sm {
		display: block;
		margin-top: 2px;
		font-weight: 400;
		font-size: 1rem;
		line-height: 1.5rem;
		letter-spacing: 0;
		color: var(--c-muted);
	}
	@media (min-width: 44rem) {
		.role-sm {
			display: none;
		}
	}
	.tx {
		margin-top: 4px;
		color: var(--c-muted);
		max-width: 62ch;
	}
	.role {
		text-align: right;
		padding-top: 2px;
	}
	/* where I was: a button under the current jobs; open, the old rows follow it */
	.past > summary {
		display: block;
		width: fit-content;
		list-style: none;
		cursor: var(--hand, pointer);
		margin-block: calc(var(--spacing) * 2);
	}
	.past > summary::-webkit-details-marker {
		display: none;
	}
	.rowspec {
		margin-top: 8px;
		display: flex;
		justify-content: flex-end;
	}

	/* 2 · objects on the table */
	.pair {
		margin-top: calc(var(--spacing) * 8);
		row-gap: calc(var(--spacing) * 8);
	}
	.lhead {
		padding-bottom: calc(var(--spacing) * 3);
	}
	/* two by two, the four in a row where their side is wide enough (a large desktop) */
	.edu {
		container: edu / inline-size;
	}
	.schools {
		list-style: none;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: calc(var(--spacing) * 4) calc(var(--spacing) * 3);
	}
	@container edu (min-width: 760px) {
		.schools {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	/* small name tapes, sewn on a little crooked, in one column: the name embroidered,
	   the rest printed under it */
	.patches {
		list-style: none;
		display: grid;
		gap: calc(var(--spacing) * 3);
	}
	/* from a tablet up, side by side, as the schools over them */
	@media (min-width: 44rem) {
		.patches {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	/* a desktop: beside the schools, the four in one column, against the right margin
	   (Carlos, 29 Dec 2026) */
	@media (min-width: 60rem) {
		/* the patches take only their own width; the schools have the rest, and spread out
		   across it (Carlos, 29 Dec 2026) */
		.pair {
			grid-template-columns: minmax(0, 1fr) max-content;
			column-gap: calc(var(--spacing) * 8);
		}
		.edu,
		.vol {
			grid-column: auto;
		}
		.vol {
			width: max-content;
			max-width: 100%;
		}
		.patches {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.item {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		text-decoration: none;
		color: inherit;
	}
	.patch {
		display: inline-block;
		max-width: 100%;
		padding: 8px 16px;
		border-radius: 999px;
		background: var(--p-bg);
		color: var(--p-ink);
		font-family: var(--font-outside-display);
		font-weight: 760;
		font-size: 0.9375rem;
		line-height: 1.2;
		letter-spacing: -0.01em;
		/* the overlocked edge, and the stitching just inside it */
		box-shadow: 0 0 0 2px var(--obj-ink);
		outline: 1px dashed color-mix(in srgb, var(--p-ink) 60%, transparent);
		outline-offset: -4px;
		rotate: var(--tilt);
	}
	.item:focus-visible {
		outline: none;
	}
	.item:focus-visible .patch {
		box-shadow:
			0 0 0 2px var(--obj-ink),
			0 0 0 5px var(--c-redline);
	}
	@media (prefers-reduced-motion: no-preference) {
		.patch {
			transition: rotate 200ms steps(3, end);
		}
		@media (hover: hover) {
			a.item:hover .patch {
				rotate: 0deg;
			}
		}
	}
	.pcap {
		color: var(--c-muted);
		text-transform: none;
	}

	/* 3 · reel */
	.reelbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: calc(var(--spacing) * 2);
		margin-top: calc(var(--spacing) * 10);
		padding-bottom: 8px;
	}
	/* the title holds together; on a narrow screen the tag drops under it */
	.made {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px calc(var(--spacing) * 2);
	}
	.made .title {
		white-space: nowrap;
	}
	/* a small key like the documents in Talk: it lifts under the pointer */
	.more {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 3px 8px;
		border: 1px solid var(--c-ink);
		background: var(--c-bg);
		color: var(--c-ink);
		text-decoration: none;
		white-space: nowrap;
		--drop: 2px;
		box-shadow: var(--drop) var(--drop) 0 var(--c-ink);
	}
	.more :global(svg) {
		display: block;
		flex: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.more {
			transition:
				transform 120ms steps(2),
				--drop 120ms steps(2);
		}
	}
	.more:focus-visible {
		transform: translate(-1px, -1px);
		--drop: 3px;
	}
	@media (hover: hover) {
		.more:hover {
			transform: translate(-1px, -1px);
			--drop: 3px;
		}
	}
	@media (hover: none) {
		.more:active {
			transform: translate(1px, 1px);
			--drop: 1px;
		}
	}
	/* at the right end, also when the title takes the line and they go under it */
	.ctl {
		display: flex;
		gap: 8px;
		margin-left: auto;
	}
	/* endless, so a scrollbar would only lie about where the ends are; cards come in at
	   the screen's edge and go out at the ruler, like the stamps (.bleed) */
	.reel {
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
		cursor: grab;
		padding: calc(var(--spacing) * 2) 0 calc(var(--spacing) * 3);
	}
	.reel::-webkit-scrollbar {
		display: none;
	}
	.reel.grabbing {
		cursor: grabbing;
		user-select: none;
	}
	.track,
	.copy {
		display: flex;
		width: max-content;
	}
	.copy {
		gap: var(--gap);
	}
	.copy + .copy {
		margin-left: var(--gap);
	}
	/* the width is set, not only the flex basis: Safari sizes a max-content row from its
	   items' content (a paragraph on one line), which left a blank stretch after each copy */
	.case {
		flex: none;
		width: var(--card);
		display: flex;
	}
	/* the whole case file is the link to its page; it lifts a step under the mouse */
	.file {
		flex: 1;
		display: flex;
		flex-direction: column;
		color: inherit;
		text-decoration: none;
		border: 1px solid var(--c-ink);
		background: var(--c-surface);
		--drop: 4px;
		box-shadow: var(--drop) var(--drop) 0 var(--c-ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.file {
			transition:
				translate 120ms steps(2),
				--drop 120ms steps(2);
		}
	}
	@media (hover: hover) {
		.file:hover {
			translate: -4px -4px;
			--drop: 8px;
		}
	}
	@media (hover: none) {
		.file:active {
			translate: 2px 2px;
			--drop: 2px;
		}
	}
	@media (hover: hover) {
		.file:hover .status {
			color: var(--c-ink);
		}
	}
	@media (hover: none) {
		.file:active .status {
			color: var(--c-ink);
		}
	}
	/* the color part carries the case: its title, large and bold enough for 3:1 on a
	   primary, kept to two lines so every card is the same height */
	.cover {
		padding: calc(var(--spacing) * 2);
		border-bottom: 1px solid var(--c-ink);
	}
	.pname {
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: 1.5rem;
		line-height: 1.75rem;
		letter-spacing: -0.025em;
		min-height: 3.5rem;
		text-wrap: balance;
	}
	.body {
		padding: calc(var(--spacing) * 2);
		display: flex;
		flex-direction: column;
		flex: 1;
	}
	.body .tx {
		font-size: 0.9375rem;
		line-height: 1.4;
	}
	.status {
		margin-top: auto;
		padding-top: calc(var(--spacing) * 2);
		color: var(--c-muted);
	}

	/* 4 · big type */
	.caps {
		margin-top: calc(var(--spacing) * 10);
		row-gap: calc(var(--spacing) * 3);
	}
	.kick {
		padding-bottom: calc(var(--spacing) * 3);
	}
	.capgrid {
		display: grid;
		gap: calc(var(--spacing) * 6) calc(var(--spacing) * 3);
	}
	@media (min-width: 44rem) {
		.capgrid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.aname {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--c-muted);
		margin-bottom: calc(var(--spacing) * 2);
	}
	.sq {
		width: 12px;
		height: 12px;
		border: 1px solid var(--c-ink);
	}
	/* items run on as one line of big type, split by slashes */
	.items {
		font-size: clamp(1.25rem, calc(var(--cw) * 1.9), 1.75rem);
		line-height: 1.25;
		letter-spacing: -0.02em;
		font-weight: 500;
	}
	.items li {
		display: inline;
	}
	.items li + li::before {
		content: ' / ';
		color: var(--c-muted);
		font-weight: 400;
	}

	/*
	 * A phone: the short version. The index keeps names, roles and years (the sentences
	 * wait for a wider screen), the schools, the patches and the capabilities run sideways
	 * (.rail), and the case files are swiped, so their buttons go. Both belts run edge to
	 * edge, like the rails.
	 */
	/* the tabs exist only on a phone: four words across the whole width, a quarter each,
	   the open one in ink and underlined from edge to edge of its quarter, the rest
	   muted (Carlos, 26 Dec 2026: simpler than a row of boxes, margin to margin) */
	.parts,
	.files {
		display: none;
	}
	@media (max-width: 43.98rem) {
		.parts {
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
			margin-bottom: calc(var(--spacing) * 3);
			border-bottom: 1px solid var(--c-line);
		}
		.tab {
			min-height: 40px;
			padding-inline: 0;
			text-align: center;
			white-space: nowrap;
			margin-bottom: -1px;
			border-bottom: 2px solid transparent;
			color: var(--c-muted);
		}
		.tab[aria-selected='true'] {
			color: var(--c-ink);
			border-bottom-color: var(--c-ink);
		}
		.part.off,
		.dup {
			display: none;
		}
		.thead,
		.row .tx {
			display: none;
		}
		.row {
			padding-block: calc(var(--spacing) * 2);
		}
		/* each part opens right under the tabs */
		.pair {
			margin-top: 0;
			row-gap: calc(var(--spacing) * 5);
		}
		/* nothing to swipe in a part: the schools two by two, the patches one under another */
		.schools {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: calc(var(--spacing) * 4) calc(var(--spacing) * 3);
		}
		.reelbar,
		.caps {
			margin-top: 0;
		}
		.ctl,
		.reel {
			display: none;
		}
		.files {
			display: grid;
			gap: 12px;
			margin-top: calc(var(--spacing) * 3);
			list-style: none;
		}
		.mini {
			display: grid;
			grid-template-columns: auto 1fr;
			align-items: center;
			gap: 2px 12px;
			padding: 12px;
			color: inherit;
			text-decoration: none;
			border: 1px solid var(--c-ink);
			background: var(--c-surface);
			box-shadow: 3px 3px 0 var(--c-ink);
		}
		.swatch {
			grid-row: span 2;
			width: 32px;
			height: 32px;
			border: 1px solid var(--c-ink);
		}
		.mname {
			font-weight: 700;
			font-size: 1.0625rem;
			line-height: 1.375rem;
			letter-spacing: -0.01em;
		}
		.mmeta {
			color: var(--c-muted);
		}
		.capgrid {
			gap: calc(var(--spacing) * 3);
		}
		.items {
			font-size: 1.125rem;
		}
	}
	/* sized in --cw: it glides with the page while the chat opens or shuts (layout.css) */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .items {
			transition: font-size var(--side-ms) var(--side-ease);
		}
	}
</style>
