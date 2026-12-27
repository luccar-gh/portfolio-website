<!-- Swiss section header: number, title, measured spec. -->
<script lang="ts">
	import Spec from '#lib/clear/Spec.svelte';
	import { page } from '$app/state';
	import { clear } from '#lib/state/clear.svelte.ts';
	import { editedOn, type Edit } from '#lib/clear/edited.ts';
	import { sourceUrl } from '#lib/content/stack.ts';

	type Props = { n: string; title: string; section: HTMLElement | undefined; kicker?: string };
	let { n, title, section, kicker }: Props = $props();
	let h = $state<HTMLElement>();
	// when git last saw this section change (+page.server.ts); Clear mode shows it
	type History = { sections: Record<string, Edit | null> };
	const edited = $derived(
		section?.id ? (page.data as { history?: History }).history?.sections[section.id] : null
	);
</script>

<div class="cols head">
	<div class="num col-span-4 md:col-span-2">
		<span class="pixel">§{n}</span>
	</div>
	<div class="col-span-4 md:col-span-6 lg:col-span-10">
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
</div>

<style>
	.head {
		margin-bottom: calc(var(--spacing) * 6);
		row-gap: calc(var(--spacing) * 2);
	}
	.num {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-top: 16px;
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
		font-size: clamp(2.25rem, 5vw, 4rem);
		line-height: 1;
		letter-spacing: -0.04em;
		max-width: 18ch;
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
			row-gap: 8px;
		}
		.num {
			padding-top: 0;
		}
	}
</style>
