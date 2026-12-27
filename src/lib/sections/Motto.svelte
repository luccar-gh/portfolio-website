<!--
	The motto, as a detail (Carlos, 26 Dec 2026). Festina lente signs the foot of the page;
	between How I work and what AI can't do it is one small line, the Aldine mark and
	"My motto", that opens to what it means and why it matters. Not a numbered section,
	not in the nav, no rules round it.
-->
<script lang="ts">
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { aldus, minus, plus } from '#lib/pixel/sprites.ts';
	import { profile } from '#lib/content/profile.ts';

	const m = profile.motto;
	let open = $state(false);
</script>

<section id="motto" class="motto" aria-label="My motto" data-section data-x="Motto">
	<div class="wrap">
		<div class="cols">
			<details
				class="fold col-span-4 md:col-span-6 md:col-start-3 lg:col-span-10 lg:col-start-3"
				bind:open
			>
				<summary data-sfx={open ? 'close' : 'open'}>
					<span class="mark">
						<Pixels map={aldus} colors={{ k: 'currentColor' }} size={1} />
					</span>
					<span class="pixel lbl">My motto</span>
					<span class="la" lang={m.lang}>{m.text}</span>
					<span class="toggle" aria-hidden="true">
						<Pixels map={open ? minus : plus} colors={{ k: 'currentColor' }} size={2} />
					</span>
				</summary>
				<div class="story">
					<p class="meaning">{m.meaning}.</p>
					{#each m.story as line, i (i)}<p>{line}</p>{/each}
				</div>
			</details>
		</div>
	</div>
</section>

<style>
	/* a little room, so Clear mode's <Motto /> label does not sit on the mark */
	.motto {
		position: relative;
		padding-block: calc(var(--spacing) * 3);
	}
	/* one quiet line: no box, no shadow, the mark at a pixel a pixel */
	summary {
		list-style: none;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 12px;
		padding-block: 8px;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.mark :global(svg) {
		display: block;
	}
	.lbl {
		color: var(--c-muted);
	}
	.la {
		font-family: var(--font-outside-display);
		font-weight: 700;
		font-size: 1.125rem;
		line-height: 1.5rem;
		letter-spacing: -0.02em;
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 4px;
		text-decoration-color: var(--c-line);
	}
	@media (hover: hover) {
		summary:hover .la {
			text-decoration-color: currentColor;
		}
	}
	@media (hover: none) {
		summary:active .la {
			text-decoration-color: currentColor;
		}
	}
	.toggle {
		display: flex;
		color: var(--c-muted);
	}
	summary:focus-visible {
		outline: 2px solid var(--c-redline);
		outline-offset: 2px;
	}
	/* open: what it means, then the story, to the right margin */
	.story {
		margin-top: calc(var(--spacing) * 2);
		color: var(--c-muted);
	}
	.story p + p {
		margin-top: calc(var(--spacing) * 2);
	}
	.meaning {
		color: var(--c-ink);
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		letter-spacing: var(--text-lead--letter-spacing);
	}
</style>
