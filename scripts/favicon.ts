/**
 * favicon.ico, for the browsers and tools that ask for /favicon.ico before they read
 * the page's <link rel="icon">. Without it they got a 404 and kept whatever icon they
 * had saved for the address, another project's on localhost:5173 (Carlos, 26 Dec 2026).
 *
 *   pnpm gen:favicon
 *
 * Made from src/lib/assets/favicon.svg, the one source: its 16 × 16 pixel grid is read
 * straight from the rects and scaled up whole pixels at a time, so the .ico is the same
 * drawing, never resampled. Writes static/favicon.ico (16, 32 and 48 px, PNG inside),
 * committed like og.png. Run it again after changing the SVG.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const SRC = fileURLToPath(new URL('../src/lib/assets/favicon.svg', import.meta.url));
const OUT = fileURLToPath(new URL('../static/favicon.ico', import.meta.url));
const SIZES = [16, 32, 48];

/* ---------- read the grid ---------- */

const svg = readFileSync(SRC, 'utf8');
const box = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
if (!box) throw new Error('favicon.svg has no viewBox');
const N = Number(box[1]);
if (Number(box[2]) !== N) throw new Error('favicon.svg is not square');

const hex = (s: string): [number, number, number, number] => {
	const m = s.match(/^#([0-9a-f]{6})$/i);
	if (!m) throw new Error(`only #rrggbb fills are read, got ${s}`);
	const v = parseInt(m[1], 16);
	return [v >> 16, (v >> 8) & 255, v & 255, 255];
};
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

const grid: [number, number, number, number][] = Array.from({ length: N * N }, () => [0, 0, 0, 0]);
const fills: (string | undefined)[] = [];
for (const [tag] of svg.matchAll(/<\/?(?:g|rect)\b[^>]*>/g)) {
	if (tag.startsWith('</g')) {
		fills.pop();
		continue;
	}
	if (tag.startsWith('<g')) {
		fills.push(attr(tag, 'fill') ?? fills.at(-1));
		continue;
	}
	const fill = attr(tag, 'fill') ?? fills.at(-1);
	if (!fill) continue;
	const [x, y] = [Number(attr(tag, 'x') ?? 0), Number(attr(tag, 'y') ?? 0)];
	const [w, h] = [Number(attr(tag, 'width')), Number(attr(tag, 'height'))];
	for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[j * N + i] = hex(fill);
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
	const k = size / N;
	if (!Number.isInteger(k)) throw new Error(`${size} is not a whole multiple of ${N}`);
	// each row: a filter byte (0, none), then RGBA
	const raw = Buffer.alloc(size * (size * 4 + 1));
	for (let y = 0; y < size; y++) {
		const row = y * (size * 4 + 1);
		for (let x = 0; x < size; x++)
			raw.set(grid[Math.floor(y / k) * N + Math.floor(x / k)], row + 1 + x * 4);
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
