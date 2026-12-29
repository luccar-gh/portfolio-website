import { describe, expect, it } from 'vitest';
import {
	around,
	band,
	columns,
	edge,
	floors,
	glide,
	hurry,
	jump,
	nearest,
	perch,
	roomAt,
	type Probe
} from './motion.ts';

/** a page of boxes: anything inside one is floor, the rest air */
const page =
	(...boxes: [number, number, number, number][]): Probe =>
	(x, y) =>
		boxes.some(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b) ? 'floor' : 'clear';

const size = { w: 32, h: 40 };

describe('the companion on the page', () => {
	it('finds the top of a box under air, to the pixel', () => {
		const probe = page([0, 203, 400, 260]);
		const hits = floors(probe, 100, 0, 400, size.h);
		expect(hits).toHaveLength(1);
		expect(edge(probe, hits[0])).toBe(203);
	});

	it('only finds floors with room for it over them', () => {
		// a box 20 px under another: no room between
		const probe = page([0, 100, 400, 120], [0, 140, 400, 200]);
		const ys = floors(probe, 100, 0, 400, size.h).map((h) => edge(probe, h));
		expect(ys).toEqual([100]);
	});

	it('needs air all across its body, not only down the middle', () => {
		const probe = page([0, 300, 400, 340], [110, 270, 130, 280]);
		expect(roomAt(probe, 100, 300, size.w, size.h)).toBe(false);
		expect(roomAt(probe, 300, 300, size.w, size.h)).toBe(true);
	});

	it('lands where it was aimed, on a floor with room', () => {
		const probe = page([0, 300, 1000, 320], [0, 600, 1000, 620]);
		const b = { top: 100, bottom: 800, aim: 580 };
		const p = perch(probe, columns(50, 950, 500), b, { x: 500, y: 200 }, size);
		expect(p?.y).toBe(600);
	});

	it('never lands where it stands', () => {
		const probe = page([0, 300, 1000, 320], [0, 600, 1000, 620]);
		const b = { top: 100, bottom: 800, aim: 580 };
		const p = perch(probe, columns(50, 950, 500), b, { x: 500, y: 200 }, size, (q) => q.y === 600);
		expect(p?.y).toBe(300);
	});

	it('follows its floor when it moves a little, up or down, and lets go when it is gone', () => {
		// it stood at 300: the slab slid 15 px down, or rose 12 px
		expect(nearest(page([0, 315, 400, 340]), 100, 300)).toBe(315);
		expect(nearest(page([0, 288, 400, 340]), 100, 300)).toBe(288);
		// lines of a paragraph: the one it stands on, not the one over it
		expect(nearest(page([0, 266, 400, 290], [0, 297, 400, 321]), 100, 300)).toBe(297);
		// feet between two pixels: it still ends
		expect(nearest(page([0, 315, 400, 340]), 100, 300.4)).toBe(315);
		// carried off, or only a wall left
		expect(nearest(page([500, 300, 600, 340]), 100, 300)).toBeNull();
		expect(nearest((x, y) => (y >= 300 ? 'wall' : 'clear'), 100, 300)).toBeNull();
	});

	it('back from the chat, takes the floor nearest to it, whichever way', () => {
		// it stands at (40, 700), left of the page: a low box close by, a high one far off
		const probe = page([300, 720, 500, 760], [100, 200, 900, 240], [900, 650, 1000, 700]);
		const from = { x: 40, y: 700 };
		const b = { top: 100, bottom: 800, aim: from.y };
		const xs = around(100, 1000, from.x);
		expect(xs[0]).toBe(100);
		const p = perch(probe, xs, b, from, size, undefined, 1);
		// the first ray on the low box, 24 px apart from 100
		expect(p).toEqual({ x: 316, y: 720 });
	});

	it('stays off walls', () => {
		const wall: Probe = (x, y) => (y >= 400 ? 'wall' : 'clear');
		expect(
			perch(wall, [100, 200], { top: 0, bottom: 800, aim: 500 }, { x: 0, y: 0 }, size)
		).toBeNull();
	});

	it('looks lower when the page goes down, higher when it goes up, further the faster', () => {
		const down = band(1, 900, 64, 66, 0);
		const up = band(-1, 900, 64, 66, 0);
		expect(down.aim).toBeGreaterThan(up.aim);
		expect(band(1, 900, 64, 66, 3).aim).toBeGreaterThan(down.aim);
		expect(band(-1, 900, 64, 66, 3).aim).toBeLessThan(up.aim);
		// the head never under the nav
		for (const b of [down, up, band(0, 900, 64, 66, 0)])
			expect(b.top).toBeGreaterThanOrEqual(64 + 66);
	});
});

describe('the companion in the air', () => {
	it('a jump starts and ends on its floors, and goes over the higher one', () => {
		const from = { x: 100, y: 500 };
		const to = { x: 300, y: 300 };
		const j = jump(from, to);
		expect(j.at(0)).toMatchObject(from);
		expect(j.at(j.ms).x).toBeCloseTo(to.x);
		expect(j.at(j.ms).y).toBeCloseTo(to.y);
		const top = Math.min(...Array.from({ length: 50 }, (_, i) => j.at((j.ms * i) / 49).y));
		expect(top).toBeLessThan(to.y);
		expect(j.at(1).rising).toBe(true);
		expect(j.at(j.ms - 1).rising).toBe(false);
	});

	it('a faster scroll makes a faster jump', () => {
		const from = { x: 0, y: 0 };
		const to = { x: 200, y: 400 };
		expect(jump(from, to, 3).ms).toBeLessThan(jump(from, to, 0).ms);
		expect(hurry(0)).toBe(1);
		expect(hurry(100)).toBe(2.6);
	});

	it('a glide goes straight, in steps', () => {
		const g = glide({ x: 0, y: 0 }, { x: 100, y: 200 });
		expect(g.at(g.ms)).toMatchObject({ x: 100, y: 200 });
		const mid = g.at(g.ms * 0.55);
		expect(mid.y).toBeCloseTo(mid.x * 2);
		expect(g.at(g.ms * 0.51)).toEqual(g.at(g.ms * 0.59));
	});
});
