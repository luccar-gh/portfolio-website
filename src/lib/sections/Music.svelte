<!--
	Music, in Talk beside the favorites machine (Carlos, 29 Dec 2026): his playlist on
	Tidal, and the whole box is the tape. A printed object like the machine, with its own
	stock and ink in every palette, the machine's hard shadow and the machine's height: a
	grey shell with its four screws and its foot, and a paper label. The label is printed
	with the album of the song on it, as a bought tape's was, the window and its two reels
	over it; a strip across its top says the song and who plays it, beside the album small. Until the playlist is
	in (content/music.ts) the label says Soon over the stripes a blank tape had, and there
	is nothing to press; once it is, the tape opens it on Tidal and the reels turn under
	the pointer.
-->
<script lang="ts">
	import { music } from '#lib/content/music.ts';

	const playlist = music.playlist;
	const song = playlist?.song;
	/** a hub's six teeth, round its middle */
	const teeth = Array.from({ length: 6 }, (_, i) => i * 60);
	/** the left reel full of tape, the right one nearly empty: a tape at its start */
	const reels = [
		{ x: 34, tape: 15 },
		{ x: 98, tape: 10 }
	];
</script>

{#snippet tape(title: string, by: string, cover?: string)}
	<span class="shell" aria-hidden="true">
		<span class="screw tl"></span><span class="screw tr"></span>
		<span class="screw bl"></span><span class="screw br"></span>
		<span class="label">
			<span class="strip">
				<span class="pixel side">A</span>
				{#if cover}<img class="thumb" src={cover} alt="" />{/if}
				<span class="lines">
					<span class="pixel song">{title}</span>
					<span class="pixel by">{by}</span>
				</span>
			</span>
			<span class={['art', { cover: !!cover }]}>
				{#if cover}<img src={cover} alt="" />{/if}
				<!-- the window, and the tape wound on its two reels -->
				<svg class="window" width="132" height="38" viewBox="0 0 132 38">
					<rect class="pane" x="1" y="1" width="130" height="36" rx="18" />
					{#each reels as r (r.x)}
						<circle class="wound" cx={r.x} cy="19" r={r.tape} />
						<g class="hub" style:transform-origin="{r.x}px 19px">
							<circle class="ring" cx={r.x} cy="19" r="7.5" />
							{#each teeth as a (a)}
								<rect
									class="tooth"
									x={r.x - 1}
									y="13.5"
									width="2"
									height="3"
									transform="rotate({a} {r.x} 19)"
								/>
							{/each}
						</g>
					{/each}
				</svg>
			</span>
		</span>
		<!-- the foot, with its guide holes -->
		<span class="foot">
			<span class="hole"></span><span class="slot"></span><span class="hole"></span>
		</span>
	</span>
{/snippet}

<div class="music">
	<p class="head"><span class="pixel title">{music.title}</span></p>
	{#if playlist}
		<a
			class="tape"
			href={playlist.href}
			target="_blank"
			rel="noopener"
			aria-label="{playlist.name}, a playlist on Tidal{song
				? `, with ${song.title} by ${song.artist}`
				: ''}"
			data-x="Cassette"
		>
			{@render tape(song?.title ?? playlist.name, song?.artist ?? 'On Tidal', song?.cover)}
		</a>
	{:else}
		<div class="tape waiting" role="img" aria-label="A playlist, soon" data-x="Cassette">
			{@render tape('Soon', 'On Tidal')}
		</div>
	{/if}
</div>

<style>
	.music {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
	}
	/* a flex row like the machine's, so the pixel line sets its height, not the page's */
	.head {
		display: flex;
	}
	.title {
		color: var(--c-muted);
	}
	.tape {
		display: block;
		color: var(--obj-ink);
		text-decoration: none;
		transition: transform 80ms steps(2);
	}
	a.tape:active {
		transform: translate(2px, 2px);
	}
	/*
	 * The shell: the machine's height (Talk's --tall, which the machine's case takes too),
	 * so the two stand level; the machine's hard shadow.
	 */
	.shell {
		position: relative;
		display: block;
		height: var(--tall, 142px);
		background: var(--obj-silver);
		border: 2px solid var(--obj-ink);
		border-radius: 6px;
		box-shadow: 6px 6px 0 var(--obj-ink);
	}
	.screw {
		position: absolute;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--obj-silver-dark);
		border: 1px solid var(--obj-ink);
	}
	.tl {
		top: 3px;
		left: 3px;
	}
	.tr {
		top: 3px;
		right: 3px;
	}
	.bl {
		bottom: 3px;
		left: 3px;
	}
	.br {
		bottom: 3px;
		right: 3px;
	}
	.label {
		position: absolute;
		top: 8px;
		left: 14px;
		right: 14px;
		/* the label grows with the shell; the foot keeps its 36 px under it */
		bottom: 36px;
		display: grid;
		grid-template-rows: 32px 1fr;
		overflow: hidden;
		background: var(--obj-paper);
		border: 1.5px solid var(--obj-ink);
		border-radius: 3px;
	}
	/* what is on it, written across the top: the side, the song, who plays it */
	.strip {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		padding: 0 6px;
		border-bottom: 1px solid var(--obj-ink);
	}
	.side {
		display: grid;
		place-items: center;
		flex: none;
		width: 16px;
		height: 16px;
		border: 1px solid var(--obj-ink);
		color: var(--obj-ink);
	}
	.lines {
		display: grid;
		gap: 2px;
		min-width: 0;
	}
	.song,
	.by {
		line-height: 12px;
		text-transform: none;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.song {
		color: var(--obj-ink);
	}
	.by {
		color: var(--obj-muted);
	}
	/* the printed part: the album's cover, or a blank tape's stripes */
	.art {
		position: relative;
		background: linear-gradient(
			to bottom,
			var(--obj-paper) 0 20%,
			var(--obj-red) 20% 40%,
			var(--obj-yellow) 40% 60%,
			var(--obj-blue) 60% 80%,
			var(--obj-paper) 80%
		);
	}
	.art.cover {
		background: var(--obj-ink);
	}
	/* the album, small, beside what is on it, and printed big behind the window */
	.thumb {
		flex: none;
		width: 22px;
		height: 22px;
		object-fit: cover;
		border: 1px solid var(--obj-ink);
	}
	.art img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.window {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		max-width: calc(100% - 8px);
	}
	.pane {
		fill: var(--obj-silver-dark);
		stroke: var(--obj-ink);
		stroke-width: 1.5;
	}
	.wound {
		fill: var(--obj-bronze-dark);
	}
	.ring {
		fill: var(--obj-paper);
		stroke: var(--obj-ink);
		stroke-width: 1;
	}
	.tooth {
		fill: var(--obj-ink);
	}
	.hub {
		transform-box: view-box;
	}
	/* the foot at the bottom edge, a trapezoid with two guide holes and the pad's slot */
	.foot {
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14%;
		width: 62%;
		height: 30px;
		background: var(--obj-ink);
		clip-path: polygon(8% 0, 92% 0, 100% 100%, 0 100%);
	}
	.foot::before {
		content: '';
		position: absolute;
		inset: 1.5px 1.5px 0;
		background: var(--obj-silver-light);
		clip-path: polygon(8% 0, 92% 0, 100% 100%, 0 100%);
	}
	.hole,
	.slot {
		position: relative;
		background: var(--obj-ink);
	}
	.hole {
		width: 8px;
		height: 8px;
		border-radius: 50%;
	}
	.slot {
		width: 12px;
		height: 7px;
	}
	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		a.tape:hover .hub {
			animation: turn 1.6s linear infinite;
		}
	}
	@keyframes turn {
		to {
			transform: rotate(360deg);
		}
	}
</style>
