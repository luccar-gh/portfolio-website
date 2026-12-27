/**
 * Weighs the first visit to the home page and fails the build if it is over the
 * limit in src/lib/content/budget.ts. Runs after `vite build` (see package.json).
 *
 * Counts what build/index.html makes the browser download before anything is
 * clicked or scrolled: the HTML, its stylesheets, the JavaScript it imports and
 * preloads, every .woff2 font those stylesheets point at (worst case: a
 * device without Helvetica Neue that also needs accented letters), and every
 * image the HTML itself names (<img src>, SVG <image href>). Text files (SVG
 * included) are counted gzipped, as a server sends them; fonts and bitmaps are
 * already compressed. 3D scenes and the schools' logos load later, only when
 * scrolled to, so they are not part of it.
 *
 * Writes build/weight.json (and the same file for `pnpm preview`), which the Weight
 * layer of the design system reads.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { budget, secondsOn } from '../src/lib/content/budget.ts';

const root = resolve(import.meta.dirname, '..');
const out = join(root, 'build');
const html = join(out, 'index.html');
if (!existsSync(html)) {
	console.error('check-weight: build/index.html is missing. Run vite build first.');
	process.exit(1);
}

type Kind = 'html' | 'css' | 'js' | 'font' | 'image';
const files = new Map<string, Kind>([[html, 'html']]);
const page = readFileSync(html, 'utf8');
const local = (ref: string, from: string) =>
	/^(https?:|data:|\/\/)/.test(ref) ? null : join(ref.startsWith('/') ? out : dirname(from), ref);

for (const tag of page.match(/<link\b[^>]*>/g) ?? []) {
	const rel = tag.match(/\brel="([^"]+)"/)?.[1];
	const href = tag.match(/\bhref="([^"]+)"/)?.[1];
	if (!href || (rel !== 'stylesheet' && rel !== 'modulepreload')) continue;
	const path = local(href, html);
	if (path) files.set(path, rel === 'stylesheet' ? 'css' : 'js');
}
for (const m of page.matchAll(/import\("([^"]+)"\)/g)) {
	const path = local(m[1], html);
	if (path) files.set(path, 'js');
}
for (const m of page.matchAll(/<(?:img\b[^>]*\bsrc|image\b[^>]*\bhref)="([^"]+)"/g)) {
	const path = local(m[1], html);
	if (path) files.set(path, 'image');
}
for (const [path, kind] of [...files]) {
	if (kind !== 'css') continue;
	for (const m of readFileSync(path, 'utf8').matchAll(/url\(([^)]+\.woff2)\)/g)) {
		const font = local(m[1].replace(/["']/g, ''), path);
		if (font) files.set(font, 'font');
	}
}

const bytes = { html: 0, css: 0, js: 0, font: 0, image: 0 } satisfies Record<Kind, number>;
const packed = (path: string, kind: Kind) =>
	kind === 'font' || (kind === 'image' && !path.endsWith('.svg'));
for (const [path, kind] of files) {
	if (!existsSync(path)) {
		console.error(`check-weight: ${relative(root, path)} is referenced but missing.`);
		process.exit(1);
	}
	const body = readFileSync(path);
	bytes[kind] += packed(path, kind) ? body.length : gzipSync(body, { level: 9 }).length;
}

const kb = (n: number) => Math.round((n / 1024) * 10) / 10;
const total = kb(Object.values(bytes).reduce((a, b) => a + b, 0));
const report = {
	kb: total,
	limitKb: budget.kb,
	files: files.size,
	parts: {
		html: kb(bytes.html),
		css: kb(bytes.css),
		js: kb(bytes.js),
		fonts: kb(bytes.font),
		images: kb(bytes.image)
	},
	seconds: Math.round(secondsOn(total) * 100) / 100,
	connection: budget.connection
};
const json = JSON.stringify(report, null, '\t') + '\n';
writeFileSync(join(out, 'weight.json'), json);
// `pnpm preview` serves SvelteKit's own output, not build/: give it the same file
const previewDir = join(root, '.svelte-kit', 'output', 'client');
if (existsSync(previewDir)) writeFileSync(join(previewDir, 'weight.json'), json);

const line = `first load ${total} KB of ${budget.kb} KB (${files.size} files: html ${report.parts.html}, css ${report.parts.css}, js ${report.parts.js}, fonts ${report.parts.fonts}, images ${report.parts.images})`;
if (total > budget.kb) {
	console.error(
		`✘ Too heavy: ${line}. Cut something, or raise the limit in src/lib/content/budget.ts on purpose.`
	);
	process.exit(1);
}
console.log(`✔ Weight: ${line}`);
