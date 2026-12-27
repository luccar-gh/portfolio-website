<!--
	The cutting mat under the page. Hairlines on the real column edges (same
	.wrap/.cols as the content, so they move with the grid) and across the page
	every 8u, a little stronger every 16u: the same rhythm as the ruler's ticks
	and numbers. Always on, quiet, behind everything.
-->
<div class="mat" aria-hidden="true" data-x="Mat">
	<div class="wrap cols h-full">
		{#each Array(12) as _, i (i)}
			<div class={['col', { 'hide-sm': i >= 4, 'hide-md': i >= 8 }]}></div>
		{/each}
	</div>
</div>

<style>
	.mat {
		/* document coordinates: y 0 here is y 0 on the ruler */
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		--hair: color-mix(in srgb, var(--c-line) 14%, transparent);
		--hair-strong: color-mix(in srgb, var(--c-line) 24%, transparent);
		background-image:
			linear-gradient(to bottom, var(--hair-strong) 1px, transparent 1px),
			linear-gradient(to bottom, var(--hair) 1px, transparent 1px);
		background-size:
			100% 128px,
			100% 64px;
	}
	.col {
		border-inline: 1px solid var(--hair);
	}
	.hide-sm {
		display: none;
	}
	@media (min-width: 44rem) {
		.hide-sm {
			display: block;
		}
		.hide-md {
			display: none;
		}
	}
	@media (min-width: 60rem) {
		.hide-md {
			display: block;
		}
	}
</style>
