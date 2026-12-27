import { describe, expect, it } from 'vitest';
import { DIMS, Mat, NOW, bricksPlaced, nowScale, sampleCar, thenScale } from './car';

describe('car voxels', () => {
	const v = sampleCar();
	const count = (m: number) => v.mat.reduce((n, x) => n + (x === m ? 1 : 0), 0);

	it('fills the block and keeps a car inside it', () => {
		expect(v.count).toBe(DIMS.w * DIMS.h * DIMS.d);
		expect(v.buildCount).toBeGreaterThan(v.count * 0.15);
		expect(v.buildCount).toBeLessThan(v.count * 0.5);
	});

	it('has every part: body, glass, four tires with rims, lamps, a tail light, trim', () => {
		for (const m of [Mat.body, Mat.glass, Mat.tire, Mat.rim, Mat.lamp, Mat.tail, Mat.trim])
			expect(count(m), `material ${m}`).toBeGreaterThan(0);
		expect(count(Mat.rim) % 4).toBe(0);
		expect(count(Mat.lamp) % 2).toBe(0);
	});

	it('is a coupé, not a convertible: a white roof between the two dark glasses', () => {
		const { w, h, d } = DIMS;
		// seen from above, along the center line: what is on top at each x
		const z = d / 2;
		const topAt = (px: number) => {
			const x = px + (w - 1) / 2;
			for (let y = h - 1; y >= 0; y--) {
				const m = v.mat[(y * d + z) * w + x];
				if (m !== Mat.block) return m;
			}
			return Mat.block;
		};
		expect(topAt(3.5)).toBe(Mat.glass); // windshield
		for (const x of [-3.5, -1.5, 0.5]) expect(topAt(x)).toBe(Mat.body); // roof
		expect(topAt(-7.5)).toBe(Mat.glass); // rear window
		expect(topAt(-13.5)).toBe(Mat.body); // engine lid
		// the rear window is narrower than the roof: white sails on both sides
		const x = -7.5 + (w - 1) / 2;
		const edge = (zi: number) => {
			for (let y = h - 1; y >= 0; y--) {
				const m = v.mat[(y * d + zi) * w + x];
				if (m !== Mat.block) return m;
			}
		};
		expect(edge(d / 2 + 4)).toBe(Mat.body);
	});

	it('is symmetric across its length', () => {
		const { w, h, d } = DIMS;
		for (let y = 0; y < h; y++)
			for (let z = 0; z < d / 2; z++)
				for (let x = 0; x < w; x++) {
					const a = (y * d + z) * w + x;
					const b = (y * d + (d - 1 - z)) * w + x;
					expect(v.mat[a]).toBe(v.mat[b]);
				}
	});

	it('stands on its tires: only tires touch the ground', () => {
		const { w, d } = DIMS;
		for (let i = 0; i < w * d; i++)
			if (v.mat[i] !== Mat.block) expect([Mat.tire, Mat.rim]).toContain(v.mat[i]);
		expect(count(Mat.tire)).toBeGreaterThan(0);
	});

	it('"now" starts empty, is a full block after printing, and ends as the car', () => {
		const at = (t: number) => {
			let n = 0;
			for (let i = 0; i < v.count; i++) if (nowScale(v, i, t) > 0.5) n++;
			return n;
		};
		expect(at(0)).toBe(0);
		expect(at(NOW.carve[0])).toBe(v.count);
		expect(at(1)).toBe(v.buildCount);
	});

	it('"now" keeps the Pareto rule: most of the cutting is done in the first fifth', () => {
		// a cut brick shrinks away over 0.012 of the timeline, so count once it is gone
		const cut = (t: number) => {
			let left = 0;
			for (let i = 0; i < v.count; i++) if (nowScale(v, i, t) > 0) left++;
			return (v.count - left) / (v.count - v.buildCount);
		};
		expect(NOW.block).toBe(0.2);
		expect(cut(NOW.block + 0.012)).toBeCloseTo(0.8, 2);
	});

	it('"then" places every brick exactly once, bottom-up', () => {
		let n = 0;
		for (let i = 0; i < v.count; i++) if (thenScale(v, i, 1) === 1) n++;
		expect(n).toBe(v.buildCount);
		expect(bricksPlaced(v, 0)).toBe(0);
		expect(bricksPlaced(v, 1)).toBe(v.buildCount);
	});
});
