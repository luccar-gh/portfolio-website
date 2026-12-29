<script lang="ts">
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { egg } from '#lib/pixel/sprites.ts';
	import { profile } from '#lib/content/profile.ts';
	import { EGGS, eggs } from '#lib/state/eggs.svelte.ts';
</script>

<!-- the last line of the page: the motto, who and where, and how many of the hidden things you found. A phone has none to find: it says where they are -->
<footer class="colophon" data-x="Colophon">
	<div class="wrap row">
		<p class="pixel sign">
			<span class="motto" lang={profile.motto.lang} title={profile.motto.meaning}>
				{profile.motto.text}
			</span>
			<span class="dot" aria-hidden="true">·</span>
			<span>© 2026 {profile.name} · Built in {profile.location.city}</span>
		</p>
		<p class="pixel eggs" data-x="Eggs">
			<span class="count">
				{eggs.all ? 'All easter eggs found' : 'Easter eggs found'}<span class="sr-only">
					, {eggs.found.length} of {EGGS.length}
				</span>
			</span>
			<span class="hint">Open this on a desktop to find the easter eggs.</span>
			<span class="set" aria-hidden="true">
				{#each EGGS as e (e.id)}
					<span
						class={['egg', { fresh: eggs.fresh === e.id }]}
						title={eggs.found.includes(e.id) ? e.name : undefined}
						data-found={eggs.found.includes(e.id)}
					>
						<Pixels
							map={egg}
							colors={eggs.found.includes(e.id)
								? { o: 'var(--c-ink)', k: `var(--c-${e.tone})` }
								: { o: 'var(--c-line)', k: 'var(--c-line)' }}
							size={3}
						/>
					</span>
				{/each}
			</span>
		</p>
	</div>
</footer>

<style>
	.colophon {
		padding-block: calc(var(--spacing) * 4) calc(var(--spacing) * 6);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 24px;
	}
	/* small print, still a line to read */
	p {
		color: var(--c-muted);
		text-transform: none;
		font-size: var(--text-pixel-read);
		line-height: var(--text-pixel-read--line-height);
	}
	/* on two lines, an even pair, never a city left alone */
	.sign {
		text-wrap: balance;
	}
	/* the motto signs in full ink, the rest stays muted */
	.motto {
		color: var(--c-ink);
	}
	/* a phone: the motto on a line of its own, above the name, rather than broken in two */
	@media (max-width: 43.98rem) {
		.motto {
			display: block;
		}
		.dot {
			display: none;
		}
	}
	.eggs {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.hint {
		display: none;
		text-wrap: balance;
	}
	/* where the eggs are off: the same query as EGGS_OFF in state/eggs.svelte.ts */
	@media (hover: none) and (pointer: coarse), (max-width: 43.98rem) {
		.count {
			display: none;
		}
		.hint {
			display: inline;
		}
	}
	.set {
		display: inline-flex;
		align-items: flex-end;
		gap: 8px;
	}
	.egg {
		display: block;
	}
	.egg :global(svg) {
		display: block;
	}
	/* the one just found hops twice, in steps */
	@media (prefers-reduced-motion: no-preference) {
		.fresh {
			animation: hop 520ms steps(4) 2;
		}
	}
	@keyframes hop {
		50% {
			transform: translateY(-8px) rotate(-8deg);
		}
	}
	/* a phone: the eggs apart from the signature, further down, the words and the three
	   centred one over the other (Carlos, 26 Dec 2026) */
	@media (max-width: 43.98rem) {
		.eggs {
			width: 100%;
			flex-direction: column;
			gap: calc(var(--spacing) * 2);
			margin-top: calc(var(--spacing) * 5);
			text-align: center;
		}
	}
</style>
