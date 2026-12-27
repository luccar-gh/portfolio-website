import { describe, expect, it } from 'vitest';
import { SITE_URL, profile } from '#lib/content/profile.ts';
import { align, carets, trace, type Layout } from './fold.ts';

/** a monospace layout: every letter 10 px wide */
const mono = (s: string): Layout => ({ xs: [...s].map((_, i) => i * 10), width: s.length * 10 });
const text = (f: { ch: string }[]) => f.map((l) => l.ch).join('');

describe('the fold', () => {
	it('starts from the headline, line by line', () => {
		expect(profile.fold.map((s) => s[0])).toEqual(profile.headline);
	});

	it('folds the name into the domain', () => {
		const host = new URL(SITE_URL).hostname.replace(/^www\./, '').split('.')[0];
		expect(profile.fold[0].at(-1)!.replace(/\W/g, '').toLowerCase()).toBe(host);
	});

	it('keeps every letter it ends with from the headline: nothing is typed in', () => {
		for (const states of profile.fold) {
			const { frames } = trace(states);
			const start = new Set(frames[0].map((l) => l.id));
			expect(frames.at(-1)!.every((l) => start.has(l.id))).toBe(true);
		}
	});

	it('deletes, then swaps, then joins, then fixes the case of the name', () => {
		expect(trace(profile.fold[0]).kinds).toEqual(['key', 'key', 'key', 'swap', 'join', 'key']);
		expect(trace(profile.fold[1]).kinds).toEqual(['key', 'key', 'key', 'key', 'key', 'join']);
	});

	it('swaps the words, so Luc is the Luc of Lucero and the second c is the C of Carlos', () => {
		const { frames } = trace(profile.fold[0]);
		const first = frames[0];
		const last = frames.at(-1)!;
		expect(text(last)).toBe('Luccar,');
		const from = (k: number) => first.find((l) => l.id === last[k].id)!;
		expect([0, 1, 2].map((k) => first.indexOf(from(k)))).toEqual([7, 8, 9]);
		expect(from(3).ch).toBe('C');
	});

	it('deletes from a run of equal letters where the caret stands, on its left', () => {
		// "eeer" to "eer": the e that goes is the first, the last letter of "engin"
		expect(align('design eeer.', 'design eer.')).toEqual([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11]);
	});

	it('puts the carets next to the letters that change, in both directions', () => {
		const { frames } = trace(['Carlos Lucero,', 'Carlo Lucer,']);
		const [a, b] = frames;
		const c = carets(a, b, mono(text(a)), mono(text(b)));
		// after the s and after the o, then where they were
		expect(c.before).toEqual([60, 130]);
		expect(c.after).toEqual([50, 110]);
		const back = carets(b, a, mono(text(b)), mono(text(a)));
		expect(back.before).toEqual([50, 110]);
		expect(back.after).toEqual([60, 130]);
	});

	it('puts a caret after a letter that only changes case', () => {
		const { frames } = trace(['LucCar,', 'Luccar,']);
		const c = carets(frames[0], frames[1], mono('LucCar,'), mono('Luccar,'));
		expect(c).toEqual({ before: [40], after: [40] });
	});
});
