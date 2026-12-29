import { describe, expect, it } from 'vitest';
import { allPalettes, contrast, objects, seen } from '#lib/design/palettes.ts';
import { forms, FORM_OF, frame, silhouette, H, W, type Pose } from './forms.ts';

const POSES: Pose[] = ['stand', 'breathe', 'blink', 'crouch', 'rise', 'fall', 'talk'];

/** an object color's value, from the var(--obj-*) a form uses */
const value = (v: string) =>
	objects[v.match(/^var\(--obj-([a-z-]+)\)$/)![1] as keyof typeof objects];

describe('companion forms', () => {
	it('every palette has a form, and every form a palette', () => {
		for (const p of allPalettes) expect(forms[FORM_OF[p.id]]).toBeDefined();
		expect(new Set(Object.values(FORM_OF))).toEqual(new Set(Object.keys(forms)));
	});

	it.each(Object.values(forms))('$id: every pose is a whole sprite, W × H', (f) => {
		for (const pose of POSES) {
			const map = frame(f, pose);
			expect(map).toHaveLength(H);
			for (const row of map) expect(row).toHaveLength(W);
		}
	});

	it.each(Object.values(forms))(
		'$id: every pixel has a color, and every color is an object',
		(f) => {
			for (const pose of POSES)
				for (const c of frame(f, pose).join('').replaceAll('.', ''))
					expect(f.colors[c]).toBeDefined();
			for (const v of Object.values(f.colors)) expect(v).toMatch(/^var\(--obj-[a-z-]+\)$/);
			for (const v of Object.values(f.colors)) expect(value(v)).toBeDefined();
		}
	);

	it.each(Object.values(forms))('$id: it keeps its feet on the bottom row (or floats)', (f) => {
		for (const pose of POSES) {
			const map = frame(f, pose);
			expect(map.at(-1)!.replaceAll('.', '').length).toBeGreaterThan(0);
		}
	});

	it.each(allPalettes)(
		'$name: its form reads on the page, by its outline or its body (3:1)',
		(p) => {
			const f = forms[FORM_OF[p.id]];
			const look = p.negative ? seen : (hex: string) => hex;
			const bg = look(p.colors.bg);
			const best = Math.max(
				contrast(look(value(f.colors.o)), bg),
				contrast(look(value(f.colors.b)), bg)
			);
			expect(best).toBeGreaterThanOrEqual(3);
		}
	);

	it('a flash is one color, the same shape', () => {
		const map = frame(forms.water, 'stand');
		const flash = silhouette(map);
		expect(new Set(flash.join('').replaceAll('.', ''))).toEqual(new Set(['f']));
		expect(flash.map((r) => r.replace(/f/g, 'x'))).toEqual(map.map((r) => r.replace(/[^.]/g, 'x')));
	});

	it('a crouch is lower than a stand, a jump taller', () => {
		const top = (m: string[]) => m.findIndex((r) => r.replaceAll('.', '') !== '');
		const f = forms.fold;
		expect(top(frame(f, 'crouch'))).toBeGreaterThan(top(frame(f, 'stand')));
		expect(top(frame(f, 'rise'))).toBeLessThan(top(frame(f, 'stand')));
	});

	it('talking opens the mouth, and changes nothing else', () => {
		for (const f of Object.values(forms)) {
			const still = frame(f, 'stand');
			const talk = frame(f, 'talk');
			const changed = still.flatMap((row, y) =>
				[...row].flatMap((c, x) => (c === talk[y][x] ? [] : [[x, y, c, talk[y][x]]]))
			);
			expect(changed, f.id).toEqual([
				[8, 17, 'b', 'o'],
				[9, 17, 'b', 'o']
			]);
			// the pixels above are the closed mouth
			expect(still[16].slice(8, 10), f.id).toBe('oo');
		}
	});
});
