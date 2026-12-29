<script module lang="ts">
	/** once a visit: a page that mounts again after the fold shows the name folded */
	let played = false;
</script>

<script lang="ts">
	/*
	 * The name, folded into the domain (profile.fold): a multi-caret edit that deletes,
	 * swaps and joins letters. Negativ coming on for the first time is the kickoff; from
	 * then on the name is folded in every palette until a reload, and changing palettes
	 * while it runs does not stop it. The real headline stays in place, unseen, so the
	 * block keeps the width the paragraph and the buttons take from it, and screen
	 * readers keep the name. Each letter is drawn where the browser sets it, measured.
	 */
	import { tick, untrack } from 'svelte';
	import { profile } from '#lib/content/profile.ts';
	import { carets, trace, type Kind, type Layout, type Letter } from '#lib/design/fold.ts';
	import { palette } from '#lib/state/palette.svelte.ts';

	let { el = $bindable() }: { el?: HTMLElement } = $props();

	/** the rhythm, in ms, stepped like the rest of the page */
	const T = { arm: 220, key: 80, hold: 180, pause: 100, gap: 150 };
	const MOVE: Record<Exclude<Kind, 'key'>, { ms: number; steps: number }> = {
		swap: { ms: 440, steps: 8 },
		join: { ms: 200, steps: 4 }
	};

	const lines = profile.fold.map((states) => ({ states, ...trace(states) }));

	type View = { id: number; ch: string; x: number; on: boolean };
	let mode = $state<'plain' | 'play' | 'folded'>('plain');
	let view = $state<View[][]>(lines.map(() => []));
	let marks = $state<number[][]>(lines.map(() => []));

	const meas: HTMLElement[] = [];
	const refs: Record<number, HTMLElement>[] = lines.map(() => ({}));
	let run = 0;
	let pending = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let moving: Animation[] = [];

	const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	/** three quarters of the name on screen, measured now: an observer's last word can be old */
	function inView() {
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= r.height * 0.75;
	}

	function measure(m: HTMLElement, text: string): Layout {
		m.textContent = text;
		const node = m.firstChild as Text;
		const left = m.getBoundingClientRect().left;
		const r = document.createRange();
		const xs = [...text].map((_, i) => {
			r.setStart(node, i);
			r.setEnd(node, i + 1);
			return r.getBoundingClientRect().left - left;
		});
		return { xs, width: m.getBoundingClientRect().width };
	}

	function show(li: number, frame: Letter[], lay: Layout) {
		const at = new Map(frame.map((l, i) => [l.id, { ch: l.ch, x: lay.xs[i] }]));
		view[li] = view[li].map((v) => {
			const a = at.get(v.id);
			return a ? { ...v, ...a, on: true } : { ...v, on: false };
		});
	}

	function stop() {
		run++;
		clearTimeout(timer);
		for (const a of moving) a.cancel();
		moving = [];
		marks = lines.map(() => []);
	}

	/** straight to the folded name, with no edit to watch */
	function snap() {
		stop();
		pending = false;
		played = true;
		mode = 'folded';
	}

	async function play() {
		stop();
		const token = run;
		const live = () => token === run;
		const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
		played = true;

		// every string of both lines, measured as the browser sets it
		const lays = lines.map((L, li) =>
			L.frames.map((f) => measure(meas[li], f.map((l) => l.ch).join('')))
		);
		// measured: the measure is emptied, so the heading's text is only the name again
		for (const m of meas) m.textContent = '';
		view = lines.map((L) => L.ids.map((id) => ({ id, ch: '', x: 0, on: false })));
		lines.forEach((L, li) => show(li, L.frames[0], lays[li][0]));
		mode = 'play';
		await tick();
		const em = el ? parseFloat(getComputedStyle(el).fontSize) : 16;

		const line = async (li: number) => {
			const { frames, kinds } = lines[li];
			const lay = lays[li];
			for (let s = 0; s < kinds.length; s++) {
				if (!live()) return;
				const kind = kinds[s];
				if (kind === 'key') {
					const c = carets(frames[s], frames[s + 1], lay[s], lay[s + 1]);
					// a run of keystrokes: the carets land first, then type
					if (s === 0 || kinds[s - 1] !== 'key') {
						marks[li] = c.before;
						await wait(T.arm);
						if (!live()) return;
					}
					show(li, frames[s + 1], lay[s + 1]);
					marks[li] = c.after;
					const last = s + 1 === kinds.length || kinds[s + 1] !== 'key';
					await wait(last ? T.hold : T.key);
					if (last) marks[li] = [];
				} else {
					const from = new Map(frames[s].map((l, i) => [l.id, lay[s].xs[i]]));
					show(li, frames[s + 1], lay[s + 1]);
					const { ms, steps } = MOVE[kind];
					const anims = view[li].flatMap((v) => {
						const a = from.get(v.id);
						const node = refs[li][v.id];
						if (!v.on || a === undefined || !node || Math.abs(a - v.x) < 0.5) return [];
						// in a swap, the word going left goes over the other one
						const over = kind === 'swap' && v.x < a - 0.25 * em;
						const path = over
							? [
									{ transform: `translate(${a}px, 0)` },
									{ transform: `translate(${(a + v.x) / 2}px, -0.5em)` },
									{ transform: `translate(${v.x}px, 0)` }
								]
							: [{ transform: `translateX(${a}px)` }, { transform: `translateX(${v.x}px)` }];
						return [node.animate(path, { duration: ms, easing: `steps(${steps}, end)` })];
					});
					moving.push(...anims);
					await Promise.all(anims.map((a) => a.finished)).catch(() => {});
					await wait(T.pause);
				}
			}
		};

		await line(0);
		if (!live()) return;
		await wait(T.gap);
		await line(1);
		if (!live()) return;
		moving = [];
		mode = 'folded';
	}

	/** fold after a beat, if the name is still on screen then; otherwise wait for it */
	function soon(ms: number) {
		pending = false;
		clearTimeout(timer);
		timer = setTimeout(() => (inView() ? play() : (pending = true)), ms);
	}

	/*
	 * The kickoff, once a visit: Negativ came on. The fold starts after a beat, or once
	 * the name is on screen. A page that mounts after it folds as soon as
	 * the name is seen, or shows it folded if the fold already ran.
	 */
	let first = true;
	$effect(() => {
		const seen = palette.negativeSeen;
		untrack(() => {
			const mounting = first;
			first = false;
			if (!seen || mode !== 'plain') return;
			if (played || reduce()) return snap();
			if (!mounting && inView()) soon(300);
			else pending = true;
		});
	});

	$effect(() => {
		if (!el) return;
		const io = new IntersectionObserver(
			([e]) => {
				if (e.intersectionRatio >= 0.75 && pending) soon(300);
			},
			{ threshold: [0, 0.75, 1] }
		);
		io.observe(el);
		// the type changes size with the window: a fold mid-way lands where it was going
		const resize = () => {
			if (mode === 'play') snap();
		};
		addEventListener('resize', resize);
		return () => {
			io.disconnect();
			removeEventListener('resize', resize);
			stop();
		};
	});
</script>

<h1 bind:this={el} class="display name">
	{#each lines as L, li (li)}
		<span class={['line', li === 0 ? 'l1' : 'l2']}>
			<span class={['text', { unseen: mode !== 'plain' }]}>{profile.headline[li]}</span>
			<span class="measure" aria-hidden="true" bind:this={meas[li]}></span>
			{#if mode !== 'plain'}
				<span class="fold" aria-hidden="true" data-fold={mode}>
					{#if mode === 'folded'}
						<span class="ch">{L.states.at(-1)}</span>
					{:else}
						{#each view[li] as v (v.id)}
							<span
								bind:this={refs[li][v.id]}
								class={['ch', { off: !v.on }]}
								style:transform="translateX({v.x}px)"
							>
								{v.ch}
							</span>
						{/each}
						{#each marks[li] as x, k (k)}
							<span class="caret" style:transform="translateX({x}px)"></span>
						{/each}
					{/if}
				</span>
			{/if}
		</span>
	{/each}
</h1>

<style>
	.name {
		display: flex;
		flex-direction: column;
		font-family: var(--font-name);
		font-size: clamp(2.25rem, calc(var(--cw) * 5.2), 4.75rem);
		margin-left: -0.04em;
	}
	/*
	 * Under 960 px the name fills the width it has (Carlos, 27 Dec 2026). "design
	 * engineer." is 6.94 em from the margin (6.982 em, less the 0.04 em it starts left of
	 * it) in Helvetica Neue and in the name's Schibsted (fonts.css), so at 0.142 em to the
	 * px it ends 1.4 % short of the edge.
	 *   stacked, under 744 px: margin to margin, 47 px at 375, at most 56;
	 *   beside the prompt box, 744 to 960 px: half the columns, at most 50, the size the
	 *   desktop layout starts at.
	 */
	@media (max-width: 43.98rem) {
		.name {
			font-size: min(3.5rem, calc((100vw - var(--margin) * 2) * 0.142));
		}
	}
	@media (min-width: 44rem) and (max-width: 46.49rem) {
		.name {
			font-size: 3.5rem;
		}
	}
	@media (min-width: 46.5rem) and (max-width: 59.99rem) {
		.name {
			font-size: min(
				3.125rem,
				calc(((100vw - var(--margin) * 2) / 2 - var(--spacing) * 1.5) * 0.142)
			);
		}
	}
	.line {
		position: relative;
	}
	.l2 {
		color: var(--c-muted);
	}
	/* there for its size and for screen readers while the fold is drawn over it */
	.unseen {
		opacity: 0;
	}
	.measure {
		position: absolute;
		top: 0;
		left: 0;
		visibility: hidden;
		white-space: pre;
		pointer-events: none;
	}
	.fold {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.ch {
		position: absolute;
		top: 0;
		left: 0;
		white-space: pre;
	}
	.off {
		visibility: hidden;
	}
	/* the caret: one per edit, in the redline color, as tall as a capital */
	.caret {
		position: absolute;
		top: 0.07em;
		left: -1px;
		width: max(2px, 0.05em);
		height: 0.72em;
		background: var(--c-redline);
	}
	/* sized in --cw: it glides with the page while the chat opens or shuts (layout.css) */
	@media (prefers-reduced-motion: no-preference) {
		:global(html.side-moving) .name {
			transition: font-size var(--side-ms) var(--side-ease);
		}
	}
</style>
