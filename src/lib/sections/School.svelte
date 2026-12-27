<!--
	A school: its classic logo, its short name and a small flag under it, then the level
	and the years in the pixel face. Like the rest of the page, not a printed object: the logo is a mask filled
	with the palette's ink, so all four logos look like one set in every palette
	(Carlos, 26 Dec 2026, in place of the diploma seals). The one printed thing is the
	foil square before the level, which keeps the order of importance: gold for a degree,
	silver for the exchange, bronze for a course. The flags are printed too, in the colors
	the stamps use.
-->
<script lang="ts">
	import type { Credential } from '#lib/content/work.ts';
	import Flag from './Flag.svelte';

	type Props = { c: Credential };
	let { c }: Props = $props();

	const foil = $derived(
		c.level === 'Certificate' ? 'bronze' : c.level === 'Exchange' ? 'silver' : 'gold'
	);

	/**
	 * The logo loads only when the schools are near the screen, so it is not part of the
	 * first visit (scripts/check-weight.ts counts what loads before any scroll). It watches
	 * the whole list: on a phone the list runs sideways, and a school still off to the side
	 * would otherwise wait for the swipe and arrive blank.
	 */
	let el = $state<HTMLElement>();
	let near = $state(false);
	$effect(() => {
		if (!el) return;
		const io = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					near = true;
					io.disconnect();
				}
			},
			{ rootMargin: '800px' }
		);
		io.observe(el.closest('ul') ?? el);
		return () => io.disconnect();
	});
</script>

<a
	class={['school', foil, { soon: c.soon }]}
	href={c.href}
	rel="noopener"
	target="_blank"
	bind:this={el}
	title={c.mark === c.name ? undefined : c.name}
	data-x="School"
>
	<span class="logo" style:--logo={near ? `url(${c.logo})` : undefined} aria-hidden="true"></span>
	<span class="cap">
		<span class="title">
			<span class="nm">{c.mark}</span>{#if c.mark !== c.name}<span class="sr-only">
					, {c.name}
				</span>{/if}
			{#if c.flag}<Flag code={c.flag} />{/if}
		</span>
		<!-- one line of text, so it wraps between words and the square stays with the first -->
		<span class="pixel meta">
			<span class={['foil', foil]} aria-hidden="true"></span>{c.level} ·
			<span class="yrs">{c.years}</span>{#if c.soon}
				<span class="tag">Soon</span>{/if}
		</span>
		<span class="tx">{c.text}</span>
	</span>
</a>

<style>
	.school {
		display: flex;
		flex-direction: column;
		gap: calc(var(--spacing) * 2);
		text-decoration: none;
		color: var(--c-ink);
	}
	/* every logo sits in the same box, on its bottom left, at its own proportions */
	.logo {
		display: block;
		height: calc(var(--spacing) * 11);
		background: currentColor;
		-webkit-mask: var(--logo) left bottom / contain no-repeat;
		mask: var(--logo) left bottom / contain no-repeat;
	}
	/* the exchange is in full ink like the rest: the Soon tag says it has not started */
	@media (prefers-reduced-motion: no-preference) {
		.logo {
			transition: transform 200ms steps(3, end);
		}
		.school:focus-visible .logo {
			transform: translateY(-4px);
		}
		@media (hover: hover) {
			.school:hover .logo {
				transform: translateY(-4px);
			}
		}
	}
	.cap {
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-width: 36ch;
	}
	.title {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.nm {
		font-weight: 650;
		line-height: 1.35;
		text-decoration-line: underline;
		text-decoration-color: var(--c-muted);
	}
	@media (hover: hover) {
		.school:hover .nm {
			text-decoration-color: currentColor;
		}
	}
	@media (hover: none) {
		.school:active .nm {
			text-decoration-color: currentColor;
		}
	}
	.meta {
		line-height: 1.6;
		color: var(--c-muted);
	}
	/* foil is a printed color, the same in every palette, with an ink edge like the swatches */
	.foil {
		display: inline-block;
		width: 12px;
		height: 12px;
		margin-right: 8px;
		vertical-align: -1px;
		border: 1px solid var(--c-ink);
	}
	.foil.gold {
		background: var(--obj-gold);
	}
	.foil.silver {
		background: var(--obj-silver);
	}
	.foil.bronze {
		background: var(--obj-bronze);
	}
	.yrs {
		white-space: nowrap;
	}
	/* dashed like a document in Talk that is not in yet */
	.tag {
		display: inline-block;
		margin-left: 4px;
		padding: 0 6px;
		border: 1px dashed var(--c-muted);
		white-space: nowrap;
	}
	.tx {
		font-size: 0.875rem;
		line-height: 1.45;
		color: var(--c-muted);
	}
	/* on a phone the schools run sideways and say only the name and the level */
	@media (max-width: 43.98rem) {
		.tx {
			display: none;
		}
	}
</style>
