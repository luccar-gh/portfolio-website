/**
 * What the code stack's layers show about this codebase, read from the source at
 * build time (the home page is prerendered), so none of it is typed by hand.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { projects } from '#lib/content/work.ts';

export type Codebase = {
	/** every page the build writes, as a URL */
	pages: string[];
	components: number;
	/** components with a script of their own, and how many of those are TypeScript */
	scripted: number;
	typed: number;
	/** *.svelte.ts modules: global state made of runes */
	runes: number;
	/** files that import svelte/store */
	stores: number;
	ts: { files: number; lines: number };
	/** the files the page's words come from */
	content: string[];
	/** unit test files, by folder and subject */
	unit: string[];
	/** what the browser tests check, in their own titles */
	e2e: string[];
	/** the colors Tailwind is given in layout.css (its own are switched off), with their values */
	colors: { name: string; value: string }[];
	/** what `pnpm build` runs, from package.json */
	build: string;
};

const walk = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
		d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]
	);

const lines = (file: string) => readFileSync(file, 'utf8').split('\n').length;

export function codebase(root: string): Codebase {
	const src = walk(join(root, 'src'));
	const lib = join(root, 'src', 'lib');
	const routes = join(root, 'src', 'routes');
	const svelte = src.filter((f) => f.endsWith('.svelte'));
	const ts = src.filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));
	const spec = (f: string) => f.endsWith('.spec.ts');

	const pages = src
		.filter((f) => f.startsWith(routes) && /[/\\]\+(page\.svelte|server\.ts)$/.test(f))
		.map((f) => '/' + relative(routes, dirname(f)).split(sep).join('/'))
		.flatMap((url) =>
			url.includes('[slug]') ? projects.map((p) => url.replace('[slug]', p.slug)) : [url]
		)
		.map((url) => (url === '/' ? url : url.replace(/\/$/, '')))
		.sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));

	const e2e = walk(join(root, 'e2e'))
		.filter((f) => f.endsWith('.e2e.ts'))
		.flatMap((f) =>
			[...readFileSync(f, 'utf8').matchAll(/\btest\(\s*(['"])(.+?)\1/g)].map((m) => m[2])
		);

	return {
		pages,
		components: svelte.length,
		scripted: svelte.filter((f) => /<script\b/.test(readFileSync(f, 'utf8'))).length,
		typed: svelte.filter((f) => /<script[^>]*\blang="ts"/.test(readFileSync(f, 'utf8'))).length,
		runes: ts.filter((f) => f.endsWith('.svelte.ts')).length,
		stores: [...svelte, ...ts].filter((f) => /from 'svelte\/store'/.test(readFileSync(f, 'utf8')))
			.length,
		ts: {
			files: ts.filter((f) => !spec(f)).length,
			lines: ts.filter((f) => !spec(f)).reduce((n, f) => n + lines(f), 0)
		},
		content: ts
			.filter((f) => dirname(f) === join(lib, 'content') && !spec(f))
			.map((f) => basename(f))
			.sort(),
		unit: ts
			.filter(spec)
			.map((f) => relative(lib, f).split(sep).join('/').replace('.spec.ts', ''))
			.sort(),
		e2e,
		colors: [
			...readFileSync(join(root, 'src', 'routes', 'layout.css'), 'utf8').matchAll(
				/^\s*--color-([a-z-]+):\s*([^;]+);/gm
			)
		].map((m) => ({ name: m[1], value: m[2].trim() })),
		build: JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts.build
	};
}
