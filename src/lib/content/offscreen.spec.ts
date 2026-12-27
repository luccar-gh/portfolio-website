import { describe, expect, it } from 'vitest';
import globe from '#lib/data/globe.json';
import { notes, placesByContinent, placeStatus, tierOf, travel, visitsAbroad } from './offscreen';
import { hobbyIcons } from '#lib/pixel/sprites.ts';

describe('places', () => {
	const { places } = travel;

	it('every place exists on the globe (ISO numeric id, see src/lib/data/globe.json)', () => {
		const ids = new Set(globe.countries.map((c) => c.id));
		expect(places.filter((p) => !ids.has(p.id)).map((p) => p.name)).toEqual([]);
	});

	it('the globe has one entry per country id (no territory shadows its country)', () => {
		const ids = globe.countries.map((c) => c.id);
		expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
	});

	it('every place has land on the globe or is drawn as a marker', () => {
		for (const p of places) {
			const c = globe.countries.find((x) => x.id === p.id)!;
			const tagged = globe.points.filter((v, i) => i % 3 === 2 && v === globe.countries.indexOf(c));
			expect(tagged.length, p.name).toBe(c.n);
		}
	});

	it('gold for citizen, silver for resident, bronze for lived', () => {
		const metal = (m: string) =>
			places
				.filter((p) => tierOf(p)?.metal === m)
				.map((p) => p.code)
				.sort();
		expect(metal('gold')).toEqual(['CL', 'ES']);
		expect(metal('silver')).toEqual(['DK']);
		expect(metal('bronze')).toEqual(['AU', 'CA', 'IT']);
	});

	it('ids and codes are unique', () => {
		expect(new Set(places.map((p) => p.id)).size).toBe(places.length);
		expect(new Set(places.map((p) => p.code)).size).toBe(places.length);
	});

	it('trip counts are whole numbers; for visited places a count means more than one', () => {
		for (const p of places) {
			if (p.visits === undefined) continue;
			expect(Number.isInteger(p.visits)).toBe(true);
			expect(p.visits).toBeGreaterThan(p.kind === 'visited' ? 1 : 0);
		}
	});

	it('the album holds every place once', () => {
		expect(placesByContinent().flatMap((g) => g.places)).toHaveLength(places.length);
	});

	it('status reads the same everywhere', () => {
		const by = (code: string) => places.find((p) => p.code === code)!;
		expect(placeStatus(by('CL'))).toBe('From Santiago');
		expect(placeStatus(by('ES'))).toBe('Roots in Galicia, visited ×3');
		expect(placeStatus(by('DK'))).toBe('Based in Copenhagen');
		expect(placeStatus(by('AU'))).toBe('Lived');
		expect(placeStatus(by('IT'))).toBe('Lived, visited ×2');
		expect(placeStatus(by('CA'))).toBe('Lived, visited ×3');
		expect(placeStatus(by('SE'))).toBe('Visited ×4');
		expect(placeStatus(by('AR'))).toBe('Visited');
	});

	it('from Chile, roots in Spain, based in Denmark', () => {
		expect(places.filter((p) => p.kind === 'from').map((p) => p.code)).toEqual(['CL']);
		expect(places.filter((p) => p.kind === 'roots').map((p) => p.code)).toEqual(['ES']);
		expect(places.filter((p) => p.kind === 'based').map((p) => p.code)).toEqual(['DK']);
	});

	it('counts visits abroad per country; from and roots count only their trips', () => {
		const chile = places.filter((p) => p.code === 'CL');
		const spain = places.filter((p) => p.code === 'ES');
		expect(visitsAbroad(chile)).toBe(0);
		expect(visitsAbroad(spain)).toBe(3);
		expect(visitsAbroad()).toBe(49);
	});
});

describe('post-its', () => {
	it('every hobby has its icon, so none is drawn empty', () => {
		for (const n of notes) expect(hobbyIcons[n.name], n.name).toBeDefined();
	});
});
