/**
 * Precomputes the voxel globe: points on a Fibonacci sphere that fall on land,
 * tagged with their country. Runs at build/dev time only; the browser gets a
 * small JSON file and never loads map geometry.
 *
 *   pnpm gen:globe
 *
 * Source: Natural Earth via the world-atlas package. Land voxels come from 1:50m.
 * Countries too small for that scale (Gibraltar…) are added from 1:10m as
 * markers: a centroid and no land points. England is cut out of the UK (see parts).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { geoArea, geoBounds, geoCentroid, geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry, Polygon } from 'geojson';

/** a world-atlas file, as far as this script reads it (topojson-specification's types are not installed) */
type Atlas<K extends string> = Parameters<typeof feature>[0] & {
	objects: Record<K, Parameters<typeof feature>[1]>;
};

const require = createRequire(import.meta.url);
const N = Number(process.argv[2] ?? 40000);
const OUT = new URL('../src/lib/data/globe.json', import.meta.url);

const read = (p: string) => JSON.parse(readFileSync(require.resolve(p), 'utf8'));
const countriesTopo: Atlas<'countries'> = read('world-atlas/countries-50m.json');
const landTopo: Atlas<'land'> = read('world-atlas/land-50m.json');
const detailTopo: Atlas<'countries'> = read('world-atlas/countries-10m.json');
const atlasVersion = read('world-atlas/package.json').version as string;

const land = feature(landTopo, landTopo.objects.land) as unknown as FeatureCollection<Geometry>;
type Country = Feature<Geometry, { name: string }> & { id: string };
const countriesOf = (topo: Atlas<'countries'>) =>
	(
		feature(topo, topo.objects.countries) as unknown as FeatureCollection<
			Geometry,
			{ name: string }
		>
	).features.filter((f): f is Country => f.id != null);

const countries = countriesOf(countriesTopo);
const known = new Set(countries.map((f) => f.id));

/**
 * Some territories share their country's ISO code (Ashmore and Cartier Is. is 036,
 * like Australia). One entry per code, named after its largest part; every point
 * on any part counts for the country.
 */
const ids = [...known];
const groupOf = countries.map((f) => ids.indexOf(f.id));
const largest = ids.map((id) =>
	countries.filter((f) => f.id === id).reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a))
);
const small = countriesOf(detailTopo).filter((f) => !known.has(f.id));

/** Centroid of the largest polygon, so France sits in France, not between it and French Guiana. */
function centroid(f: Country): [number, number] {
	let shape: Feature<Geometry> = f;
	if (f.geometry.type === 'MultiPolygon') {
		const parts = f.geometry.coordinates.map((coordinates): Feature<Polygon> => ({
			type: 'Feature',
			properties: {},
			geometry: { type: 'Polygon', coordinates }
		}));
		shape = parts.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
	}
	const [lon, lat] = geoCentroid(shape);
	return [Math.round(lat * 100) / 100, Math.round(lon * 100) / 100];
}

const boxes = countries.map((f) => geoBounds(f));
const inBox = (i: number, lon: number, lat: number) => {
	const [[x0, y0], [x1, y1]] = boxes[i];
	if (lat < y0 - 1 || lat > y1 + 1) return false;
	if (x0 <= x1) return lon >= x0 - 1 && lon <= x1 + 1;
	return lon >= x0 - 1 || lon <= x1 + 1; // crosses the antimeridian
};

const golden = Math.PI * (3 - Math.sqrt(5));
const points: number[] = [];
let landCount = 0;
const t0 = Date.now();

for (let i = 0; i < N; i++) {
	const y = 1 - (i / (N - 1)) * 2;
	const r = Math.sqrt(1 - y * y);
	const theta = golden * i;
	const lat = (Math.asin(y) * 180) / Math.PI;
	const lon =
		(((Math.atan2(Math.sin(theta) * r, Math.cos(theta) * r) * 180) / Math.PI + 540) % 360) - 180;
	if (!land.features.some((f) => geoContains(f, [lon, lat]))) continue;
	landCount++;
	let idx = -1;
	for (let c = 0; c < countries.length; c++) {
		if (inBox(c, lon, lat) && geoContains(countries[c], [lon, lat])) {
			idx = groupOf[c];
			break;
		}
	}
	points.push(Math.round(lat * 100) / 100, Math.round(lon * 100) / 100, idx);
}

/**
 * Parts drawn on their own. The 1:50m countries have no England outline, so England is
 * the UK's land on Great Britain outside rough lines for Scotland and Wales. Good enough
 * at about 1° per voxel; it is not a border.
 */
const scotland = (lat: number, lon: number) =>
	(lon < -3.6 && lat > 54.55) ||
	lat > (lon < -3.05 ? 54.9 : lon > -2.03 ? 55.8 : 54.98 + (lon + 3.05) * 0.81);
const wales = (lat: number, lon: number) =>
	lat > 51.35 && lat < 53.35 && lon < (lat < 51.9 ? -2.7 : -3.06);
const northernIreland = (lat: number, lon: number) => lon < -5.3 && lat > 54;
const parts = [
	{
		id: '826-ENG',
		of: '826',
		name: 'England',
		test: (lat: number, lon: number) =>
			!northernIreland(lat, lon) && !scotland(lat, lon) && !wales(lat, lon)
	}
];
const partBase = ids.length + small.length;
const partPoints = parts.map(() => [] as [number, number][]);
parts.forEach((part, k) => {
	const parent = ids.indexOf(part.of);
	for (let i = 0; i < points.length; i += 3) {
		if (points[i + 2] !== parent || !part.test(points[i], points[i + 1])) continue;
		points[i + 2] = partBase + k;
		partPoints[k].push([points[i], points[i + 1]]);
	}
});

const pointsPer = new Array(ids.length).fill(0);
for (let i = 2; i < points.length; i += 3)
	if (points[i] >= 0 && points[i] < ids.length) pointsPer[points[i]]++;

const out = {
	source: `Natural Earth 1:50m land, 1:10m small countries, via world-atlas@${atlasVersion}`,
	generated: 'scripts/build-globe.ts — do not edit by hand',
	sphere: N,
	/** flat [lat, lon, countryIndex] triples; countryIndex -1 = land with no country */
	points,
	/** n = land points; 0 means the country is drawn as a marker only */
	countries: [
		...largest.map((f, i) => ({
			id: String(f.id),
			name: f.properties.name,
			c: centroid(f),
			n: pointsPer[i]
		})),
		...small.map((f) => ({ id: String(f.id), name: f.properties.name, c: centroid(f), n: 0 })),
		...parts.map((part, k) => {
			const pts = partPoints[k];
			const mean = (j: 0 | 1) =>
				Math.round((pts.reduce((a, p) => a + p[j], 0) / pts.length) * 100) / 100;
			return { id: part.id, name: part.name, c: [mean(0), mean(1)], n: pts.length };
		})
	]
};

writeFileSync(OUT, JSON.stringify(out));
console.log(
	`globe: ${landCount} land points of ${N}, ${ids.length} countries + ${small.length} small, ${Date.now() - t0} ms`
);
