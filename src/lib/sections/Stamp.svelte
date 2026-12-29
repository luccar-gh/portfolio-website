<!--
	A postage stamp per place. Stamps are printed objects: --obj-* colors, never the palette.
	Picture: a Bauhaus composition built from the place's flag (see src/lib/design/stamps.ts).
	Stock: gold = citizen, silver = resident, bronze = lived there, paper = visited.
	Postmark: the place and its continent around the edge; in the middle the tier
	(CITIZEN, RESIDENT, LIVED) or the trips (×3).
-->
<script module lang="ts">
	/*
	 * The perforated edge as one outline, hole by hole: 9 spaces across and 12 down a
	 * 136 × 176 sheet, a 5 px hole at every point and at the corners. It used to be a
	 * repeated mask tile, which the browser rounds per tile; on a phone's smaller stamp
	 * the error added up, so the top and left came out clean and the bottom in odd marks
	 * (Carlos, 26 Dec 2026). An outline is the same on all four sides at any size.
	 */
	const W = 136;
	const H = 176;
	const R = 4.85;
	const n = (v: number) => +v.toFixed(2);
	const xs = Array.from({ length: 8 }, (_, i) => ((i + 1) * W) / 9);
	const ys = Array.from({ length: 11 }, (_, i) => ((i + 1) * H) / 12);
	const arc = (x: number, y: number) => `A${R} ${R} 0 0 0 ${n(x)} ${n(y)}`;
	const PERFORATION = [
		`M${R} 0`,
		...xs.flatMap((x) => [`L${n(x - R)} 0`, arc(x + R, 0)]),
		`L${n(W - R)} 0`,
		arc(W, R),
		...ys.flatMap((y) => [`L${W} ${n(y - R)}`, arc(W, y + R)]),
		`L${W} ${n(H - R)}`,
		arc(W - R, H),
		...xs.toReversed().flatMap((x) => [`L${n(x + R)} ${H}`, arc(x - R, H)]),
		`L${R} ${H}`,
		arc(0, H - R),
		...ys.toReversed().flatMap((y) => [`L0 ${n(y + R)}`, arc(0, y - R)]),
		`L0 ${R}`,
		arc(R, 0),
		'Z'
	].join(' ');
	const PAPER_CLIP = `path('${PERFORATION}')`;
</script>

<script lang="ts">
	import StampArt from './StampArt.svelte';
	import { designs } from '#lib/design/stamps.ts';
	import { placeStatus, tierOf, type Place } from '#lib/content/offscreen.ts';

	type Props = { place: Place; index: number; active: boolean; onselect: () => void };
	let { place, index, active, onselect }: Props = $props();
	// unique per stamp on the page: the belt prints each stamp more than once
	const uid = $props.id();

	const design = $derived(designs[place.code]);
	const tier = $derived(tierOf(place));
	const tilt = $derived(((index * 37) % 5) - 2);
	const pmTilt = $derived(((index * 53) % 41) - 20);
	// no two strikes alike: where it lands, how big, how much ink, and the grain of the rubber
	const pmX = $derived((index * 29) % 37);
	const pmY = $derived((index * 17) % 19);
	const pmScale = $derived(0.92 + ((index * 13) % 15) / 100);
	const pmInk = $derived(0.74 + ((index * 7) % 17) / 100);
	const seed = $derived(((index * 31) % 97) + 1);
	const mid = $derived(tier ? tier.label.toUpperCase() : `×${place.visits ?? 1}`);
	// "Italy, Lived, visited ×2"; the tier is said only when the status does not say it
	const label = $derived.by(() => {
		const status = placeStatus(place);
		const said = !tier || status.startsWith(tier.label);
		return [place.name, said ? null : tier.label, status].filter(Boolean).join(', ');
	});
</script>

<button
	class={['stamp', tier?.metal, { active }]}
	onclick={onselect}
	style:--tilt="{tilt}deg"
	style:--pm-tilt="{pmTilt}deg"
	style:--pm-x="{pmX}px"
	style:--pm-y="{pmY}px"
	style:--pm-s={pmScale}
	style:--pm-ink={pmInk}
	aria-pressed={active}
	aria-label={label}
	data-x="Stamp"
	data-sfx="stamp"
>
	<!-- the sheet holds paper and postmark together, so a smaller stamp shrinks as one -->
	<span class="sheet palette-fixed">
		<!-- the edge wraps only the paper, so the outline follows the perforation, not the postmark -->
		<span class="edge">
			<span class="paper" style:clip-path={PAPER_CLIP}>
				{#if design}<StampArt {design} class="pic" />{/if}
				<span class="code">{place.code}</span>
				<span class="name">{place.name}</span>
				<span class="pixel meta">{placeStatus(place)}</span>
			</span>
		</span>
		<!--
		A circular date stamp: the place on the top arc, the continent on the bottom,
		both centered; the tier or the trips in the middle. The filter roughens the
		edges and leaves gaps where the rubber did not take ink, seeded per stamp.
	-->
		<svg class="postmark" viewBox="0 0 100 100" aria-hidden="true">
			<defs>
				<filter
					id="ink-{uid}"
					x="-6%"
					y="-6%"
					width="112%"
					height="112%"
					color-interpolation-filters="sRGB"
				>
					<feTurbulence
						type="fractalNoise"
						baseFrequency="0.9"
						numOctaves="2"
						{seed}
						result="grain"
					/>
					<feDisplacementMap
						in="SourceGraphic"
						in2="grain"
						scale="2.4"
						xChannelSelector="R"
						yChannelSelector="G"
						result="rough"
					/>
					<feTurbulence
						type="fractalNoise"
						baseFrequency="0.06"
						numOctaves="2"
						seed={seed + 11}
						result="blot"
					/>
					<feColorMatrix
						in="blot"
						type="matrix"
						values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.2 0 0 0 -0.95"
						result="ink"
					/>
					<feComposite in="rough" in2="ink" operator="in" />
				</filter>
				<path id="pm-top-{uid}" d="M17 50 A33 33 0 0 1 83 50" />
				<path id="pm-bottom-{uid}" d="M9 50 A41 41 0 0 0 91 50" />
			</defs>
			<g filter="url(#ink-{uid})">
				<circle cx="50" cy="50" r="46" />
				<circle cx="50" cy="50" r="27" />
				<circle class="dot" cx="9.5" cy="50" r="2" />
				<circle class="dot" cx="90.5" cy="50" r="2" />
				<text>
					<textPath href="#pm-top-{uid}" startOffset="50%" text-anchor="middle">
						{place.name.toUpperCase()}
					</textPath>
				</text>
				<text>
					<textPath href="#pm-bottom-{uid}" startOffset="50%" text-anchor="middle">
						{place.continent.toUpperCase()}
					</textPath>
				</text>
				<text
					x="50"
					y="50"
					text-anchor="middle"
					dominant-baseline="central"
					class={['mid', { word: !!tier }]}
				>
					{mid}
				</text>
			</g>
		</svg>
	</span>
</button>

<style>
	/*
	 * --stamp-k shrinks the whole stamp from outside: the box takes the smaller size and
	 * the drawing inside is scaled as one, at the size it was designed (a phone's belt and
	 * album, Offscreen).
	 */
	.stamp {
		position: relative;
		display: block;
		width: calc(136px * var(--stamp-k, 1));
		height: calc(176px * var(--stamp-k, 1));
		text-align: left;
		transform: rotate(var(--tilt));
		transition: transform 160ms steps(3);
		/* stock: cream unless the place is gold, silver or bronze */
		--stock: var(--obj-cream);
		--stock-light: var(--obj-cream);
		--stock-dark: var(--obj-cream-dark);
		--meta: var(--obj-muted);
	}
	.stamp.gold {
		--stock: var(--obj-gold);
		--stock-light: var(--obj-gold-light);
		--stock-dark: var(--obj-gold-dark);
	}
	.stamp.silver {
		--stock: var(--obj-silver);
		--stock-light: var(--obj-silver-light);
		--stock-dark: var(--obj-silver-dark);
	}
	.stamp.bronze {
		--stock: var(--obj-bronze);
		--stock-light: var(--obj-bronze-light);
		--stock-dark: var(--obj-bronze-dark);
	}
	.stamp.gold,
	.stamp.silver,
	.stamp.bronze {
		--meta: var(--obj-ink);
	}
	.stamp.active {
		transform: rotate(0deg) translateY(-6px);
	}
	/* a mouse only: a finger leaves its hover behind, and the stamp stayed up */
	@media (hover: hover) {
		.stamp:hover {
			transform: rotate(0deg) translateY(-6px);
		}
	}
	/*
	 * The drawing: its perforated edge and its inked postmark are filters, the costliest
	 * things on the page to draw. So it is drawn once, on a layer of its own, out of the
	 * palette's reach (.palette-fixed): a palette change or the stamp lifting leaves it as
	 * it is. Safari drew every stamp again on every palette change, wherever the page was.
	 */
	.sheet {
		position: relative;
		display: block;
		width: 136px;
		scale: var(--stamp-k, 1);
		transform-origin: 0 0;
		color: var(--obj-ink);
		will-change: transform;
	}
	/* 17u × 22u, perforated with 5 px teeth */
	.paper {
		--r: 5px;
		position: relative;
		display: flex;
		flex-direction: column;
		width: 136px;
		height: 176px;
		padding: calc(var(--r) * 3);
		/* metal: a hard-edged shine band, no blur, like a foil print */
		background: linear-gradient(
			125deg,
			var(--stock-light) 0 22%,
			var(--stock) 22% 40%,
			var(--stock-light) 40% 46%,
			var(--stock) 46% 100%
		);
		color: var(--obj-ink);
		/* the perforation is the clip-path set inline, PERFORATION above */
	}
	/*
	 * a 1 px line in the stock's dark tone traces the perforated shape, the same on all
	 * four sides. No cast shadow: in the belt the next stamp covers the right side, so a
	 * shadow showed only along the bottom, as a second row of teeth (Carlos, 26 Dec 2026).
	 */
	.edge {
		display: block;
		filter: drop-shadow(1px 0 0 var(--stock-dark)) drop-shadow(-1px 0 0 var(--stock-dark))
			drop-shadow(0 1px 0 var(--stock-dark)) drop-shadow(0 -1px 0 var(--stock-dark));
	}
	/* no frame: the perforation is the only edge */
	.paper > :global(*) {
		position: relative;
		z-index: 1;
	}
	/* a glint crosses the metal on hover, in steps */
	.stamp:is(.gold, .silver, .bronze) .paper::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 2;
		background: linear-gradient(
			125deg,
			#0000 0 42%,
			color-mix(in srgb, var(--obj-paper) 55%, transparent) 42% 50%,
			#0000 50%
		);
		background-size: 300% 100%;
		background-position: 100% 0;
		pointer-events: none;
	}
	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		.stamp:is(.gold, .silver, .bronze):hover .paper::after {
			animation: glint 560ms steps(7) both;
		}
	}
	@keyframes glint {
		to {
			background-position: 0 0;
		}
	}
	.stamp.active .paper {
		background: color-mix(in srgb, var(--obj-yellow) 28%, var(--stock));
	}
	/* the picture: flag construction and colors, Bauhaus shapes */
	.paper :global(.pic) {
		display: block;
		width: 100%;
		height: auto;
		outline: 1px solid color-mix(in srgb, var(--obj-ink) 18%, transparent);
	}
	.code {
		margin-top: 8px;
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: 1.625rem;
		line-height: 1;
		letter-spacing: -0.04em;
	}
	.name {
		margin-top: 4px;
		font-weight: 600;
		font-size: 0.8125rem;
		line-height: 1.15;
		text-wrap: balance;
	}
	.meta {
		margin-top: 2px;
		color: var(--meta);
		text-transform: none;
		line-height: 1.25;
	}
	/*
	 * The cancellation: inside the stamp, over the corner of the design, as a
	 * post office would strike it. Inked, not ghosted: multiply keeps the paper
	 * and the flag colors showing through the strokes.
	 */
	.postmark {
		position: absolute;
		right: calc(var(--pm-x) + 2px);
		top: var(--pm-y);
		z-index: 3;
		width: 62px;
		height: 62px;
		transform: rotate(var(--pm-tilt)) scale(var(--pm-s));
		fill: none;
		stroke: var(--obj-ink);
		stroke-width: 2.6;
		opacity: var(--pm-ink);
		mix-blend-mode: multiply;
		pointer-events: none;
		overflow: visible;
	}
	.postmark .dot {
		fill: var(--obj-ink);
		stroke: none;
	}
	.postmark text {
		fill: var(--obj-ink);
		stroke: none;
		font-family: var(--font-inside);
		font-size: 10px;
		letter-spacing: 0.06em;
	}
	.postmark .mid {
		font-size: 15px;
	}
	.postmark .mid.word {
		font-size: 8.5px;
	}
</style>
