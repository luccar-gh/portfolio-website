/**
 * The companion: one small creature, a form for each palette. Drawn by hand as string
 * maps, like the other sprites (pixel/sprites.ts), one char a pixel. A form is the same
 * body with its own ears, tail and marks, in its own colors: the creature lies on the
 * page, it is not printed on it, so its colors are objects (--obj-*), never slots.
 *
 * Front-facing, 20 × 22. The rows over the ears are room for the stretch of a jump.
 */
import type { ColorMap } from '#lib/pixel/sprites.ts';
import type { Palette } from '#lib/design/palettes.ts';

export const W = 20;
export const H = 22;

/**
 * The body every form shares. o outline, b body, d its shade, l belly, e eye, w the
 * eye's glint; the mouth is outline. Each form brings its own a and k (accents).
 */
export const BODY = [
	'....................',
	'....................',
	'....................',
	'....................',
	'....................',
	'....................',
	'....................',
	'....................',
	'......oooooo........',
	'....oobbbbbboo......',
	'...obbbbbbbbbbo.....',
	'..obbbbbbbbbbbdo....',
	'..obbbbbbbbbbbdo....',
	'.obbwebbbbbbwebdo...',
	'.obbeebbbbbbeebdo...',
	'.obbeebbbbbbeebdo...',
	'.obbbbbboobbbbbdo...',
	'.obbbbbbbbbbbbbdo...',
	'..obbbllllllbbdo....',
	'..obbbbllllbbbdo....',
	'..obbboooooobbdo....',
	'...ooo......ooo.....'
];

/** the rows a breath or a crouch takes out, lowest first */
const WAIST = [19, 17];
/** the row a jump doubles */
const STRETCH = 17;
/** the eyes' rows, for a blink: the last becomes the closed lid */
const EYES = [13, 14, 15];

export type FormId = 'water' | 'spark' | 'ember' | 'fold' | 'moon' | 'ghost';

type Layers = string[][];

export type Form = {
	id: FormId;
	/** behind the body: fills only what is empty there (tails, the backs of ears) */
	back: Layers;
	/** over it: crests, marks */
	front: Layers;
	/** the second idle frame's layers, where something flickers (unset: the same) */
	back2?: Layers;
	front2?: Layers;
	colors: ColorMap;
	/** floats over its perch and glides from one to the next instead of jumping */
	floats?: boolean;
};

const blank = () => Array.from({ length: H }, () => '.'.repeat(W));

/**
 * A layer from the rows it touches, the first at row `top`. With `mirror`, each pixel is
 * drawn again flipped about the body's middle (column c and 17 − c): for ears.
 */
export function layer(top: number, rows: string[], mirror = false): string[] {
	const out = blank().map((r) => [...r]);
	rows.forEach((row, i) => {
		[...row].forEach((c, x) => {
			if (c === '.') return;
			out[top + i][x] = c;
			if (mirror) out[top + i][17 - x] = c;
		});
	});
	return out.map((r) => r.join(''));
}

/** Lay layers on a base: `under` fills only empty pixels, `over` replaces; x erases. */
export function compose(base: string[], under: Layers, over: Layers): string[] {
	const out = base.map((r) => [...r]);
	const put = (l: string[], only: boolean) =>
		l.forEach((row, y) =>
			[...row].forEach((c, x) => {
				if (c === '.' || (only && out[y][x] !== '.')) return;
				out[y][x] = c === 'x' ? '.' : c;
			})
		);
	for (const l of under) put(l, true);
	for (const l of over) put(l, false);
	return out.map((r) => r.join(''));
}

const obj = (name: string) => `var(--obj-${name})`;

export const forms: Record<FormId, Form> = {
	/* Blau: water. Foam white, round ears, a drop of water on its head. */
	water: {
		id: 'water',
		back: [layer(6, ['..ooo', '.oaaao', '.oakao', '..oaao'], true)],
		front: [
			layer(3, [
				'........oo',
				'.......oaao',
				'......oaaaao',
				'......oawaao',
				'......oaaaao',
				'.......oooo'
			])
		],
		front2: [
			layer(4, ['........oo', '.......oaao', '......oawaao', '......oaaaao', '.......oooo'])
		],
		colors: {
			o: obj('ink'),
			b: obj('silver-light'),
			d: obj('silver'),
			l: obj('paper'),
			e: obj('ink'),
			w: obj('paper'),
			a: obj('blue'),
			k: obj('blue-dark')
		}
	},

	/* Gelb: spark. Electric blue, two feelers with a bulb each, a cord and a plug for a tail. */
	spark: {
		id: 'spark',
		back: [
			layer(1, ['..ooo', '.oaaao', '.oaaao', '..ooo', '...o', '....o', '....o', '.....o'], true),
			layer(10, [
				'.................o.o',
				'................oooo',
				'................okko',
				'................oooo',
				'..................o',
				'..................o',
				'.................o',
				'................o'
			])
		],
		front: [],
		back2: [
			layer(1, ['..ooo', '.okkko', '.okkko', '..ooo', '...o', '....o', '....o', '.....o'], true),
			layer(9, [
				'................a..a',
				'.................o.o',
				'................oooo',
				'................okko',
				'................oooo',
				'..................o',
				'..................o',
				'.................o',
				'................o'
			])
		],
		colors: {
			o: obj('ink'),
			b: obj('blue'),
			d: obj('blue-dark'),
			l: obj('blue'),
			e: obj('ink'),
			w: obj('paper'),
			a: obj('yellow'),
			k: obj('paper')
		}
	},

	/* Rot: ember. A little candle: wax for a body, a flame for a head, a drip or two. */
	ember: {
		id: 'ember',
		back: [],
		front: [
			layer(1, [
				'.........o',
				'........oao',
				'........oao',
				'.......oaaao',
				'.......oakao',
				'.......oakko',
				'........oko',
				'.........o'
			]),
			layer(9, ['.......l..l', '.......l'])
		],
		front2: [
			layer(1, [
				'........o',
				'.......oao',
				'.......oaao',
				'.......oaaao',
				'.......oakao',
				'.......okkao',
				'........oko',
				'.........o'
			]),
			layer(9, ['.......l..l', '.......l'])
		],
		colors: {
			o: obj('ink'),
			b: obj('cream'),
			d: obj('bronze'),
			l: obj('paper'),
			e: obj('ink'),
			w: obj('paper'),
			a: obj('red'),
			k: obj('yellow')
		}
	},

	/* Paper: fold. Folded from a sheet: ears cut straight, a crease, a pleated fan for a tail. */
	fold: {
		id: 'fold',
		back: [
			layer(2, ['..o', '..oo', '..oao', '..oaao', '..oaaao', '..obbbbo', '...obbbo'], true),
			layer(9, [
				'................oooo',
				'................obdo',
				'................odbo',
				'................obdo',
				'................odbo',
				'................obo',
				'................oo'
			])
		],
		front: [layer(9, ['........d', '........d', '........d'])],
		colors: {
			o: obj('ink'),
			b: obj('paper'),
			d: obj('line'),
			l: obj('paper'),
			e: obj('ink'),
			w: obj('paper'),
			a: obj('red'),
			k: obj('red')
		}
	},

	/* Nacht: moon. Black as the page, drawn by its own light: a pale outline, eyes and a
	   crescent in moonlight yellow, long ears that fold over at the tips. */
	moon: {
		id: 'moon',
		back: [
			layer(1, ['oo', 'obo', '.obo', '.obbo', '.obbo', '..obbo', '..obbbo', '...obbo'], true),
			layer(9, [
				'..................oo',
				'.................oao',
				'.................oo',
				'.................ob',
				'................obo',
				'................obo',
				'................obo',
				'................oo'
			])
		],
		front: [layer(9, ['.........aa', '........a', '.........aa'])],
		colors: {
			o: obj('paper'),
			b: obj('ink'),
			d: obj('wood'),
			l: obj('wood'),
			e: obj('yellow'),
			w: obj('paper'),
			a: obj('yellow'),
			k: obj('yellow')
		}
	},

	/* Negativ: ghost. The secret one floats: no feet, a round hem, three sparks over it. */
	ghost: {
		id: 'ghost',
		floats: true,
		back: [layer(4, ['....o', '...oao', '....o..o', '.......o'], true)],
		front: [layer(19, ['..obbbbbbbbbbdo', '...obbbbbbbbdo', '....oooooooooo'])],
		back2: [layer(3, ['....o', '...oao', '....o', '.....o.o', '.......o'], true)],
		front2: [layer(19, ['..obbbbbbbbbbdo', '...obbbbbbbbdo', '....oooooooooo'])],
		colors: {
			o: obj('ink'),
			b: obj('paper'),
			d: obj('silver'),
			l: obj('silver-light'),
			e: obj('ink'),
			w: obj('paper'),
			a: obj('red'),
			k: obj('red')
		}
	}
};

/** Which form goes with which palette. */
export const FORM_OF: Record<Palette['id'], FormId> = {
	blau: 'water',
	gelb: 'spark',
	rot: 'ember',
	paper: 'fold',
	nacht: 'moon',
	negativ: 'ghost'
};

export type Pose = 'stand' | 'breathe' | 'blink' | 'crouch' | 'rise' | 'fall' | 'talk';

/** the row under the mouth: talking opens it a pixel down */
const MOUTH = 17;

/** Take rows out (lowest first), dropping everything above them down to close the gap. */
function squash(map: string[], rows: number[]): string[] {
	const out = [...map];
	for (const r of rows) {
		out.splice(r, 1);
		out.unshift('.'.repeat(W));
	}
	return out;
}

/** Double a row, pushing everything above it up a row. */
function stretch(map: string[], row: number): string[] {
	const out = [...map];
	out.splice(row, 0, out[row]);
	out.shift();
	return out;
}

/** One frame of a form in a pose. */
export function frame(form: Form, pose: Pose): string[] {
	const second = pose === 'breathe';
	let map = compose(
		BODY,
		second && form.back2 ? form.back2 : form.back,
		second && form.front2 ? form.front2 : form.front
	);
	if (pose === 'blink')
		map = map.map((row, y) =>
			EYES.includes(y) ? row.replace(/[ew]/g, y === EYES.at(-1) ? 'o' : 'b') : row
		);
	if (pose === 'talk')
		map = map.map((row, y) => (y === MOUTH ? row.slice(0, 8) + 'oo' + row.slice(10) : row));
	if (pose === 'breathe') map = squash(map, WAIST.slice(0, 1));
	if (pose === 'crouch') map = squash(map, WAIST);
	if (pose === 'rise') map = stretch(map, STRETCH);
	return map;
}

/** Every pixel of a frame in one color: the flash of a change of form. */
export function silhouette(map: string[]): string[] {
	return map.map((row) => row.replace(/[^.]/g, 'f'));
}
