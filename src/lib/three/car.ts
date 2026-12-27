/**
 * A white rear-engined coupé in bricks, after the white 911 brick kit, as a
 * voxel grid. The grid is the block a prompt prints; the car is what carving
 * leaves. Pure data, no Three.js, so it can be unit-tested and shared by the
 * scene and the readout.
 *
 * Axes as in the scene: x along the car (front at +x), y up (ground at 0),
 * z across. Voxel centers sit on half units.
 */

export const DIMS = { w: 44, h: 14, d: 20 } as const;

/** What a brick is made of. 0 is the block around the car (carved away). */
export const Mat = {
	block: 0,
	body: 1,
	glass: 2,
	tire: 3,
	rim: 4,
	lamp: 5,
	tail: 6,
	trim: 7
} as const;
export type Mat = (typeof Mat)[keyof typeof Mat];

type Pt = [number, number];

/** Piecewise-linear profile through points sorted by x. */
function profile(pts: Pt[], x: number): number {
	if (x <= pts[0][0]) return pts[0][1];
	for (let i = 1; i < pts.length; i++) {
		const [x1, y1] = pts[i];
		if (x <= x1) {
			const [x0, y0] = pts[i - 1];
			return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
		}
	}
	return pts[pts.length - 1][1];
}

// Side view, rear (-x) to front (+x). Heights are the top of the material.
/** the shoulder: rear haunches, door, then the raised front fenders */
const BELT: Pt[] = [
	[-19.5, 5.6],
	[-16, 6.9],
	[-10, 7.9],
	[-6, 7.3],
	[6, 7.1],
	[10, 7.6],
	[12, 7.9],
	[15, 7.7],
	[18.5, 6.9],
	[19.5, 6.0]
];
/** the hood sits lower, between the fenders */
const HOOD: Pt[] = [
	[6, 6.6],
	[12, 6.2],
	[17, 5.4],
	[19.5, 4.6]
];
/** the flyline: raked windshield, roof crest, then one long curve to the tail */
const ROOF: Pt[] = [
	[-19.5, 6.0],
	[-18, 6.8],
	[-15, 8.0],
	[-12, 9.2],
	[-9, 10.2],
	[-6, 11.0],
	[-3, 11.5],
	[1, 11.5],
	[6.5, 7.0]
];
/** where the glass is, along the car */
const GLASS = {
	windshield: 1.5,
	roofEnd: -4.5,
	rearEnd: -10.5,
	sideFrom: -9.5,
	sideTo: 1.5,
	bPillar: -3.5
};

/** Wheels: axle x, half-width band of the tire, and the arch. Front is narrower. */
const WHEELS = [
	{ x: 12, inner: 5.5, arch: 5 },
	{ x: -10, inner: 4.5, arch: 4 }
];
const AXLE_Y = 3;

/** Plan view: the nose and the tail round off. */
const halfWidth = (x: number) => 7.5 - 0.09 * Math.max(0, Math.abs(x) - 15.5) ** 2;
/** Tumblehome: the cabin narrows above the windows' midline, and toward the tail. */
const cabinHalf = (x: number, y: number) => (y <= 9 ? 6.5 : 5.5) - (x < -12 ? 1 : 0);

/** Cabin bricks get their material once the whole shape is known (glass is a skin). */
const CABIN = 255;

function shape(x: number, y: number, z: number): number {
	const az = Math.abs(z);

	for (const w of WHEELS) {
		const r2 = (x - w.x) ** 2 + (y - AXLE_Y) ** 2;
		if (az >= w.inner && az <= 7.5 && r2 <= 9) return r2 <= 2.5 && az === 7.5 ? Mat.rim : Mat.tire;
		if (az >= w.arch && r2 <= 3.8 ** 2) return Mat.block;
	}
	if (y < 1 || Math.abs(x) > 19.5) return Mat.block;

	// side mirrors: one brick on each door
	if (x === 3.5 && y === 7.5 && az === 7.5) return Mat.body;

	const belt = profile(BELT, x);
	const lower = az <= halfWidth(x) && y <= (az < 4.5 && x > 6 ? profile(HOOD, x) : belt);
	const cabin = x <= 6.5 && az <= cabinHalf(x, y) && y <= profile(ROOF, x);
	if (!lower && !cabin) return Mat.block;
	return lower || y <= belt ? Mat.body : CABIN;
}

export type Voxels = {
	count: number;
	/** xyz per voxel, world units */
	pos: Float32Array;
	/** Mat per voxel */
	mat: Uint8Array;
	/** bricks of block between this voxel and the car; 0 = part of the car */
	sdf: Float32Array;
	/** order in the brick-by-brick build, -1 if not part of the car */
	buildOrder: Int32Array;
	/** the block's three layers round the car: 0 = car, 1 = next to it, 2 = middle, 3 = outermost */
	band: Uint8Array;
	buildCount: number;
	maxSdf: number;
	/** when each brick of block is cut, as its place in the cutting order: 0 goes first
	 *  (the rim), 1 goes last (next to the car); -1 for the car itself */
	carveRank: Float32Array;
	/** index of the voxel on top, -1 on the top layer */
	above: Int32Array;
};

/** A fixed per-voxel jitter in [0, 1) so each shell chips away unevenly. */
const hash = (i: number) => {
	let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
	h ^= h >>> 13;
	h = Math.imul(h, 0xc2b2ae35);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function sampleCar(): Voxels {
	const { w, h, d } = DIMS;
	const count = w * h * d;
	const pos = new Float32Array(count * 3);
	const mat = new Uint8Array(count);
	const above = new Int32Array(count).fill(-1);
	const at = (x: number, y: number, z: number) => (y * d + z) * w + x;

	for (let y = 0; y < h; y++)
		for (let z = 0; z < d; z++)
			for (let x = 0; x < w; x++) {
				const i = at(x, y, z);
				const p = [x - (w - 1) / 2, y + 0.5, z - (d - 1) / 2] as const;
				pos.set(p, i * 3);
				mat[i] = shape(...p);
				if (y < h - 1) above[i] = at(x, y + 1, z);
			}

	const car = (x: number, y: number, z: number) =>
		x >= 0 && x < w && y >= 0 && y < h && z >= 0 && z < d && mat[at(x, y, z)] !== Mat.block;

	const next = new Uint8Array(mat);
	for (let y = 0; y < h; y++)
		for (let z = 0; z < d; z++)
			for (let x = 0; x < w; x++) {
				const i = at(x, y, z);
				const m = mat[i];
				if (m !== Mat.body && m !== CABIN) continue;
				const [px, py, pz] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
				const az = Math.abs(pz);
				const front = !car(x + 1, y, z);
				const back = !car(x - 1, y, z);
				const top = !car(x, y + 1, z);
				const side = !car(x, y, pz > 0 ? z + 1 : z - 1);

				if (m === CABIN) {
					// glass is the skin of the cabin; under it, the dark interior
					const g = GLASS;
					const windshield = px >= g.windshield && az <= 4.5 && (front || top);
					const rear = px <= g.roofEnd && px >= g.rearEnd && az <= 3.5 && (top || back);
					const window =
						side &&
						px >= g.sideFrom &&
						px <= g.sideTo &&
						px !== g.bPillar &&
						py <= profile(ROOF, px) - 1; // a white rail above the glass
					const inside = !(front || back || top || side) && px >= g.rearEnd;
					next[i] = windshield || rear || window || inside ? Mat.glass : Mat.body;
					continue;
				}
				// lamps on the nose of the fenders, the light strip and the grille at the tail
				if (px > 16 && front && (py === 5.5 || py === 6.5) && (az === 5.5 || az === 6.5))
					next[i] = Mat.lamp;
				else if (px < -16 && back && py === 5.5 && az <= 6.5) next[i] = Mat.tail;
				else if (px > 16 && front && py === 1.5 && az <= 4.5) next[i] = Mat.trim;
				else if (px < -16 && back && py === 1.5 && az <= 4.5) next[i] = Mat.trim;
			}
	// the engine grille, on the lid
	for (let i = 0; i < count; i++) {
		const [px, , pz] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
		const up = above[i];
		if (next[i] === Mat.body && px >= -17.5 && px <= -14.5 && Math.abs(pz) <= 2.5)
			if (up < 0 || next[up] === Mat.block) next[i] = Mat.trim;
	}
	mat.set(next);

	// Distance from the car, in bricks: a breadth-first pass over the grid.
	const sdf = new Float32Array(count).fill(Infinity);
	const queue = new Int32Array(count);
	let head = 0;
	let tail = 0;
	for (let i = 0; i < count; i++)
		if (mat[i] !== Mat.block) {
			sdf[i] = 0;
			queue[tail++] = i;
		}
	const plane = w * d;
	while (head < tail) {
		const i = queue[head++];
		const x = i % w;
		const z = Math.floor(i / w) % d;
		const y = Math.floor(i / plane);
		const next = [
			x > 0 ? i - 1 : -1,
			x < w - 1 ? i + 1 : -1,
			z > 0 ? i - w : -1,
			z < d - 1 ? i + w : -1,
			y > 0 ? i - plane : -1,
			y < h - 1 ? i + plane : -1
		];
		for (const n of next)
			if (n >= 0 && sdf[n] === Infinity) {
				sdf[n] = sdf[i] + 1;
				queue[tail++] = n;
			}
	}

	const buildOrder = new Int32Array(count).fill(-1);
	const band = new Uint8Array(count);
	let maxSdf = 0;
	let buildCount = 0;
	// Loop order is y, z, x: bottom-up, row by row. Brick by brick.
	for (let i = 0; i < count; i++) {
		const s = sdf[i];
		band[i] = s <= 0 ? 0 : s <= 2 ? 1 : s <= 5 ? 2 : 3;
		if (s <= 0) buildOrder[i] = buildCount++;
		else maxSdf = Math.max(maxSdf, s);
	}
	// the cutting order: deepest first, so the rim goes before the bricks next to the car
	const cut: number[] = [];
	for (let i = 0; i < count; i++) if (sdf[i] > 0) cut.push(i);
	const depth = (i: number) => (sdf[i] - 1 + hash(i)) / maxSdf;
	cut.sort((a, b) => depth(b) - depth(a));
	const carveRank = new Float32Array(count).fill(-1);
	cut.forEach((i, k) => (carveRank[i] = k / Math.max(1, cut.length - 1)));
	return { count, pos, mat, sdf, band, buildOrder, buildCount, maxSdf, carveRank, above };
}

/** Bricks that never carry a stud on top: glass and lamps are tiles, tires are round. */
export const smooth = (m: number) =>
	m === Mat.glass || m === Mat.lamp || m === Mat.tail || m === Mat.tire || m === Mat.rim;

/* ---------- timelines: t in [0, 1] -> per-voxel scale ---------- */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * "Now" keeps the Pareto rule, as How I work says (Carlos, 26 Dec 2026): the block prints
 * in and the outer 80% of the bricks to cut are gone by `block`, a fifth of the timeline.
 * The last 20%, next to the car where the details are, takes the other four fifths.
 */
export const NOW = { appear: [0.0, 0.06], carve: [0.08, 0.95], block: 0.2 } as const;

/** "Now": the whole block prints in at once, then gets carved outside-in. */
export function nowScale(v: Voxels, i: number, t: number): number {
	const y01 = v.pos[i * 3 + 1] / DIMS.h;
	const appearAt = NOW.appear[0] + (1 - y01) * (NOW.appear[1] - NOW.appear[0]);
	const grow = clamp01((t - appearAt) / 0.02);
	if (v.sdf[i] <= 0) return grow;
	// the outer 80% of the bricks go by `block`, the fifth next to the car takes the rest
	const r = v.carveRank[i];
	const removeAt =
		r < 0.8
			? NOW.carve[0] + (r / 0.8) * (NOW.block - NOW.carve[0])
			: NOW.block + ((r - 0.8) / 0.2) * (NOW.carve[1] - NOW.block);
	return Math.min(grow, clamp01((removeAt + 0.012 - t) / 0.012));
}

/** "Then": only the final form, placed one brick at a time, bottom-up. */
export function thenScale(v: Voxels, i: number, t: number): number {
	const k = v.buildOrder[i];
	if (k < 0) return 0;
	const at = 0.01 + (k / Math.max(1, v.buildCount - 1)) * 0.97;
	return clamp01((t - at) / 0.004);
}

export function bricksPlaced(v: Voxels, t: number): number {
	return Math.round(clamp01((t - 0.01) / 0.97) * v.buildCount);
}

export function voxelsRemaining(v: Voxels, t: number): number {
	if (t < NOW.appear[1]) return Math.round((t / NOW.appear[1]) * v.count);
	let n = 0;
	for (let i = 0; i < v.count; i++) if (nowScale(v, i, t) > 0.5) n++;
	return n;
}

/** What the camera shows, reported by the scene after each render. Angles in degrees. */
export type View = { yaw: number; pitch: number; calls: number };

let cached: Voxels | null = null;
/** Sampled once per page; shared by the scene and the stats readout. */
export function getCar(): Voxels {
	return (cached ??= sampleCar());
}
