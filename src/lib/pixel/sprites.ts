/**
 * Pixel sprites as string maps. One char = one pixel.
 * Colors are palette slots so every sprite follows the active palette.
 */
export type ColorMap = Record<string, string>;

export const ink: ColorMap = {
	o: 'var(--c-ink)',
	s: 'var(--c-stone)',
	d: 'var(--c-line)',
	c: 'var(--c-blue)',
	C: 'color-mix(in srgb, var(--c-blue) 70%, var(--c-ink))',
	r: 'var(--c-red)',
	y: 'var(--c-yellow)',
	b: 'var(--c-blue)'
};

/** Stickers are physical objects: they keep their colors whatever the palette. */
export const sticker: ColorMap = {
	o: 'var(--obj-ink)',
	s: 'var(--obj-paper)',
	d: 'var(--obj-line)',
	c: 'var(--obj-blue)',
	C: 'var(--obj-blue-dark)'
};

/** Hand, 18 × 24. Made by hand, too. */
export const hand = [
	'.......ooo........',
	'......ossdo.......',
	'......ossdo.......',
	'......ossdo.......',
	'......ossdo.......',
	'......ossdo.......',
	'...oooossdo.......',
	'..ossdossdoooo....',
	'..ossdossdossdo...',
	'..ossdossdossdooo.',
	'..ossdossdossdosdo',
	'..ossdossdossdosdo',
	'..ossdossdossdosdo',
	'.ooooosssdsooooooo',
	'ossossssssssssssdo',
	'ossossssssssssssdo',
	'ossossssssssssssdo',
	'.oosssssssssssssdo',
	'...oossssssssssoo.',
	'....osssssssssso..',
	'...occcccccccccco.',
	'...occcccccccccco.',
	'...oCCCCCCCCCCCCo.',
	'....oooooooooooo..'
];

/** Rasterize a Bauhaus primitive onto an n × n pixel grid. */
export function shape(
	kind: 'circle' | 'triangle' | 'square' | 'split',
	n: number,
	c = 'x'
): string[] {
	const rows: string[] = [];
	for (let y = 0; y < n; y++) {
		let row = '';
		for (let x = 0; x < n; x++) {
			const cx = x + 0.5 - n / 2;
			const cy = y + 0.5 - n / 2;
			let on = false;
			let ch = c;
			if (kind === 'circle') on = cx * cx + cy * cy <= (n / 2) * (n / 2);
			else if (kind === 'square') on = true;
			else if (kind === 'triangle') {
				const half = ((y + 1) / n) * (n / 2);
				on = Math.abs(cx) <= half;
			} else if (kind === 'split') {
				// square cut on the diagonal: one half solid, the other only outlined
				const edge = x === 0 || y === 0 || x === n - 1 || y === n - 1;
				on = x <= y || edge || x === y + 1;
				ch = x <= y ? c : 'o';
			}
			row += on ? ch : '.';
		}
		rows.push(row);
	}
	return rows;
}

/** Merge horizontal runs of the same color into rects (fewer SVG nodes). */
export function runs(map: string[]): { x: number; y: number; w: number; c: string }[] {
	const out: { x: number; y: number; w: number; c: string }[] = [];
	map.forEach((row, y) => {
		let x = 0;
		while (x < row.length) {
			const c = row[x];
			if (c === '.') {
				x++;
				continue;
			}
			let w = 1;
			while (row[x + w] === c) w++;
			out.push({ x, y, w, c });
			x += w;
		}
	});
	return out;
}

/**
 * Turn arrows for the 3D car, 12 × 12: an open ring with its head at the top. The
 * right one turns clockwise; the left one is its mirror. Drawn in currentColor.
 */
export const turnRight = [
	'............',
	'......k.....',
	'....kkkk....',
	'..kk..k.....',
	'.k..........',
	'.k........k.',
	'.k........k.',
	'.k........k.',
	'.k........k.',
	'..kk....kk..',
	'....kkkk....',
	'............'
];
export const turnLeft = turnRight.map((row) => [...row].reverse().join(''));

/** open and shut, for a fold (the manifesto): 2 px strokes on an 8 px square */
export const plus = [
	'........',
	'...kk...',
	'...kk...',
	'.kkkkkk.',
	'.kkkkkk.',
	'...kk...',
	'...kk...',
	'........'
];
export const minus = plus.map((row, y) => (y === 3 || y === 4 ? row : '........'));

/**
 * The mark of Aldus Manutius, the Venetian printer, a dolphin round an anchor. It is
 * Festina lente drawn, speed held by weight, and stands beside the motto (Motto.svelte).
 * One ink, like the school logos; where the dolphin crosses the shank a pixel of ground
 * parts them.
 */
export const aldus = [
	'.............kkkkkk.............',
	'............kk....kk............',
	'............kk....kk............',
	'.............kkkkkk.............',
	'...............kk...............',
	'.......kkkkkkkkkkkkkkkkkk.......',
	'.......kkkkkkkkkkkkkkkkkk.......',
	'...............kk...............',
	'...............kk...............',
	'...............kk...k...........',
	'..................kk............',
	'.................kkk............',
	'.............kkkkkk.............',
	'...........kkkkkkkkkk...........',
	'..........kkkkkkkkkkkk..........',
	'........kkkkkkkkkkkkkkk.........',
	'.......kkkkkkkkkkkkkkkkk........',
	'.....kkkkkkkkk......kkkkk....k..',
	'....kkkkkkkk...kk.....kkkk..k...',
	'...kkk.kkkk....kk......kkkkkk...',
	'...kkkkkkk.....kk.......kkkk....',
	'...kkkkkkkk....kk........kkkk...',
	'kkkkkkkk..kk...kk...........k...',
	'...kkkk........kk............k..',
	'...............kk...............',
	'...............kk...............',
	'..k............kk............k..',
	'..kk...........kk...........kk..',
	'..kkk..........kk..........kkk..',
	'.k..kk.........kk.........kk..k.',
	'.....kk........kk........kk.....',
	'......kk.......kk.......kk......',
	'.......kkk.....kk.....kkk.......',
	'........kkkk...kk...kkkk........',
	'..........kkkkkkkkkkkk..........',
	'............kkkkkkkk............'
];

/**
 * The out-of-the-site arrow, ↗ drawn with a one-pixel line on an 8 px square, as thin
 * as the character was. The character itself has an emoji form, and iPhones show that
 * one (Carlos, 26 Dec 2026).
 */
export const outArrow = [
	'...kkkkk',
	'......kk',
	'.....k.k',
	'....k..k',
	'...k...k',
	'..k.....',
	'.k......',
	'k.......'
];

/**
 * The map pin by "Based in Copenhagen": red r with an ink edge k, as the square it
 * replaced had (red alone is under 3:1 on Blau), and a hole the page shows through
 * (Carlos, 27 Dec 2026).
 */
export const pin = [
	'...kkkk...',
	'.kkrrrrkk.',
	'.krrrrrrk.',
	'krrrrrrrrk',
	'krrr..rrrk',
	'krrr..rrrk',
	'krrrrrrrrk',
	'.krrrrrrk.',
	'.kkrrrrkk.',
	'..krrrrk..',
	'...krrk...',
	'...krrk...',
	'....kk....'
];

/*
 * The visitor's three tools, in pixels like the rest of the page (Carlos, 27 Dec 2026),
 * built into cursors by design/cursor.ts. Each is drawn on clean 45° steps.
 */

/** the arrow, outline o and fill f; its tip, the hotspot, is the top left pixel */
export const arrowCursor = [
	'o.............',
	'oo............',
	'ofo...........',
	'offo..........',
	'offfo.........',
	'offffo........',
	'offfffo.......',
	'offffffo......',
	'offfffffo.....',
	'offffffffo....',
	'offfffffffo...',
	'offffffffffo..',
	'offffffoooooo.',
	'offfoffo......',
	'offo.offo.....',
	'ofo..offo.....',
	'oo....offo....',
	'o.....offo....',
	'.......offo...',
	'.......offo...',
	'........oo....'
];

/**
 * The pencil: lead l at the bottom left (the hotspot), cream wood c, yellow body y, a
 * silver ferrule f and the red end r, outlined in ink k. Short and stout, about three
 * times as long as it is wide (Carlos, 27 Dec 2026: the long thin one read as a stick).
 */
export const pencilCursor = [
	'........kkk.',
	'.......krrrk',
	'......kfrrrk',
	'.....kfffrrk',
	'....kyyfffk.',
	'...kyyyyfk..',
	'..kyyyyyk...',
	'.kyyyyyk....',
	'kcyyyyk.....',
	'kccyyk......',
	'klcck.......',
	'lkkk........'
];

/**
 * The eraser: a red rubber r in a blue sleeve b with a paper band p, outlined in ink k.
 * A block, not much longer than it is wide, as the pencil (Carlos, 27 Dec 2026). It rubs
 * with the end of the rubber, around pixel 3, 11 (ERASER_TIP).
 */
export const eraserCursor = [
	'........kk....',
	'.......kbbk...',
	'......kbbbbk..',
	'.....kbbbbbbk.',
	'....kppbbbbbbk',
	'...kbbppbbbbbk',
	'..krbbbppbbbk.',
	'.krrrbbbppbk..',
	'krrrrrbbbpk...',
	'krrrrrrbbk....',
	'.krrrrrrk.....',
	'..krrrrk......',
	'...krrk.......',
	'....kk........'
];

/** a pixel arrow down into a tray, x: download (Talk's documents, the portfolio in Work) */
export const download = [
	'...xx...',
	'...xx...',
	'...xx...',
	'.xxxxxx.',
	'..xxxx..',
	'...xx...',
	'x......x',
	'xxxxxxxx'
];

/** an egg, outline o and shell k: the footer counts the hidden things with three */
export const egg = [
	'...oo...',
	'..okko..',
	'.okkkko.',
	'.okkkko.',
	'okkkkkko',
	'okkkkkko',
	'okkkkkko',
	'okkkkkko',
	'.okkkko.',
	'..oooo..'
];
/** two sheets, one over the other: copy */
export const copySheets = [
	'kkkkk...',
	'k...k...',
	'k..kkkkk',
	'k..k...k',
	'kkkk...k',
	'...k...k',
	'...kkkkk'
];
/** a tick: copied */
export const tick = [
	'.......k',
	'......kk',
	'k....kk.',
	'kk..kk..',
	'.kkkk...',
	'..kk....',
	'........'
];

/*
 * The hobbies, one icon each for their post-its (Off-screen). All on the same 16 × 16
 * grid with the same weight, so they read as one set. Printed objects: fixed colors,
 * whatever the palette. k ink, p paper, l line, r red, y yellow, b blue, w wood.
 * Each is drawn to read on its note's color (yellow, cream, blue, red, yellow, cream).
 */
export const printed: ColorMap = {
	k: 'var(--obj-ink)',
	p: 'var(--obj-paper)',
	l: 'var(--obj-line)',
	r: 'var(--obj-red)',
	y: 'var(--obj-yellow)',
	b: 'var(--obj-blue)',
	w: 'var(--obj-wood)'
};

/** A pawn on a strip of board. */
const pawn = [
	'................',
	'......kkkk......',
	'.....kkkkkk.....',
	'.....kpkkkk.....',
	'.....kkkkkk.....',
	'......kkkk......',
	'.....kkkkkk.....',
	'......kkkk......',
	'......kkkk......',
	'.....kkkkkk.....',
	'....kkkkkkkk....',
	'...kkkkkkkkkk...',
	'...kkkkkkkkkk...',
	'................',
	'kkppkkppkkppkkpp',
	'ppkkppkkppkkppkk'
];

/** An open book, lines of text on both pages, the blue cover under them. */
const book = [
	'................',
	'................',
	'.kkkkkk..kkkkkk.',
	'kppppppkkppppppk',
	'kpkkkkpkkpkkkkpk',
	'kppppppkkppppppk',
	'kpkkkppkkpkkkkpk',
	'kppppppkkppppppk',
	'kpkkkkpkkpkkkppk',
	'kppppppkkppppppk',
	'kpkkkppkkppppppk',
	'kppppppkkppppppk',
	'kkkkkkkkkkkkkkkk',
	'.bbbbbbkkbbbbbb.',
	'................',
	'................'
];

/** A sailboat: two paper sails on an ink mast, a red hull, a bit of sea. */
const boat = [
	'.......k........',
	'.......kp.......',
	'.......kpp......',
	'......pkppp.....',
	'......pkpppp....',
	'.....ppkppppp...',
	'.....ppkpppppp..',
	'....pppkppppppp.',
	'.......k........',
	'rrrrrrrrrrrrrrrr',
	'.rrrrrrrrrrrrrr.',
	'..rrrrrrrrrrrr..',
	'................',
	'pp..pppp..pppp..',
	'..pppp..pppp..pp',
	'................'
];

/** A painter's palette, three colors on it and a hole for the thumb. */
const palette = [
	'................',
	'.....kkkkkk.....',
	'...kkppppppkk...',
	'..kpbbppyyprrk..',
	'.kppbbppyyprrpk.',
	'.kppppppppppppk.',
	'kppppppppppppppk',
	'kppppppppppppppk',
	'kpppppppppkkpppk',
	'kppppppppk..kppk',
	'.kpppppppk..kpk.',
	'.kppppppppkkpk..',
	'..kppppppppkk...',
	'...kkkkkkkk.....',
	'................',
	'................'
];

/** A blue pencil writing a line. */
const pencil = [
	'.............kk.',
	'............krrk',
	'...........krrrk',
	'..........klrrk.',
	'.........kbllk..',
	'........kbbbk...',
	'.......kbbbk....',
	'......kbbbk.....',
	'.....kbbbk......',
	'....kbbbk.......',
	'...kwbbk........',
	'..kwwwk.........',
	'..kwwk..........',
	'..kkk...........',
	'................',
	'...kkkk.kkk.kkk.'
];

/** Outdoors: an ink mountain with snow on top, a blue one behind it and the sun. */
const outdoors = [
	'................',
	'.............yy.',
	'............yyyy',
	'............yyyy',
	'.............yy.',
	'......k.........',
	'.....kpk...b....',
	'....kpppk.bbb...',
	'...kkpkpkkbbbb..',
	'..kkkkkkkkkbbbb.',
	'.kkkkkkkkkkkbbbb',
	'kkkkkkkkkkkkkbbb',
	'kkkkkkkkkkkkkkbb',
	'kkkkkkkkkkkkkkkb',
	'kkkkkkkkkkkkkkkk',
	'................'
];

/** the icon for each hobby, by its name in content/offscreen.ts */
export const hobbyIcons: Record<string, string[]> = {
	Chess: pawn,
	Reading: book,
	Sailing: boat,
	Painting: palette,
	Writing: pencil,
	Outdoors: outdoors
};

/**
 * The seven sections as pictures, for the phone's bottom bar (Island.svelte), 12 × 12,
 * one ink k (Carlos, 26 Dec 2026): Carlos a person, Method the car it carves, Human a
 * heart, Work a briefcase, Off-screen the globe, Anatomy the code the page is made of,
 * Talk a speech bubble. The bar shows five (content/nav.ts); the heart and the code
 * wait here in case one comes back.
 */
export const sectionIcons: Record<string, string[]> = {
	top: [
		'....kkkk....',
		'...kkkkkk...',
		'...kkkkkk...',
		'...kkkkkk...',
		'...kkkkkk...',
		'....kkkk....',
		'............',
		'..kkkkkkkk..',
		'.kkkkkkkkkk.',
		'.kkkkkkkkkk.',
		'.kkkkkkkkkk.',
		'.kkkkkkkkkk.'
	],
	method: [
		'............',
		'............',
		'...kkkkk....',
		'..k..k..k...',
		'.k...k...k..',
		'kkkkkkkkkkk.',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'..kk....kk..',
		'..kk....kk..',
		'............',
		'............'
	],
	human: [
		'............',
		'.kkk....kkk.',
		'kkkkk..kkkkk',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'.kkkkkkkkkk.',
		'..kkkkkkkk..',
		'...kkkkkk...',
		'....kkkk....',
		'.....kk.....',
		'............'
	],
	work: [
		'............',
		'....kkkk....',
		'...k....k...',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'kkkkk..kkkkk',
		'k....kk....k',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'............'
	],
	offscreen: [
		'....kkkk....',
		'..kk.kk.kk..',
		'.k..k..k..k.',
		'.k.k....k.k.',
		'k..k....k..k',
		'kkkkkkkkkkkk',
		'k..k....k..k',
		'k..k....k..k',
		'.k.k....k.k.',
		'.k..k..k..k.',
		'..kk.kk.kk..',
		'....kkkk....'
	],
	anatomy: [
		'............',
		'.......k....',
		'.......k....',
		'...k..k.k...',
		'..k...k..k..',
		'.k....k...k.',
		'.k...k....k.',
		'..k..k...k..',
		'...k.k..k...',
		'....k.......',
		'....k.......',
		'............'
	],
	talk: [
		'............',
		'.kkkkkkkkkk.',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'kk..kk..kk.k',
		'kkkkkkkkkkkk',
		'kkkkkkkkkkkk',
		'.kkkkkkkkkk.',
		'..kk........',
		'..k.........',
		'............',
		'............'
	]
};
