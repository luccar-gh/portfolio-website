<!--
	The real grid, not a picture of it: same .wrap/.cols classes as the page,
	so if the grid changes, the overlay changes with it.
-->
<div class="overlay" aria-hidden="true" data-x="GridOverlay">
	<div class="wrap cols h-full">
		{#each Array(12) as _, i (i)}
			<div class={['col', { 'hide-sm': i >= 4, 'hide-md': i >= 8 }]}>
				<span class="pixel n">{String(i + 1).padStart(2, '0')}</span>
			</div>
		{/each}
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		left: var(--push);
		z-index: 60;
		pointer-events: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .overlay {
			transition: left var(--side-ms) var(--side-ease);
		}
	}
	.col {
		position: relative;
		background: color-mix(in srgb, var(--c-redline) 6%, transparent);
		border-inline: 1px solid color-mix(in srgb, var(--c-redline) 35%, transparent);
	}
	.n {
		position: absolute;
		bottom: 8px;
		left: 4px;
		color: var(--c-redline);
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
