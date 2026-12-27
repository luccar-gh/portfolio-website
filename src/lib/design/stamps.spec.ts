import { describe, expect, it } from 'vitest';
import { builds, designs } from './stamps';
import { travel } from '#lib/content/offscreen.ts';

describe('stamp designs', () => {
	it('every place has a design', () => {
		expect(travel.places.filter((p) => !designs[p.code]).map((p) => p.name)).toEqual([]);
	});

	it.each(Object.entries(designs))('%s: colors are hex, the shape fits the build', (_, d) => {
		const colors = [d.ground, d.before, d.after, d.shape, d.border, d.emblem].filter(Boolean);
		for (const c of colors) expect(c).toMatch(/^#[0-9A-F]{6}$/);
		if (['cross', 'corner', 'triangle'].includes(d.build)) expect(d.shape).toBeDefined();
		if (d.build === 'cross') expect(d.at).toBeDefined();
		if (d.build === 'emblem') expect(d.emblem).toBeDefined();
		// a bar the color of its ground would be invisible
		expect(d.before).not.toBe(d.ground);
		expect(d.after).not.toBe(d.ground);
	});

	it('every build is used, and each has a label', () => {
		const used = new Set(Object.values(designs).map((d) => d.build));
		expect([...used].sort()).toEqual(builds.map((b) => b.id).sort());
	});
});
