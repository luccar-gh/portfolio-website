<script lang="ts">
	import { hasWebGL } from '#lib/three/gl.ts';
	import type { Component } from 'svelte';
	import SectionHead from './SectionHead.svelte';
	import Spec from '#lib/clear/Spec.svelte';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { turnLeft, turnRight } from '#lib/pixel/sprites.ts';
	import { method } from '#lib/content/method.ts';
	import { bricksPlaced, getCar, voxelsRemaining, DIMS, type View } from '#lib/three/car.ts';
	import { phone } from '#lib/state/phone.svelte.ts';

	let section = $state<HTMLElement>();
	let stage = $state<HTMLElement>();

	let mode = $state<'then' | 'now'>('now');
	let t = $state(0);
	let playing = $state(false);
	type SceneProps = {
		mode: 'then' | 'now';
		t: number;
		yaw: number;
		pitch: number;
		instant: boolean;
		onview?: (v: View) => void;
	};
	let Sculpture = $state<Component<SceneProps> | null>(null);
	let failed = $state(false);
	let reduce = $state(false);

	const DURATION = { then: 12000, now: 4500 };

	/* ---------- orbit: drag the car, or turn it a quarter at a time ---------- */

	const ISO = { yaw: 45, pitch: (Math.atan(1 / Math.SQRT2) * 180) / Math.PI }; // 35.26°
	let yaw = $state(ISO.yaw);
	let pitch = $state(ISO.pitch);
	let view = $state<View>({ ...ISO, calls: 0 });
	let drag: { id: number; x: number; y: number; yaw: number; pitch: number } | null = null;
	let grabbing = $state(false);
	/** how far the last press travelled, so a tap is told from a turn */
	let travel = 0;
	$effect(() => phone.watch());
	const clampPitch = (p: number) => Math.min(85, Math.max(5, p));

	function down(e: PointerEvent) {
		if (!Sculpture || failed || e.button !== 0) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
		travel = 0;
		grabbing = true;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		travel = Math.max(travel, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
		yaw = drag.yaw - (e.clientX - drag.x) * 0.4;
		pitch = clampPitch(drag.pitch + (e.clientY - drag.y) * 0.3);
	}
	function up(e: PointerEvent) {
		if (drag && e.pointerId === drag.id) drag = null;
		grabbing = false;
	}
	/** Fez-style quarter turns, snapped to the isometric angles. */
	function quarter(dir: 1 | -1) {
		yaw = ISO.yaw + 90 * (Math.round((yaw - ISO.yaw) / 90) + dir);
		pitch = ISO.pitch;
	}
	/** Back to the isometric view, the short way round. */
	function iso() {
		if (isIso) return;
		yaw = ISO.yaw + 360 * Math.round((yaw - ISO.yaw) / 360);
		pitch = ISO.pitch;
	}
	const isIso = $derived(
		Math.abs((((yaw - ISO.yaw) % 360) + 360) % 360) < 0.5 && Math.abs(pitch - ISO.pitch) < 0.5
	);

	/* the axis gizmo: world axes as the camera sees them */
	const gizmo = $derived.by(() => {
		const a = (view.yaw * Math.PI) / 180;
		const e = (view.pitch * Math.PI) / 180;
		const right = [Math.cos(a), 0, -Math.sin(a)];
		const upv = [-Math.sin(e) * Math.sin(a), Math.cos(e), -Math.sin(e) * Math.cos(a)];
		const toward = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
		return (
			[
				{ n: 'X', k: 0, tone: 'red' },
				{ n: 'Y', k: 1, tone: 'yellow' },
				{ n: 'Z', k: 2, tone: 'blue' }
			] as const
		)
			.map((ax) => ({
				...ax,
				x: right[ax.k] * 28,
				y: -upv[ax.k] * 28,
				depth: toward[ax.k],
				color: `var(--c-${ax.tone})`,
				text: `var(--c-on-${ax.tone})`
			}))
			.sort((p, q) => p.depth - q.depth);
	});
	const deg = (n: number) => `${Math.round(((n % 360) + 360) % 360)}°`;
	// now first: it is the point; then is there for contrast
	const modes = [
		{ id: 'now' as const, ...method.now },
		{ id: 'then' as const, ...method.then }
	];

	/*
	 * Three.js loads when the stage gets close, and only once the visitor has scrolled:
	 * on a wide screen the stage starts right at the fold, and a first visit should not
	 * pay for a car nobody has looked at yet. It plays once it is both loaded and seen.
	 */
	$effect(() => {
		if (!stage) return;
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		let started = false;
		let inView = false;
		const start = () => {
			if (started || !inView || !Sculpture) return;
			started = true;
			if (reduce) t = 1;
			else playing = true;
		};
		const near = new IntersectionObserver(
			async ([e]) => {
				if (!e.isIntersecting) return;
				near.disconnect();
				if (!hasWebGL()) {
					failed = true;
					return;
				}
				try {
					Sculpture = (await import('#lib/three/Sculpture.svelte')).default;
					start();
				} catch {
					failed = true;
				}
			},
			{ rootMargin: '400px' }
		);
		const seen = new IntersectionObserver(
			([e]) => {
				inView = e.isIntersecting;
				start();
			},
			{ threshold: 0.45 }
		);
		const go = () => near.observe(stage!);
		if (scrollY > 0) go();
		else addEventListener('scroll', go, { once: true, passive: true });
		seen.observe(stage);
		return () => {
			removeEventListener('scroll', go);
			near.disconnect();
			seen.disconnect();
		};
	});

	$effect(() => {
		if (!playing) return;
		let last = performance.now();
		let raf = requestAnimationFrame(function step(now) {
			t = Math.min(1, t + (now - last) / DURATION[mode]);
			last = now;
			if (t >= 1) {
				playing = false;
				return;
			}
			raf = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(raf);
	});

	// arrows move between the two ways and pick the one they land on
	function arrows(e: KeyboardEvent) {
		if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
		e.preventDefault();
		const next = mode === 'now' ? 'then' : 'now';
		setMode(next);
		const i = modes.findIndex((m) => m.id === next);
		(e.currentTarget as HTMLElement).parentElement
			?.querySelectorAll<HTMLElement>('[role="radio"]')
			[i]?.focus();
	}

	function setMode(m: 'then' | 'now') {
		if (m === mode) return;
		mode = m;
		t = 0;
		playing = !reduce;
		if (reduce) t = 1;
	}

	function togglePlay() {
		if (t >= 1) t = 0;
		playing = !playing;
	}

	/*
	 * A phone has no timeline and no turn buttons (Carlos, 26 Dec 2026: the short version is
	 * the car and the three steps). A tap on the car plays it again from the start; a drag
	 * still turns it.
	 */
	function replay() {
		if (!Sculpture) return;
		t = reduce ? 1 : 0;
		playing = !reduce;
	}
	function tapCar() {
		if (phone.on && travel < 8) replay();
	}
	function keyCar(e: KeyboardEvent) {
		if (!phone.on || (e.key !== 'Enter' && e.key !== ' ')) return;
		e.preventDefault();
		replay();
	}

	// what the timeline says out loud when it stops (counting 12k voxels every frame
	// of playback would cost more than it tells)
	const progress = $derived.by(() => {
		if (!Sculpture || playing) return undefined;
		const v = getCar();
		if (mode === 'then')
			return `brick ${bricksPlaced(v, t).toLocaleString('en')} of ${v.buildCount.toLocaleString('en')}`;
		return `${voxelsRemaining(v, t).toLocaleString('en')} voxels`;
	});

	const playLabel = $derived(playing ? 'Pause' : t >= 1 ? 'Replay' : 'Play');
</script>

<section id="method" class="method" data-section data-x="Method" bind:this={section}>
	<div class="wrap">
		<!-- the lede with the title, as every section opens; the switch, the car and its
		     controls under it are one instrument, and take the whole width -->
		<SectionHead n="02" title={method.title} lede={method.lede} {section} />

		<div class="cols body">
			<!-- the switch on top, the car, then its controls: beside each other from lg, where
			     the canvas spans both rows and is exactly as tall as everything to its left -->
			<div class="side top col-span-4 md:col-span-8 lg:col-span-4">
				<div class="seg" role="radiogroup" aria-label="Way of building">
					{#each modes as m (m.id)}
						<button
							role="radio"
							aria-checked={mode === m.id}
							tabindex={mode === m.id ? 0 : -1}
							class={['opt', m.id]}
							onclick={() => setMode(m.id)}
							onkeydown={arrows}
						>
							<span class="pixel lbl">{m.label}</span>
							<span class="ttl">{m.title}</span>
							<span class="pixel nm">{m.name}</span>
						</button>
					{/each}
				</div>

				<!-- both ways are printed in the same place and only the chosen one shows, so the
				     space is the larger of the two and nothing below moves when you switch -->
				<div class="swap">
					{#each modes as m (m.id)}
						<div
							class={['pane', { on: mode === m.id }]}
							aria-hidden={mode !== m.id}
							inert={mode !== m.id}
						>
							<ol class="steps" aria-label="{m.name}, in three steps">
								{#each m.steps as s (s.n)}
									<li>
										<span class="pixel n">{s.n}</span>
										<span class="sn">{s.name}</span>
										<span class="st">{s.text}</span>
									</li>
								{/each}
							</ol>
							<p class="copy">{m.text}</p>
						</div>
					{/each}
				</div>
			</div>

			<div class="stagecol col-span-4 md:col-span-8 lg:col-span-8 lg:col-start-5 lg:row-span-2">
				<div class="stage" bind:this={stage} data-x="SculptureStage" data-no-palette>
					{#if Sculpture && !failed}
						<!-- drag to orbit; the ⟲ ⟳ buttons are the keyboard way to turn it. On a phone,
						     where those buttons go, the car is the button: a tap plays it again -->
						<!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes a tab stop only as a button) -->
						<div
							class={['view', { grabbing }]}
							role={phone.on ? 'button' : 'img'}
							tabindex={phone.on ? 0 : undefined}
							aria-label={phone.on
								? `A white 911 in bricks on a modeling grid. ${playLabel === 'Pause' ? 'Playing' : 'Tap to play it again'}.`
								: 'A white 911 in bricks on a modeling grid. Drag to orbit.'}
							onclick={tapCar}
							onkeydown={keyCar}
							onpointerdown={down}
							onpointermove={move}
							onpointerup={up}
							onpointercancel={up}
							onlostpointercapture={up}
						>
							<Sculpture
								{mode}
								{t}
								{yaw}
								{pitch}
								instant={reduce}
								onview={(next) => (view = next)}
							/>
						</div>
						<svg class="gizmo" viewBox="-44 -44 88 88" aria-hidden="true">
							{#each gizmo as ax (ax.n)}
								<rect
									x={-ax.x - 3}
									y={-ax.y - 3}
									width="6"
									height="6"
									fill="var(--c-bg)"
									stroke={ax.color}
									stroke-width="1.5"
								/>
							{/each}
							{#each gizmo as ax (ax.n)}
								<line x1="0" y1="0" x2={ax.x} y2={ax.y} stroke={ax.color} stroke-width="2" />
								<rect x={ax.x - 8} y={ax.y - 8} width="16" height="16" fill={ax.color} />
								<text x={ax.x} y={ax.y + 4} fill={ax.text} text-anchor="middle">{ax.n}</text>
							{/each}
						</svg>
					{:else}
						<div class="fallback pixel">
							{failed
								? 'This scene needs WebGL. It shows a block of bricks carved down until a white 911 remains.'
								: 'Loading bricks…'}
						</div>
					{/if}
					<div class="stage-spec">
						<Spec target={stage} kind="size" prefix="canvas · " />
						<span class="pixel s">
							orthographic · yaw {deg(view.yaw)} · pitch {deg(view.pitch)} · {DIMS.w}×{DIMS.h}×{DIMS.d}
							grid{view.calls ? ` · ${view.calls} draw calls` : ''}
						</span>
					</div>
				</div>
			</div>

			<div class="side bottom col-span-4 md:col-span-8 lg:col-span-4 lg:col-start-1 lg:row-start-2">
				<label class="scrub">
					<span class="pixel">Timeline</span>
					<input
						type="range"
						min="0"
						max="1"
						step="0.001"
						bind:value={t}
						oninput={() => (playing = false)}
						disabled={!Sculpture}
						aria-valuetext={progress}
					/>
				</label>

				<!-- last, so their bottom edge is the canvas's bottom edge; as wide as the timeline -->
				<div class="controls">
					<!-- Play, Pause and Replay are printed in one cell, so the label never jumps -->
					<button class="pxbtn play" onclick={togglePlay} disabled={!Sculpture}>
						{#each ['Play', 'Pause', 'Replay'] as l (l)}
							<span class={{ on: playLabel === l }} aria-hidden={playLabel !== l}>{l}</span>
						{/each}
					</button>
					<button
						class="pxbtn turn"
						onclick={() => quarter(-1)}
						disabled={!Sculpture}
						aria-label="Rotate left"
					>
						<Pixels map={turnLeft} colors={{ k: 'currentColor' }} size={2} />
					</button>
					<button
						class="pxbtn turn"
						onclick={() => quarter(1)}
						disabled={!Sculpture}
						aria-label="Rotate right"
					>
						<Pixels map={turnRight} colors={{ k: 'currentColor' }} size={2} />
					</button>
					<button
						class="pxbtn"
						onclick={iso}
						disabled={!Sculpture}
						aria-disabled={isIso}
						title="Back to the isometric view"
					>
						Reset
					</button>
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.method {
		position: relative;
		padding-block: var(--section-pad);
	}
	.body {
		row-gap: calc(var(--spacing) * 4);
	}
	/* two cards: now is the big one and comes first; then is the footnote. A phone makes
	   them one small switch, below */
	.seg {
		display: grid;
		grid-template-columns: 3fr 2fr;
		gap: 8px;
	}
	.opt {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
		padding: 12px 16px 16px;
		text-align: left;
		color: var(--c-ink);
		border: 1px solid var(--c-ink);
		background: var(--c-bg);
	}
	.opt .lbl,
	.opt .nm {
		text-transform: uppercase;
		color: inherit;
	}
	.opt .nm {
		color: var(--c-muted);
	}
	.ttl {
		font-weight: 700;
		font-size: 1.125rem;
		line-height: 1.5rem;
		letter-spacing: -0.015em;
	}
	.opt.now .ttl {
		font-size: 1.5rem;
		line-height: 1.75rem;
		letter-spacing: -0.025em;
	}
	.opt.then {
		border-style: dashed;
		align-self: end;
	}
	@media (hover: hover) {
		.opt:not([aria-checked='true']):hover {
			background: var(--c-surface);
		}
	}
	@media (hover: none) {
		.opt:not([aria-checked='true']):active {
			background: var(--c-surface);
		}
	}
	.opt[aria-checked='true'] {
		background: var(--c-ink);
		color: var(--c-bg);
		border-style: solid;
		/* an ink-filled control casts redline, not ink (docs/design-system.md §5) */
		box-shadow: 4px 4px 0 var(--c-redline);
	}
	.opt[aria-checked='true'] .nm {
		color: inherit;
	}
	.swap {
		display: grid;
		margin-top: calc(var(--spacing) * 3);
	}
	.pane {
		grid-area: 1 / 1;
		visibility: hidden;
	}
	.pane.on {
		visibility: visible;
	}
	.steps {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.steps li {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.steps .n {
		color: var(--c-muted);
	}
	.sn {
		font-weight: 700;
	}
	.st {
		font-size: 0.875rem;
		line-height: 1.25rem;
		color: var(--c-muted);
	}
	/* margin to margin over the car on a tablet (Carlos, 29 Dec 2026); held to a line's
	   length only on a desktop, in the column beside the car */
	.copy {
		margin-top: calc(var(--spacing) * 3);
		color: var(--c-muted);
	}
	@media (min-width: 60rem) {
		.copy {
			max-width: 42ch;
		}
	}
	/*
	 * A phone: the short version. The two cards become one switch of two halves, the
	 * label and the name on one line; the three steps say the rest, and the sentence under
	 * them waits for a wider screen. No timeline and no buttons under the car: a tap on
	 * the car plays it again.
	 */
	@media (max-width: 43.98rem) {
		.seg {
			grid-template-columns: 1fr 1fr;
			gap: 0;
		}
		.opt,
		.opt.then {
			flex-direction: row;
			flex-wrap: wrap;
			align-items: baseline;
			align-self: stretch;
			gap: 0 8px;
			padding: 12px;
		}
		.opt.then {
			border-left: 0;
		}
		.opt .ttl {
			display: none;
		}
		.opt[aria-checked='true'] {
			box-shadow: none;
		}
		.copy,
		.bottom {
			display: none;
		}
		/* a full unit between the three, so one step's last word never reaches the next
		   (Carlos, 26 Dec 2026) */
		.steps {
			column-gap: calc(var(--spacing) * 3);
		}
	}
	.controls {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
		margin-top: calc(var(--spacing) * 2);
	}
	.controls .pxbtn {
		min-height: 40px;
		display: grid;
		place-items: center;
	}
	/* the turn arrows are pixel icons at 2 px a pixel, 24 px square */
	.controls .turn :global(svg) {
		display: block;
	}

	.play span {
		grid-area: 1 / 1;
		visibility: hidden;
	}
	.play span.on {
		visibility: visible;
	}
	.scrub {
		display: grid;
		gap: 8px;
		margin-top: calc(var(--spacing) * 2);
		color: var(--c-muted);
	}
	input[type='range'] {
		appearance: none;
		width: 100%;
		height: 24px;
		background: transparent;
	}
	/*
	 * The line is drawn across the middle of a track as tall as the slider, so it sits at
	 * the same height in every browser: the height Kai stands on (feetOn in world.ts). A
	 * 2 px track went where each browser put it, and Kai stood on the slider's box, over
	 * the line, in the air (Carlos, 29 Dec 2026).
	 */
	input[type='range']::-webkit-slider-runnable-track {
		height: 24px;
		background: linear-gradient(var(--c-ink), var(--c-ink)) center / 100% 2px no-repeat;
	}
	input[type='range']::-moz-range-track {
		height: 24px;
		background: linear-gradient(var(--c-ink), var(--c-ink)) center / 100% 2px no-repeat;
	}
	input[type='range']::-webkit-slider-thumb {
		appearance: none;
		width: 12px;
		height: 16px;
		/* centered on the line: (24 - 16) / 2 */
		margin-top: 4px;
		background: var(--c-red);
		border: 1px solid var(--c-ink);
		border-radius: 0;
	}
	input[type='range']::-moz-range-thumb {
		width: 12px;
		height: 16px;
		background: var(--c-red);
		border: 1px solid var(--c-ink);
		border-radius: 0;
	}
	/* the floor grid and the axes are drawn in 3D by the scene */
	.stage {
		position: relative;
		aspect-ratio: 1 / 0.95;
		max-height: 720px;
		width: 100%;
		border: 1px solid var(--c-line);
		/* the viewport has its own 3D floor grid: the page's mat stops at its edge */
		background: var(--c-bg);
	}
	/* beside the words and controls, the canvas is exactly as tall as both together */
	@media (min-width: 60rem) {
		.stagecol {
			position: relative;
		}
		.stage {
			position: absolute;
			inset: 0;
			aspect-ratio: auto;
			max-height: none;
		}
	}
	.view {
		position: absolute;
		inset: 0;
		z-index: 1;
		touch-action: pan-y;
		cursor: grab;
	}
	.view.grabbing {
		cursor: grabbing;
	}
	.gizmo {
		position: absolute;
		top: 12px;
		right: 12px;
		z-index: 2;
		width: 88px;
		height: 88px;
		pointer-events: none;
		overflow: visible;
	}
	/* phones: the gizmo goes low, out of the car's way */
	@media (max-width: 43.99rem) {
		.gizmo {
			top: auto;
			bottom: 8px;
			right: 8px;
			width: 64px;
			height: 64px;
		}
	}
	.gizmo text {
		font-family: var(--font-inside);
		font-size: 11px;
	}
	.stage :global(canvas) {
		position: relative;
		z-index: 1;
	}
	.fallback {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 24px;
		text-align: center;
		color: var(--c-muted);
		z-index: 1;
		text-transform: none;
	}
	.stage-spec {
		position: absolute;
		left: 12px;
		bottom: 8px;
		right: 12px;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		pointer-events: none;
	}
	.s {
		color: var(--c-redline);
		text-transform: none;
	}
	@media (max-width: 43.99rem) {
		.stage-spec {
			display: none;
		}
	}
</style>
