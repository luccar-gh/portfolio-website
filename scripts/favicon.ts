/**
 * favicon.ico, for the browsers and tools that ask for /favicon.ico before they read
 * the page's <link rel="icon">. Without it they got a 404 and kept whatever icon they
 * had saved for the address, another project's on localhost:5173 (Carlos, 26 Dec 2026).
 *
 *   pnpm gen:favicon
 *
 * Made from src/lib/assets/favicon.svg, the one source: the card's black with a white
 * circle three fifths of it across, no pixels (Carlos, 29 Dec 2026). Its rects and circles
 * are drawn here at each size, every pixel as much of each shape as covers it (16 by 16
 * samples), so the .ico is the same drawing, smooth. Writes static/favicon.ico (16, 32
 * and 48 px, PNG inside), committed like og.png. Run it again after changing the SVG.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const SRC = fileURLToPath(new URL('../src/lib/assets/favicon.svg', import.meta.url));
const OUT = fileURLToPath(new URL('../static/favicon.ico', import.meta.url));
const SIZES = [16, 32, 48];

/* ---------- read the shapes ---------- */

const svg = readFileSync(SRC, 'utf8');
const box = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
if (!box) throw new Error('favicon.svg has no viewBox');
const N = Number(box[1]);
if (Number(box[2]) !== N) throw new Error('favicon.svg is not square');

type RGB = [number, number, number];
const hex = (s: string): RGB => {
	const m = s.match(/^#([0-9a-f]{6})$/i);
	if (!m) throw new Error(`only #rrggbb fills are read, got ${s}`);
	const v = parseInt(m[1], 16);
	return [v >> 16, (v >> 8) & 255, v & 255];
};
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const num = (tag: string, name: string, or = 0) => Number(attr(tag, name) ?? or);

type Shape = { fill: RGB; inside: (x: number, y: number) => boolean };
const shapes: Shape[] = [];
for (const [tag] of svg.matchAll(/<(?:rect|circle)\b[^>]*>/g)) {
	const fill = attr(tag, 'fill');
	if (!fill) continue;
	if (tag.startsWith('<rect')) {
		const [x, y, w, h] = [num(tag, 'x'), num(tag, 'y'), num(tag, 'width'), num(tag, 'height')];
		shapes.push({
			fill: hex(fill),
			inside: (px, py) => px >= x && px < x + w && py >= y && py < y + h
		});
	} else {
		const [cx, cy, r] = [num(tag, 'cx'), num(tag, 'cy'), num(tag, 'r')];
		shapes.push({ fill: hex(fill), inside: (px, py) => (px - cx) ** 2 + (py - cy) ** 2 <= r * r });
	}
}

/** one pixel of a size: the average of 16 by 16 samples, each the topmost shape there */
const SAMPLES = 16;
function pixel(size: number, x: number, y: number): [number, number, number, number] {
	const k = N / size;
	const sum = [0, 0, 0, 0];
	for (let j = 0; j < SAMPLES; j++)
		for (let i = 0; i < SAMPLES; i++) {
			const px = (x + (i + 0.5) / SAMPLES) * k;
			const py = (y + (j + 0.5) / SAMPLES) * k;
			const top = shapes.findLast((s) => s.inside(px, py));
			if (!top) continue;
			sum[0] += top.fill[0];
			sum[1] += top.fill[1];
			sum[2] += top.fill[2];
			sum[3] += 255;
		}
	const n = SAMPLES * SAMPLES;
	const a = sum[3] / n;
	// the color of what covers it, its coverage as the alpha
	return a
		? [
				Math.round(sum[0] / (sum[3] / 255)),
				Math.round(sum[1] / (sum[3] / 255)),
				Math.round(sum[2] / (sum[3] / 255)),
				Math.round(a)
			]
		: [0, 0, 0, 0];
}

/* ---------- one PNG per size ---------- */

const chunk = (type: string, data: Buffer) => {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(body));
	return Buffer.concat([len, body, crc]);
};

function png(size: number) {
	// each row: a filter byte (0, none), then RGBA
	const raw = Buffer.alloc(size * (size * 4 + 1));
	for (let y = 0; y < size; y++) {
		const row = y * (size * 4 + 1);
		for (let x = 0; x < size; x++) raw.set(pixel(size, x, y), row + 1 + x * 4);
	}
	const head = Buffer.alloc(13);
	head.writeUInt32BE(size, 0);
	head.writeUInt32BE(size, 4);
	head.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA, deflate, no filter set, no interlace
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk('IHDR', head),
		chunk('IDAT', deflateSync(raw, { level: 9 })),
		chunk('IEND', Buffer.alloc(0))
	]);
}

/* ---------- the .ico: a directory, then the PNGs ---------- */

const images = SIZES.map(png);
const dir = Buffer.alloc(6 + 16 * images.length);
dir.writeUInt16LE(0, 0);
dir.writeUInt16LE(1, 2); // icon
dir.writeUInt16LE(images.length, 4);
let offset = dir.length;
images.forEach((img, i) => {
	const e = 6 + 16 * i;
	dir.writeUInt8(SIZES[i] % 256, e); // 0 means 256
	dir.writeUInt8(SIZES[i] % 256, e + 1);
	dir.writeUInt16LE(1, e + 4); // planes
	dir.writeUInt16LE(32, e + 6); // bits per pixel
	dir.writeUInt32LE(img.length, e + 8);
	dir.writeUInt32LE(offset, e + 12);
	offset += img.length;
});
writeFileSync(OUT, Buffer.concat([dir, ...images]));
console.log(`static/favicon.ico · ${SIZES.join(', ')} px · ${offset} bytes`);
