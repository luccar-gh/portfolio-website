<!-- Swiss section header: number, title, measured spec. -->
<script lang="ts">
	import Spec from '#lib/clear/Spec.svelte';
	import { page } from '$app/state';
	import { clear } from '#lib/state/clear.svelte.ts';
	import { editedOn, type Edit } from '#lib/clear/edited.ts';
	import { sourceUrl } from '#lib/content/stack.ts';

	type Props = {
		n: string;
		title: string;
		section: HTMLElement | undefined;
		kicker?: string;
		/** the section's opening line: under the title, beside it on a desktop */
		lede?: string;
		/** classes for the opening line, to keep it off a phone */
		ledeClass?: string;
	};
	let { n, title, section, kicker, lede, ledeClass }: Props = $props();
	let h = $state<HTMLElement>();
	let head = $state<HTMLElement>();
	/*
	 * Where the opening line starts on a desktop: the first column of the grid a gutter clear
	 * of the title's last letter, so it sits close to its title and still on the grid (Carlos,
	 * 29 Dec 2026); the eighth at the latest, to leave it room. The title's box hugs its text,
	 * so a title that glides to a new size with the chat moves it too.
	 */
	let at = $state(7);
	$effect(() => {
		const box = head;
		const t = h;
		if (!box || !t || !lede) return;
		const wide = matchMedia('(min-width: 60rem)');
		const place = () => {
			if (!wide.matches) return;
			const st = getComputedStyle(box);
			const cols = st.gridTemplateColumns.split(' ').map(parseFloat);
			const gap = parseFloat(st.columnGap);
			const right = t.getBoundingClientRect().right;
			let x = box.getBoundingClientRect().left;
			let col = 8;
			for (let i = 0; i < Math.min(cols.length, 8); i++) {
				if (x >= right + gap) {
					col = i + 1;
					break;
				}
				x += cols[i] + gap;
			}
			at = col;
		};
		const watch = new ResizeObserver(place);
		watch.observe(box);
		watch.observe(t);
		wide.addEventListener('change', place);
		place();
		return () => {
			watch.disconnect();
			wide.removeEventListener('change', place);
		};
	});
	// when git last saw this section change (+page.server.ts); Clear mode shows it
	type History = { sections: Record<string, Edit | null> };
	const edited = $derived(
		section?.id ? (page.data as { history?: History }).history?.sections[section.id] : null
	);
</script>

<div class={['cols head', { beside: lede }]} bind:this={head} style:--at={lede ? at : undefined}>
	<div class="num col-span-4 md:col-span-8 lg:col-span-12">
		<span class="pixel">§{n}</span>
	</div>
	<div class={['words col-span-4 md:col-span-8', { 'lg:col-span-12': !lede }]}>
		{#if kicker}<p class="pixel kicker">{kicker}</p>{/if}
		<h2 bind:this={h} class="title">{title}</h2>
		<div class="specs">
			<Spec target={h} kind="font" />
			<Spec target={section} kind="section" prefix="section · " />
			{#if clear.on && edited}
				{#if sourceUrl}
					<a class="pixel edited" href="{sourceUrl}/commit/{edited.hash}">
						edited {editedOn(edited.at)} · {edited.hash}
					</a>
				{:else}
					<span class="pixel edited">edited {editedOn(edited.at)} · {edited.hash}</span>
				{/if}
			{/if}
		</div>
	</div>
	{#if lede}
		<p class={['lede col-span-4 md:col-span-8', ledeClass]}>{lede}</p>
	{/if}
</div>

<style>
	/*
	 * One left edge (Carlos, 29 Dec 2026): the number over the title, at every width. The
	 * opening line under the title; on a desktop beside it, from the first column clear of
	 * the title to the right margin, a hairline down its left side tying it to the title
	 * (Carlos, 29 Dec 2026), as tall as the title or the line, whichever is taller. Its
	 * capitals level with the title's: both start at their capitals (text-box).
	 */
	.head {
		margin-bottom: calc(var(--spacing) * 6);
		row-gap: calc(var(--spacing) * 3);
		align-items: start;
	}
	.title,
	.lede {
		text-box: trim-start cap alphabetic;
	}
	/* under the title on a phone and a tablet, margin to margin like the rest of the column
	   (Carlos, 29 Dec 2026: held to 34ch it stopped short, half a tablet empty beside it) */
	.lede {
		margin-top: 8px;
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		letter-spacing: var(--text-lead--letter-spacing);
		text-wrap: pretty;
	}
	@media (min-width: 60rem) {
		.beside .words {
			grid-column: 1 / var(--at, 7);
		}
		.lede {
			grid-column: var(--at, 7) / -1;
			margin-top: 0;
			padding-left: calc(var(--spacing) * 3);
			border-left: 1px solid var(--c-ink);
			/* the hairline at least as tall as the title, from its capitals down */
			align-self: stretch;
		}
	}
	.num {
		display: flex;
		align-items: center;
		gap: 12px;
		color: var(--c-muted);
	}
	.edited {
		color: var(--c-redline);
		text-transform: none;
		white-space: nowrap;
	}
	.kicker {
		color: var(--c-muted);
		margin-bottom: 8px;
	}
	.title {
		font-family: var(--font-outside-display);
		font-weight: 780;
		font-size: clamp(2.25rem, calc(var(--cw) * 5), 4rem);
		line-height: 1;
		letter-spacing: -0.04em;
		max-width: 18ch;
		width: fit-content;
	}
	.specs {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin-top: 12px;
	}
	@media (max-width: 43.98rem) {
		.head {
			margin-bottom: calc(var(--spacing) * 4);
			row-gap: calc(var(--spacing) * 2);
		}
	}
	/* sized in --cw: it glides with the page while the chat opens or shuts (layout.css) */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .title {
			transition: font-size var(--side-ms) var(--side-ease);
		}
	}
</style>
