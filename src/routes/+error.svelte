<!--
	Any error, as a letter on the table that never arrived: an envelope addressed to
	the path you asked for and a rubber stamp that says what happened. Same mat, same
	palettes, same printed-object colors.
-->
<script lang="ts">
	import { page } from '$app/state';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { shape } from '#lib/pixel/sprites.ts';
	import { errors } from '#lib/content/errors.ts';
	import { SITE_URL, profile } from '#lib/content/profile.ts';

	const lost = $derived(page.status === 404);
	const copy = $derived(lost ? errors.notFound : errors.broken);
	const host = SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');
</script>

<svelte:head>
	<title>{page.status} · Carlos Lucero</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="err wrap" data-x="Error">
	<div class="bar">
		<a class="pxbtn" href="/">← {errors.back}</a>
		<span class="pixel muted">Status {page.status}</span>
	</div>

	<div class="cols desk">
		<div class="words col-span-4 md:col-span-8 lg:col-span-5">
			<p class="pixel code" aria-hidden="true">{page.status}</p>
			<h1 class="title">{copy.title}</h1>
			<p class="text">
				{copy.text}{#if !lost}
					<a class="link" href="mailto:{profile.email}">{profile.email}</a>.{/if}
			</p>
			{#if !lost && page.error?.message}
				<p class="pixel muted detail">{page.error.message}</p>
			{/if}
		</div>

		<div class="things col-span-4 md:col-span-8 lg:col-span-7">
			<!-- the letter -->
			<div class="envelope" data-x="Envelope">
				<svg class="flap" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
					<polyline points="0,0 50,34 100,0" />
				</svg>
				<span class="post" aria-hidden="true">
					<Pixels
						map={shape('circle', 10)}
						colors={{ x: 'var(--obj-paper)', o: 'var(--obj-ink)' }}
						size={4}
					/>
				</span>
				<div class="to">
					<span class="pixel muted">To</span>
					<span class="name">Carlos Lucero</span>
					<span class="pixel addr">{host}{page.url.pathname}</span>
				</div>
				<!-- the rubber stamp: what happened, in ink -->
				<svg class="rubber" viewBox="0 0 320 112" role="img" aria-label={copy.stamp.join(', ')}>
					<defs>
						<filter id="err-ink" x="-5%" y="-5%" width="110%" height="110%">
							<feTurbulence
								type="fractalNoise"
								baseFrequency="0.9"
								numOctaves="2"
								seed="7"
								result="n"
							/>
							<feDisplacementMap
								in="SourceGraphic"
								in2="n"
								scale="2.4"
								xChannelSelector="R"
								yChannelSelector="G"
								result="d"
							/>
							<feTurbulence
								type="fractalNoise"
								baseFrequency="0.06"
								numOctaves="2"
								seed="18"
								result="s"
							/>
							<feColorMatrix
								in="s"
								type="matrix"
								values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.2 0 0 0 -0.95"
								result="m"
							/>
							<feComposite in="d" in2="m" operator="in" />
						</filter>
					</defs>
					<g filter="url(#err-ink)">
						<rect x="4" y="4" width="312" height="104" rx="6" class="o" />
						<rect x="13" y="13" width="294" height="86" rx="3" class="i" />
						<text x="160" y="56" text-anchor="middle" class="l1">{copy.stamp[0]}</text>
						<text x="160" y="86" text-anchor="middle" class="l2">{copy.stamp[1]}</text>
					</g>
				</svg>
			</div>
		</div>
	</div>
</main>

<style>
	.err {
		/* the small viewport: on phones 100vh runs under the browser's own bars */
		min-height: 100svh;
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
	.desk {
		margin-top: calc(var(--spacing) * 10);
		row-gap: calc(var(--spacing) * 8);
		align-items: center;
	}
	.code {
		/* whole multiples of the pixel size (11 px), so the face stays on its grid */
		font-size: 66px;
		line-height: 1;
		color: var(--c-redline);
	}
	@media (min-width: 44rem) {
		.code {
			font-size: 110px;
		}
	}
	.title {
		margin-top: calc(var(--spacing) * 2);
		font-family: var(--font-outside-display);
		font-weight: 820;
		font-size: clamp(2.25rem, calc(var(--cw) * 4.6), 4rem);
		line-height: 1;
		letter-spacing: -0.045em;
		text-wrap: balance;
	}
	.text {
		margin-top: calc(var(--spacing) * 3);
		font-size: var(--text-lead);
		line-height: var(--text-lead--line-height);
		max-width: 34ch;
	}
	.detail {
		margin-top: calc(var(--spacing) * 2);
		text-transform: none;
	}

	/* the objects: fixed printed colors, like the stamps and the score sheet */
	.things {
		position: relative;
	}
	.envelope {
		position: relative;
		width: min(100%, 520px);
		aspect-ratio: 520 / 330;
		background: var(--obj-cream);
		color: var(--obj-ink);
		border: 1px solid var(--obj-cream-dark);
		box-shadow: 3px 4px 0 color-mix(in srgb, var(--obj-ink) 22%, transparent);
		transform: rotate(-3deg);
	}
	.flap {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.flap polyline {
		fill: none;
		stroke: var(--obj-cream-dark);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.post {
		position: absolute;
		top: 16px;
		right: 16px;
		display: grid;
		place-items: center;
		width: 64px;
		height: 76px;
		background: var(--obj-blue);
		border: 4px solid var(--obj-paper);
		outline: 1px dashed var(--obj-cream-dark);
	}
	.to {
		position: absolute;
		left: 8%;
		bottom: 14%;
		display: grid;
		gap: 2px;
		max-width: 70%;
	}
	.name {
		font-family: var(--font-outside-display);
		font-weight: 760;
		font-size: 1.5rem;
		letter-spacing: -0.03em;
	}
	.to .muted {
		color: var(--obj-muted);
	}
	.addr {
		text-transform: none;
		overflow-wrap: anywhere;
	}
	.rubber {
		position: absolute;
		left: 22%;
		top: 26%;
		width: 62%;
		transform: rotate(-11deg);
		mix-blend-mode: multiply;
		opacity: 0.88;
	}
	.rubber rect {
		fill: none;
		stroke: var(--obj-red);
	}
	.rubber .o {
		stroke-width: 5;
	}
	.rubber .i {
		stroke-width: 1.5;
	}
	.rubber text {
		fill: var(--obj-red);
		font-family: var(--font-inside);
		text-transform: uppercase;
	}
	.rubber .l1 {
		font-size: 28px;
	}
	.rubber .l2 {
		font-size: 18px;
		letter-spacing: 0.08em;
	}
	@media (max-width: 43.99rem) {
		.things {
			min-height: 0;
			display: grid;
			gap: calc(var(--spacing) * 4);
		}
		/* narrow letter: the stamp lands left of the postage, never under it */
		.rubber {
			left: 5%;
			top: 30%;
			width: 64%;
		}
		.post {
			width: 52px;
			height: 62px;
		}
	}
	/* sized in --cw: it glides with the page while the chat opens or shuts (layout.css) */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .title {
			transition: font-size var(--side-ms) var(--side-ease);
		}
	}
</style>
