<!--
	Kai, the companion (named by Carlos, 29 Dec 2026): a small creature that comes down the
	page with the reader, always standing on something. When the page scrolls its floor
	away it jumps to another one ahead (motion.ts finds it, world.ts tells it what is
	solid), faster the faster the scroll. It takes the form of the palette (forms.ts), with
	a flash between two. A desktop only: a phone keeps the page as it was.

	Now and then, standing in sight on the page, a small bubble says it can be asked (three
	times at most, 45 s apart, and never again once the chat has been opened; Carlos,
	29 Dec 2026). A click on it opens the chat behind the ruler (chat/Panel.svelte): it jumps over and
	lives on the chat's question field while that is open, its mouth moving while an answer
	is written out. When the chat shuts it jumps back onto the page.

	On the page it lives in document coordinates, inside the body, so the page carries it as
	it scrolls and nothing runs while it stands; in the chat it is fixed to the window.
	Reduced motion: it appears where it would have landed, and stands still.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import Pixels from '#lib/pixel/Pixels.svelte';
	import { palette } from '#lib/state/palette.svelte.ts';
	import { side } from '#lib/state/side.svelte.ts';
	import { conversation } from '#lib/chat/conversation.svelte.ts';
	import { isDark } from '#lib/design/palettes.ts';
	import { sfx } from '#lib/sound/sfx.svelte.ts';
	import { forms, FORM_OF, frame, silhouette, W, H, type Form, type Pose } from './forms.ts';
	import {
		band,
		around,
		columns,
		glide,
		hurry,
		jump,
		nearest,
		perch,
		roomAt,
		type Point
	} from './motion.ts';
	import { ceiling, feetOn, look } from './world.ts';

	let el = $state<HTMLDivElement>();
	/** px per pixel of the sprite */
	const cell = 3;
	let form = $state<Form>(forms[FORM_OF[palette.current.id]]);
	let pose = $state<Pose>('stand');
	let flash = $state(false);
	/** -1 as drawn (tail to the right, going left), 1 mirrored */
	let facing = $state(-1);
	let shown = $state(false);
	let bob = $state(0);
	/** in the chat: fixed to the window, standing on the question field */
	let docked = $state(false);
	/** the bubble that says it can be asked, and which way it opens from its head */
	let hint = $state(false);
	let hintLeft = $state(false);

	const map = $derived(flash ? silhouette(frame(form, 'stand')) : frame(form, pose));
	/* the bubble's tail, pointing down at its head: page UI, so the page's colors */
	const TAIL = ['obbbbbo', '.obbbo.', '..obo..', '...o...'];
	const TAIL_COLORS = { o: 'var(--c-ink)', b: 'var(--c-bg)' };
	const colors = $derived(
		flash ? { f: isDark(palette.current) ? 'var(--obj-paper)' : 'var(--obj-ink)' } : form.colors
	);

	/** feet: in document coordinates on the page, in the window's when docked */
	let feet: Point = { x: 0, y: 0 };
	/** what it stands on, and how far below its top */
	let on: Element | null = null;
	let below = 0;
	let flying = false;
	let reduce = $state(false);
	const wide = () => matchMedia('(min-width: 60rem)').matches;

	/* the scroll: which way and how fast (px per ms), smoothed */
	let lastY = 0;
	let lastT = 0;
	let speed = 0;
	let dir = 0;

	const lift = () => (form.floats ? 3 * cell + bob : 0);

	function place(p: Point, snap = false) {
		feet = p;
		if (!el) return;
		const x = snap ? Math.round(p.x / cell) * cell : p.x;
		const y = snap ? Math.round(p.y / cell) * cell : p.y;
		el.style.transform = `translate3d(${x - (W * cell) / 2}px, ${y - H * cell - lift()}px, 0)`;
	}

	/** the body it needs room for: the sprite less its empty margins */
	const body = () => ({ w: 16 * cell, h: (H - 1) * cell });

	/** after a look found nowhere to go, the next one waits a moment */
	let rest = 0;

	/**
	 * look for a floor ahead (dir 1 down the page, -1 up, 0 anywhere) and jump to it; homing
	 * (back from the chat), the floor nearest to it, followed while the page still glides,
	 * landing where that floor ends up; shy, anywhere but on a thing that turns
	 */
	function go(way: number, homing = false, shy = false) {
		if (docked || !wide() || performance.now() < rest) return;
		const probe = look();
		const h = innerHeight;
		const top = ceiling();
		const size = body();
		const ruler = 20;
		// the page's left edge in the window: past the chat while it is still there, shutting
		const shift = Math.max(
			0,
			document.body.getBoundingClientRect().left,
			document.querySelector('#side-chat')?.getBoundingClientRect().right ?? 0
		);
		const left = shift + ruler + size.w / 2 + 8;
		const right = innerWidth - size.w / 2 - 8;
		const pageLeft = () => document.body.getBoundingClientRect().left;
		const now = { x: (feet.x || innerWidth * 0.7) + pageLeft(), y: feet.y - scrollY };
		const xs = columns(left, right, now.x, 6, Math.random());
		const away = (p: Point) => !!on && probe.on(p.x, p.y + 1) === on;
		const turns = (p: Point) => !!probe.on(p.x, p.y + 1)?.closest(TURNS);
		const off = (p: Point) => away(p) || turns(p);
		// it wanders: each jump leans a little left or right of where it stands
		const lean = { x: now.x + (Math.random() - 0.5) * Math.min(640, right - left), y: now.y };
		// back from the chat, the shortest hop there is: a long one across a page that is
		// still gliding looked lost (Carlos, 29 Dec 2026)
		const near = { ...band(0, h, top, size.h, speed), aim: now.y };
		const spot = homing
			? (perch(probe, around(left, right, now.x), near, now, size, undefined, 1) ??
				perch(probe, xs, near, now, size, undefined, 1))
			: ((shy
					? (perch(probe, xs, band(way, h, top, size.h, speed), lean, size, off) ??
						perch(probe, xs, band(0, h, top, size.h, speed), lean, size, off))
					: null) ??
				perch(probe, xs, band(way, h, top, size.h, speed), lean, size, away) ??
				perch(probe, xs, band(0, h, top, size.h, speed), lean, size, away));
		if (!spot) {
			rest = performance.now() + 300;
			return;
		}
		const floor = probe.on(spot.x, spot.y + 1);
		const y = floor ? feetOn(floor, spot.x, spot.y) : spot.y;
		const to = { x: spot.x - pageLeft(), y: y + scrollY };
		let track: Track | undefined;
		if (homing) {
			/*
			 * The place on the screen it jumps to stays put while the page glides wide and
			 * its lines rewrap under it: it lands on whatever floor ends up nearest there.
			 * Following its first floor, it went where the page took that floor, a screen
			 * and more up at the end of the page (Carlos, 29 Dec 2026).
			 */
			let last: { y: number; floor: Element | null } = { y, floor };
			track = () => {
				const seen = look();
				const e = nearest(seen, spot.x, spot.y, 96);
				const under = e === null ? null : seen.on(spot.x, e + 1);
				if (e !== null && under) last = { y: feetOn(under, spot.x, e), floor: under };
				return { x: spot.x, y: last.y, floor: last.floor };
			};
			// the whole way in the window: a straight hop there, not dragged by the page
			return fly(now, { x: spot.x, y }, floor, track, true);
		}
		// out of sight, it comes in from the edge the page is moving towards
		let from = feet;
		const seen = feet.y - scrollY;
		if (!shown || seen < -h || seen > 2 * h)
			from = way < 0 ? { x: to.x, y: scrollY + h + H * cell } : { x: to.x, y: scrollY + top };
		fly(from, to, floor, track);
	}

	/** where a moving landing is now, and the floor there */
	type Track = () => (Point & { floor?: Element | null }) | null;

	/**
	 * A jump from `from` to `to`, in the page, or in the window (`screen`: the points are
	 * where they are on the screen, and stay there while the page moves under them).
	 */
	let frameId = 0;
	function fly(from: Point, to: Point, floor: Element | null, track?: Track, screen = false) {
		cancelAnimationFrame(frameId);
		flying = true;
		hint = false;
		on = floor;
		shown = true;
		const page = (p: Point): Point =>
			screen ? { x: p.x - document.body.getBoundingClientRect().left, y: p.y + scrollY } : p;
		if (reduce) {
			const end = page(track?.() ?? to);
			place(end);
			return landed(end);
		}
		if (Math.abs(to.x - from.x) > 4) facing = to.x > from.x ? 1 : -1;
		const f = hurry(speed);
		const path = form.floats ? glide(from, to, speed) : jump(from, to, speed);
		place(page(from), true);
		pose = form.floats ? 'stand' : 'crouch';
		const start = performance.now() + (form.floats ? 0 : 70 / f);
		const step = (now: number) => {
			const t = now - start;
			if (t >= 0) {
				let p = path.at(Math.min(t, path.ms));
				// a floor that moves while it flies: the arc bends to meet it where it is now
				const live = track?.();
				if (live) {
					const k = Math.min(1, t / path.ms);
					p = { ...p, x: p.x + (live.x - to.x) * k, y: p.y + (live.y - to.y) * k };
					if (live.floor !== undefined) on = live.floor;
				}
				if (!form.floats) pose = p.rising ? 'rise' : 'stand';
				place(page(p), true);
				// there before the page has stopped: it rides its floor until it has
				if (t >= path.ms && !(live && side.moving)) return landed(page(live ?? to));
			}
			frameId = requestAnimationFrame(step);
		};
		frameId = requestAnimationFrame(step);
	}

	let landing: ReturnType<typeof setTimeout> | undefined;
	function landed(to: Point) {
		place(to);
		below = on ? to.y - (on.getBoundingClientRect().top + scrollY) : 0;
		if (reduce || form.floats) {
			flying = false;
			return check();
		}
		pose = 'crouch';
		clearTimeout(landing);
		landing = setTimeout(
			() => {
				pose = 'stand';
				flying = false;
				check();
				maybeHint();
				guard();
			},
			90 / hurry(speed)
		);
	}

	/*
	 * On the timeline in How I work the red marker runs along the line it stands on: just
	 * before it touches, it jumps over the marker to the side it came from, and goes on
	 * standing there (Carlos, 29 Dec 2026). The marker is drawn by the browser, so where it
	 * is comes from the slider's value: 12 px wide, from one end of the line to the other
	 * (Method.svelte). The ghost floats over it and lets it pass.
	 */
	const MARKER = 12;

	/*
	 * The things on the page that turn are marked data-turns (a skill's shape, which spins
	 * like a coin under the pointer; the tower in Anatomy, turning round to its other side).
	 * Standing on one when it starts to turn, it jumps off at once, to somewhere that does
	 * not turn if there is one (Carlos, 29 Dec 2026).
	 */
	const TURNS = '[data-turns]';
	function turned(e: Event) {
		if (flying || docked || !shown || !on) return;
		const t = e.target;
		if (!(t instanceof Element) || !t.closest(TURNS) || !t.contains(on)) return;
		rest = 0;
		go(0, false, true);
	}
	let guarding = 0;
	function guard() {
		cancelAnimationFrame(guarding);
		const line = on;
		if (!(line instanceof HTMLInputElement) || line.type !== 'range') return;
		if (reduce || form.floats) return;
		const marker = () => {
			const r = line.getBoundingClientRect();
			const [min, max] = [Number(line.min || 0), Number(line.max || 100)];
			const k = max > min ? (line.valueAsNumber - min) / (max - min) : 0;
			return { x: r.left + MARKER / 2 + k * (r.width - MARKER), r };
		};
		let was = marker().x;
		let then = performance.now();
		const watch = (now: number) => {
			if (on !== line || flying || docked || !shown) return;
			const { x, r } = marker();
			const v = (x - was) / Math.max(1, now - then);
			const moved = Math.abs(x - was) > 0.05;
			[was, then] = [x, now];
			const half = body().w / 2;
			const left = document.body.getBoundingClientRect().left;
			const me = feet.x + left;
			// the air between its side and the marker's, and whether the marker comes its way
			const gap = Math.abs(x - me) - half - MARKER / 2;
			const coming = Math.sign(v) === Math.sign(me - x);
			if (moved && (gap < 0 || (coming && gap < 4 + Math.abs(v) * 140))) {
				const back = Math.sign(v) || Math.sign(me - x) || 1;
				const land = x - back * (half + MARKER / 2 + 10);
				const kept = Math.min(r.right - half, Math.max(r.left + half, land));
				return fly({ ...feet }, { x: kept - left, y: feet.y }, line);
			}
			guarding = requestAnimationFrame(watch);
		};
		guarding = requestAnimationFrame(watch);
	}

	/** has the page taken its floor away? */
	function check() {
		if (flying || docked || !wide()) return;
		if (performance.now() - lastT > 160) speed = 0;
		const h = innerHeight;
		const top = ceiling();
		const tall = H * cell;
		const seen = feet.y - scrollY;
		const lead = Math.min(120, Math.abs(speed) * 60);
		if (seen < top || seen - tall > h) go(dir || 1);
		else if (dir > 0 && seen - tall < top + 8 + lead) go(1);
		else if (dir < 0 && seen > h - 8 - lead) go(-1);
	}

	let ticking = 0;
	function onscroll() {
		if (ticking) return;
		ticking = requestAnimationFrame((now) => {
			ticking = 0;
			const y = scrollY;
			const dt = now - lastT;
			if (dt > 0 && dt < 200) speed = speed * 0.6 + ((y - lastY) / dt) * 0.4;
			if (Math.abs(y - lastY) > 0) dir = Math.sign(y - lastY);
			lastY = y;
			lastT = now;
			check();
		});
	}

	/**
	 * Its floor moved under it (the pile in Anatomy turned or slid a slab out, a card
	 * lifted, a post-it was carried off): a short hop back onto it, or off to another
	 * floor when there is nothing under its feet, or no room for it where its floor went.
	 * Never left standing on air, nor sunk into a slope.
	 */
	function stay() {
		if (flying || docked || !shown || !wide()) return;
		const y = feet.y - scrollY;
		if (y < ceiling() || y > innerHeight) return;
		const probe = look();
		const e = nearest(probe, feet.x, y);
		const floor = e === null ? null : probe.on(feet.x, e + 1);
		if (e === null || !floor) return go(0);
		const to = feetOn(floor, feet.x, e);
		if (Math.abs(to - y) <= 1) return;
		const size = body();
		if (!roomAt(probe, feet.x, e, size.w, size.h)) return go(0);
		const p = { x: feet.x, y: to + scrollY };
		if (Math.abs(to - y) <= 6) {
			on = floor;
			place(p);
			below = p.y - (floor.getBoundingClientRect().top + scrollY);
		} else fly(feet, p, floor);
	}

	/** the page moved under it (a tab, a picture loading, the window): stay on the floor */
	/*
	 * Its floor is gone: taken out of the page, or folded away (a section shut by its
	 * summary, What I think about AI). A folded one still answers where it would be, so it
	 * stood on air over it until something else moved it; now it jumps the moment the
	 * fold shuts (Carlos, 29 Dec 2026).
	 */
	const gone = (floor: Element | null): floor is null =>
		!floor?.isConnected || floor.checkVisibility?.() === false;

	/* a fold shut with it standing inside: off at once, before the page has even redrawn */
	function folded(e: Event) {
		const fold = e.target;
		if (!(fold instanceof HTMLDetailsElement) || fold.open) return;
		if (flying || docked || !shown || !on || !fold.contains(on)) return;
		if (on.closest('summary')?.parentElement === fold) return;
		rest = 0;
		go(0);
	}

	function resettle() {
		if (flying || !shown) return;
		if (docked) return place(home());
		if (gone(on)) return go(0);
		const r = on.getBoundingClientRect();
		if (r.width === 0) return go(0);
		const x = r.left - document.body.getBoundingClientRect().left;
		place({ x: Math.min(Math.max(feet.x, x + 4), x + r.width - 4), y: r.top + scrollY + below });
		check();
	}

	/* ---- the chat behind the ruler ---- */

	/** where it stands in the chat, in the window: on the question field, at its right end */
	function home(width = side.width): Point {
		const field = document.querySelector('#side-chat [data-perch]');
		const y = field ? field.getBoundingClientRect().top : innerHeight - 64;
		return { x: Math.max(width - 16, W * cell) - (W * cell) / 2, y };
	}

	/** the chat opened: from where it stands, a jump into it */
	function dockIn() {
		cancelAnimationFrame(frameId);
		clearTimeout(landing);
		// the page has moved over already: from where it stood in the window before
		const { left, scroll } = side.before;
		const from = { x: feet.x + left, y: feet.y - scroll };
		docked = true;
		on = null;
		const to = home();
		if (!shown) {
			shown = true;
			flying = false;
			return place(to);
		}
		place(from);
		fly(from, to, null);
	}

	/**
	 * The chat shut: it goes with it, standing at the end of the question field as the chat
	 * folds away past the window's edge, out of sight; once the chat is gone it jumps back
	 * in from that edge onto the floor nearest to it on the page, which has stopped moving
	 * by then (Carlos, 29 Dec 2026: jumping out while the page still glid and rewrapped
	 * under it looked odd).
	 */
	function dockOut() {
		cancelAnimationFrame(frameId);
		clearTimeout(landing);
		flying = true;
		pose = 'stand';
		const ride = () => {
			// opened again on the way: it stays where it is, in the chat
			if (side.open) {
				flying = false;
				return place(home());
			}
			// at the end of the field as it folds, past the window's edge at the last
			const chat = document.querySelector('#side-chat')?.getBoundingClientRect();
			place({ x: (chat?.right ?? 0) - 16 - (W * cell) / 2, y: home().y });
			if (side.moving) {
				frameId = requestAnimationFrame(ride);
				return;
			}
			const left = document.body.getBoundingClientRect().left;
			flying = false;
			docked = false;
			place({ x: feet.x - left, y: feet.y + scrollY });
			on = null;
			rest = 0;
			go(0, true);
		};
		frameId = requestAnimationFrame(ride);
	}

	/* dragged open by the ruler, it waits for the hand to let go, then jumps in */
	$effect(() => {
		const open = side.open;
		const held = side.dragging;
		untrack(() => {
			if (open && !docked && !held) dockIn();
			else if (!open && docked) dockOut();
		});
	});

	/* the chat made wider or narrower: it keeps to its end of the field */
	$effect(() => {
		const w = side.width;
		untrack(() => {
			if (docked && !flying && w) place(home(w));
		});
	});

	/* the page has stopped moving under it (the chat opened or shut): back onto its floor */
	$effect(() => {
		if (side.moving) return;
		untrack(() => {
			if (!docked && !flying && shown) resettle();
		});
	});

	/* an answer being written out: its mouth moves, with a blip when it is in the chat */
	$effect(() => {
		if (!conversation.speaking || reduce) return;
		let open = false;
		const talk = setInterval(() => {
			if (flying || flash) return;
			open = !open;
			pose = open ? 'talk' : 'stand';
			if (open && docked) sfx.play('blip', palette.index);
		}, 100);
		return () => {
			clearInterval(talk);
			if (pose === 'talk') pose = 'stand';
		};
	});

	/* a change of palette: a change of form, with three flashes between the two */
	let evolving: ReturnType<typeof setInterval> | undefined;
	$effect(() => {
		const next = forms[FORM_OF[palette.current.id]];
		untrack(() => {
			if (next.id === form.id) return;
			clearInterval(evolving);
			const become = () => {
				form = next;
				place(feet);
			};
			if (reduce || !shown) {
				flash = false;
				return become();
			}
			const beats = [true, false, true, false, true, false];
			let i = 0;
			flash = true;
			evolving = setInterval(() => {
				flash = beats[i];
				if (i === 3) become();
				if (++i === beats.length) clearInterval(evolving);
			}, 70);
		});
	});

	/* ---- the bubble: it can be asked ---- */
	const HINTS = 3;
	const HINT_MS = 3200;
	const HINT_EVERY = 45000;
	let hints = 0;
	let nextHint = 0;
	/** once the chat has been opened, it knows it can be asked: no more bubbles */
	let asked = false;
	let hiding: ReturnType<typeof setTimeout> | undefined;
	/** stepped, like everything that moves on the page */
	const stepped = (t: number) => Math.round(t * 3) / 3;

	/** standing still, wholly in sight, the chat never opened: say so, for a moment */
	function maybeHint() {
		if (hint || asked || hints >= HINTS || !shown || flying || docked || flash) return;
		if (document.hidden || !wide() || performance.now() < nextHint) return;
		const seen = feet.y - scrollY;
		if (seen - H * cell - 40 < ceiling() || seen > innerHeight - 8) return;
		const left = document.body.getBoundingClientRect().left;
		hintLeft = feet.x + left > innerWidth / 2;
		hint = true;
		hints++;
		nextHint = performance.now() + HINT_EVERY;
		clearTimeout(hiding);
		hiding = setTimeout(() => (hint = false), HINT_MS);
	}

	$effect(() => {
		if (!side.open) return;
		asked = true;
		hint = false;
	});

	/** with the pointer over it, it perks up */
	let perking: ReturnType<typeof setTimeout> | undefined;
	function perk() {
		if (reduce || flying || flash || conversation.speaking) return;
		pose = 'rise';
		clearTimeout(perking);
		perking = setTimeout(() => {
			if (!flying && !conversation.speaking) pose = 'stand';
		}, 160);
	}

	/** on the page a click opens the chat; in the chat it sends you to the question field */
	/* a click opens the chat; on the chat, a click on it shuts it again, like the close
	   button (Carlos, 29 Dec 2026) */
	function ask() {
		if (side.open) return side.hide();
		side.show();
	}

	onMount(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// the first bubble once it has found its feet
		nextHint = performance.now() + 1200;
		lastY = scrollY;
		lastT = performance.now();

		// standing: a breath every other beat, a blink now and then; the floating one bobs
		let beat = 0;
		const idle = setInterval(() => {
			if (reduce || flying || !shown || flash || conversation.speaking || document.hidden) return;
			const seen = docked ? feet.y : feet.y - scrollY;
			if (seen < 0 || seen - H * cell > innerHeight) return;
			beat++;
			if (form.floats) {
				bob = beat % 2 ? cell : 0;
				place(feet);
			}
			pose = beat % 11 === 0 ? 'blink' : beat % 2 ? 'breathe' : 'stand';
			if (!docked && gone(on)) go(0);
			else stay();
			maybeHint();
		}, 420);

		addEventListener('scroll', onscroll, { passive: true });
		addEventListener('resize', resettle);
		document.addEventListener('animationstart', turned);
		document.addEventListener('luccar:turn', turned);
		// toggle does not bubble: caught on its way down
		document.addEventListener('toggle', folded, true);
		const ro = new ResizeObserver(() => resettle());
		ro.observe(document.body);
		if (side.open) dockIn();
		else go(0);
		return () => {
			clearInterval(idle);
			clearInterval(evolving);
			clearTimeout(landing);
			clearTimeout(perking);
			clearTimeout(hiding);
			cancelAnimationFrame(frameId);
			cancelAnimationFrame(ticking);
			cancelAnimationFrame(guarding);
			removeEventListener('scroll', onscroll);
			removeEventListener('resize', resettle);
			document.removeEventListener('animationstart', turned);
			document.removeEventListener('luccar:turn', turned);
			document.removeEventListener('toggle', folded, true);
			ro.disconnect();
		};
	});
</script>

<div class={['companion', { shown, docked }]} bind:this={el} data-form={form.id} data-x="Kai">
	<button
		class={['me', { right: facing > 0 }]}
		aria-label="Ask Kai"
		aria-expanded={side.open}
		aria-controls="side-chat"
		data-sfx="none"
		data-no-palette
		onclick={ask}
		onpointerenter={perk}
	>
		<Pixels {map} {colors} size={cell} />
	</button>
	{#if hint}
		<!-- what the button's name already says, so a screen reader is not told twice -->
		<span
			class={['hint', 'pixel', { left: hintLeft }]}
			aria-hidden="true"
			transition:fade={{ duration: reduce ? 0 : 180, easing: stepped }}
		>
			Ask me something
			<span class="tail"><Pixels map={TAIL} colors={TAIL_COLORS} size={2} /></span>
		</span>
	{/if}
</div>

<style>
	/* document coordinates: y 0 is the top of the body, like the mat */
	.companion {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 20;
		display: none;
		pointer-events: none;
		user-select: none;
		visibility: hidden;
		will-change: transform;
	}
	/* a desktop only: a phone keeps the page as it was (Carlos, 29 Dec 2026) */
	@media (min-width: 60rem) {
		.companion {
			display: block;
		}
	}
	.companion.shown {
		visibility: visible;
	}
	/* in the chat: the window's coordinates, over the chat column */
	.companion.docked {
		position: fixed;
		z-index: 46;
	}
	.companion :global(svg) {
		display: block;
	}
	.me {
		display: block;
		padding: 0;
		border: 0;
		background: none;
		pointer-events: auto;
	}
	/* the page's clickables keep the arrow, as in a design tool; Kai alone gets the hand,
	   since nothing else says it can be clicked (Carlos, 29 Dec 2026). cursor.ts */
	@media (pointer: fine) {
		.me {
			cursor: var(--hand, pointer);
		}
	}
	.me.right {
		transform: scaleX(-1);
	}
	.me:focus-visible {
		outline: 2px solid var(--c-redline);
		outline-offset: 2px;
	}
	/* over its head, opening away from the nearer edge, its tail on the head's middle */
	.hint {
		position: absolute;
		bottom: calc(100% + 8px);
		left: calc(50% - 12px);
		padding: 4px 8px;
		border: 1px solid var(--c-ink);
		background: var(--c-bg);
		color: var(--c-ink);
		box-shadow: 2px 2px 0 var(--c-ink);
		white-space: nowrap;
		pointer-events: none;
	}
	.hint.left {
		left: auto;
		right: calc(50% - 12px);
	}
	.tail {
		position: absolute;
		top: calc(100% - 1px);
		left: 4px;
		line-height: 0;
	}
	.hint.left .tail {
		left: auto;
		right: 4px;
	}
	.tail :global(svg) {
		display: block;
	}
	@media print {
		.companion {
			display: none;
		}
	}
</style>
