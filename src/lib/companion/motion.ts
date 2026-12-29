/**
 * How the companion moves, with no DOM in it (the page is reached through a probe, see
 * world.ts), so it can be tested. It stands on things: a ray cast down the screen finds
 * the floors, the first solid edge under clear air with room for it. It jumps like a
 * thrown ball, under gravity, and the faster the page scrolls the faster it goes.
 */

/** What is at a point on the screen: air, something to stand on, or something to stay off. */
export type Cell = 'clear' | 'floor' | 'wall';
export type Probe = (x: number, y: number) => Cell;
export type Point = { x: number; y: number };

/** px per ms², at rest: a 100 px drop takes about 210 ms */
export const GRAVITY = 0.0045;

/** How much a scroll of `speed` (px per ms) hurries it: 1 at rest, up to 2.6. */
export const hurry = (speed: number) => Math.min(2.6, 1 + Math.abs(speed) * 0.45);

/** A floor a ray met: somewhere between `air` (the last clear sample) and `y` (the first solid). */
export type Hit = { x: number; air: number; y: number };

/**
 * Every floor on a vertical line at `x`, from `top` to `bottom`, with `room` px of air
 * over it. Coarse, a sample every `step` px (a line of text is taller than that, a small label may be missed): `edge`
 * finds the pixel, only for the floor that is picked.
 */
export function floors(
	probe: Probe,
	x: number,
	top: number,
	bottom: number,
	room: number,
	step = 18
): Hit[] {
	const found: Hit[] = [];
	let air = 0;
	// whole pixels: edge halves the gap down to one
	for (let y = Math.round(top); y <= bottom; y += step) {
		const c = probe(x, y);
		if (c === 'clear') {
			air += step;
			continue;
		}
		if (c === 'floor' && air >= room) found.push({ x, air: y - step, y });
		air = 0;
	}
	return found;
}

/** The first solid pixel of a floor, between the last clear sample and the first solid one. */
export function edge(probe: Probe, hit: Hit): number {
	let lo = hit.air;
	let hi = hit.y;
	while (hi - lo > 1) {
		const mid = Math.floor((lo + hi) / 2);
		if (probe(hit.x, mid) === 'clear') lo = mid;
		else hi = mid;
	}
	return hi;
}

/**
 * The floor nearest `at` on the ray at x, within `reach` over and under it: where it
 * stands now, if its floor has moved a little (turned, slid out, lifted). Null when there
 * is none, or only a wall.
 */
export function nearest(probe: Probe, x: number, at: number, reach = 40, step = 4): number | null {
	// whole pixels, as in floors: edge halves the gap down to one, and a fraction never gets there
	const top = Math.round(at - reach);
	let best: number | null = null;
	let prev = probe(x, top);
	for (let y = top + step; y <= at + reach; y += step) {
		const c = probe(x, y);
		if (prev === 'clear' && c === 'floor') {
			const e = edge(probe, { x, air: y - step, y });
			if (best === null || Math.abs(e - at) < Math.abs(best - at)) best = e;
		}
		prev = c;
	}
	return best;
}

/**
 * Air for a body `w` × `h` standing at (x, y), every 8 px down its sides (the ray up its
 * middle already found air there; pass `middle` to look there too).
 */
export function roomAt(probe: Probe, x: number, y: number, w: number, h: number, middle = false) {
	const cols = middle ? [x - w / 2 + 2, x, x + w / 2 - 2] : [x - w / 2 + 2, x + w / 2 - 2];
	for (const cx of cols)
		for (let cy = y - h; cy <= y - 3; cy += 8) if (probe(cx, cy) !== 'clear') return false;
	return true;
}

export type Band = { top: number; bottom: number; aim: number };

/**
 * Where on the screen to look for the next floor, for the feet: lower when the page goes
 * down (it lands ahead of the reader), higher when it goes up, further ahead the faster.
 * `ceiling` is the bottom of the nav; `h` the screen's height; `tall` the sprite's.
 */
export function band(dir: number, h: number, ceiling: number, tall: number, speed: number): Band {
	const high = ceiling + tall + 16;
	const lead = Math.min(h * 0.18, Math.abs(speed) * 36);
	if (dir > 0)
		return { top: Math.max(high, h * 0.4), bottom: h - 16, aim: Math.min(h * 0.62 + lead, h - 48) };
	if (dir < 0)
		return {
			top: high,
			bottom: Math.max(high + 48, h * 0.66),
			aim: Math.max(h * 0.36 - lead, high + 24)
		};
	return { top: high, bottom: h - 16, aim: h * 0.6 };
}

/**
 * The best place to land: rays at each of `xs`, every floor in the band, the one nearest
 * the aim and the companion (a long jump sideways costs) that has room over it. The
 * floors are ranked first and looked at closely in that order, so the close look (the
 * pixel, the room) is paid for one or two. `skip` leaves out a spot (where it stands).
 * `wide` is what a px sideways costs against a px up or down: half, so it lands ahead of
 * the reader; 1 for the nearest floor, whichever way.
 */
export function perch(
	probe: Probe,
	xs: number[],
	b: Band,
	from: Point,
	size: { w: number; h: number },
	skip?: (p: Point) => boolean,
	wide = 0.5
): Point | null {
	const score = (h: Hit) => Math.abs(h.y - b.aim) + Math.abs(h.x - from.x) * wide;
	const hits = xs
		.flatMap((x) => floors(probe, x, b.top - size.h - 16, b.bottom + 18, size.h))
		.sort((p, q) => score(p) - score(q));
	for (const hit of hits) {
		const p = { x: hit.x, y: edge(probe, hit) };
		if (p.y < b.top || p.y > b.bottom || skip?.(p)) continue;
		if (roomAt(probe, p.x, p.y, size.w, size.h)) return p;
	}
	return null;
}

/**
 * Rays close round `now`, nearest first, every `gap` px out to `reach` each way, kept
 * between `left` and `right`: to find the floor nearest to it.
 */
export function around(left: number, right: number, now: number, reach = 480, gap = 24): number[] {
	const xs = new Set<number>();
	const at = Math.min(right, Math.max(left, now));
	for (let d = 0; d <= reach; d += gap)
		for (const x of [at - d, at + d]) if (x >= left && x <= right) xs.add(Math.round(x));
	return [...xs];
}

/** Where the rays go: across the column the content sits in, and where it is now. */
export function columns(left: number, right: number, now: number, n = 8, jitter = 0.5): number[] {
	const xs = [Math.min(right, Math.max(left, now))];
	const gap = (right - left) / n;
	for (let i = 0; i < n; i++) xs.push(left + gap * (i + jitter));
	return xs;
}

export type Flight = {
	ms: number;
	/** where it is at `t` ms in, and whether it is still going up */
	at(t: number): Point & { rising: boolean };
};

/**
 * A jump from one floor to another: up to a little over the higher of the two, then
 * down, x steady all the way. Feet coordinates, y down.
 */
export function jump(from: Point, to: Point, speed = 0): Flight {
	const f = hurry(speed);
	const g = GRAVITY * f * f;
	const hop = 16 + Math.min(48, Math.abs(to.x - from.x) * 0.12);
	const apex = Math.min(from.y, to.y) - hop;
	const up = Math.sqrt((2 * (from.y - apex)) / g);
	const down = Math.sqrt((2 * (to.y - apex)) / g);
	const ms = up + down;
	return {
		ms,
		at(t) {
			const s = Math.min(Math.max(t, 0), ms);
			return {
				x: from.x + ((to.x - from.x) * s) / ms,
				y: from.y - g * up * s + 0.5 * g * s * s,
				rising: s < up
			};
		}
	};
}

/** The floating form's way across: a straight glide, in ten steps. */
export function glide(from: Point, to: Point, speed = 0): Flight {
	const ms = Math.max(240, Math.hypot(to.x - from.x, to.y - from.y) / (0.5 * hurry(speed)));
	return {
		ms,
		at(t) {
			const k = Math.min(1, Math.floor((Math.max(t, 0) / ms) * 10) / 10);
			return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, rising: false };
		}
	};
}
