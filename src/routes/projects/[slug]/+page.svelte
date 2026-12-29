<!--
	A case page: the case file from the belt, opened. The cover keeps its primary and
	its code, the title sits on it, and the story runs down the page beside the facts.
	Links leave the site, documents download. Same mat, same palettes.
-->
<script lang="ts">
	import { size } from '#lib/design/size.ts';
	import type { PageProps } from './$types';
	import Colophon from '#lib/sections/Colophon.svelte';
	import { cover } from '#lib/design/cover.ts';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { outArrow } from '#lib/pixel/sprites.ts';
	import { SITE_URL, profile } from '#lib/content/profile.ts';

	let { data }: PageProps = $props();
	const p = $derived(data.project);
	const tone = $derived(cover(data.index));
	const facts = $derived([
		{ k: 'Course', v: p.course },
		{ k: 'School', v: p.school },
		{ k: 'Year', v: p.year },
		{ k: 'Team', v: p.team }
	]);
</script>

<svelte:head>
	<title>{p.name} · {profile.name}</title>
	<meta name="description" content={p.text} />
	<link rel="canonical" href="{SITE_URL}/projects/{p.slug}" />
	<meta property="og:title" content="{p.name} · {profile.name}" />
	<meta property="og:description" content={p.text} />
	<meta property="og:url" content="{SITE_URL}/projects/{p.slug}" />
	<meta property="og:type" content="article" />
</svelte:head>

<main class="case wrap" data-x="CaseStudy">
	<div class="bar">
		<a class="pxbtn" href="/#projects">← Back to the projects</a>
		<span class="pixel muted">Case study · {p.year}</span>
	</div>

	<header class="cover" style:background={tone.fill} style:color={tone.text} data-x="Cover">
		<h1 class="title">{p.name}</h1>
	</header>

	<div class="cols body">
		<dl class="facts col-span-4 md:col-span-8 lg:col-span-3" data-x="Facts">
			{#each facts as f (f.k)}
				<div>
					<dt class="pixel">{f.k}</dt>
					<dd>{f.v}</dd>
				</div>
			{/each}
		</dl>

		<article class="story col-span-4 md:col-span-8 lg:col-span-7 lg:col-start-5">
			<p class="lede">{p.lede}</p>
			{#each p.body as para (para)}<p>{para}</p>{/each}
		</article>
	</div>

	{#if p.links.length || data.docs.length}
		<div class="cols more">
			{#if p.links.length}
				<section class="col-span-4 md:col-span-4 lg:col-span-4 lg:col-start-5">
					<h2 class="pixel muted">Links</h2>
					<ul class="list">
						{#each p.links as l (l.href)}
							<li>
								<a class="row" href={l.href} target="_blank" rel="noopener">
									<span>{l.label}</span>
									<Pixels map={outArrow} colors={{ k: 'currentColor' }} size={2} />
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
			{#if data.docs.length}
				<section
					class={[
						'col-span-4 md:col-span-4 lg:col-span-3',
						p.links.length ? 'lg:col-start-9' : 'lg:col-start-5'
					]}
				>
					<h2 class="pixel muted">Downloads</h2>
					<ul class="list">
						{#each data.docs as d (d.href)}
							<li>
								<a class="row" href={d.href} download>
									<span>{d.label}</span>
									<span class="pixel muted kind">{d.kind} · {size(d.kb)}</span>
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</div>
	{/if}

	{#if data.next}
		<a class="next" href="/projects/{data.next.slug}" data-x="NextCase">
			<span class="pixel muted">Next case</span>
			<span class="nname">{data.next.name} →</span>
		</a>
	{/if}
</main>
<Colophon />

<style>
	.case {
		padding-block: calc(var(--spacing) * 4) calc(var(--spacing) * 10);
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}
	.muted {
		color: var(--c-muted);
	}
	/* the belt's case file, opened up: its primary, and the title printed on it */
	.cover {
		margin-top: calc(var(--spacing) * 6);
		padding: calc(var(--spacing) * 3);
		border: 1px solid var(--c-ink);
		box-shadow: 8px 8px 0 var(--c-ink);
	}
	@media (min-width: 44rem) {
		.cover {
			padding: calc(var(--spacing) * 5);
		}
	}
	.title {
		max-width: 18ch;
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: clamp(2.5rem, calc(var(--cw) * 6.4), 5.5rem);
		line-height: 0.95;
		letter-spacing: -0.045em;
		text-wrap: balance;
	}
	.body {
		margin-top: calc(var(--spacing) * 8);
		row-gap: calc(var(--spacing) * 6);
	}
	.facts {
		display: grid;
		gap: calc(var(--spacing) * 2);
		align-content: start;
	}
	.facts dt {
		color: var(--c-muted);
	}
	.facts dd {
		margin-top: 8px;
		font-weight: 650;
	}
	/* sticky beside the story on a wide screen */
	@media (min-width: 60rem) {
		.facts {
			position: sticky;
			top: calc(var(--spacing) * 12);
			/* a stretched grid item has no room to stick */
			align-self: start;
		}
	}
	.story {
		display: grid;
		gap: calc(var(--spacing) * 3);
		max-width: 66ch;
	}
	.lede {
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		letter-spacing: var(--text-lead--letter-spacing);
		font-weight: 650;
	}
	.more {
		margin-top: calc(var(--spacing) * 8);
		row-gap: calc(var(--spacing) * 5);
	}
	.list {
		list-style: none;
		margin-top: calc(var(--spacing) * 2);
		border-top: 1px solid var(--c-line);
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 16px;
		padding: calc(var(--spacing) * 2) 8px;
		border-bottom: 1px solid var(--c-line);
		color: inherit;
		text-decoration: none;
		font-weight: 650;
		transition: background-color 120ms steps(2);
	}
	/* the one hover ground */
	@media (hover: hover) {
		.row:hover {
			background: var(--c-surface);
		}
	}
	@media (hover: none) {
		.row:active {
			background: var(--c-surface);
		}
	}
	.next {
		display: grid;
		gap: 8px;
		width: fit-content;
		margin-top: calc(var(--spacing) * 10);
		color: inherit;
		text-decoration: none;
	}
	.nname {
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: clamp(1.5rem, calc(var(--cw) * 3), 2.5rem);
		line-height: 1.1;
		letter-spacing: -0.03em;
		text-decoration: underline;
		text-decoration-color: var(--c-muted);
		text-decoration-thickness: 2px;
		text-underline-offset: 6px;
	}
	@media (hover: hover) {
		.next:hover .nname {
			text-decoration-color: currentColor;
		}
	}
	@media (hover: none) {
		.next:active .nname {
			text-decoration-color: currentColor;
		}
	}
	/* the file's kind and size stay on one line beside a long name */
	.kind {
		flex: none;
		white-space: nowrap;
	}
	/* sized in --cw: it glides with the page while the chat opens or shuts (layout.css) */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .title,
		:global(html.side-moving) .nname {
			transition: font-size var(--side-ms) var(--side-ease);
		}
	}
</style>
