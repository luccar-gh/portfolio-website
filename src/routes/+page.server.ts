/**
 * Runs at build time only (the page is prerendered). Reads the real installed
 * versions from node_modules so the Anatomy section can't drift from reality.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { stack } from '#lib/content/stack.ts';
import { profile } from '#lib/content/profile.ts';
import { docSlots } from '#lib/server/docs.ts';
import { codebase } from '#lib/server/codebase.ts';
import type { PageServerLoad } from './$types';

export const prerender = true;

type Edit = { at: string; hash: string };

/** the sections that carry a header, and the component that draws each */
const SECTIONS = {
	method: 'Method',
	human: 'Human',
	work: 'Work',
	offscreen: 'Offscreen',
	anatomy: 'Anatomy',
	talk: 'Talk'
} as const;

/**
 * When the page, and each section, last changed, read from git at build time.
 * A section is its component plus the content, 3D scenes and sibling components it
 * imports (followed down), so a new stamp dates Off-screen. Without git, or where a
 * shallow clone cut the history (its oldest commit seems to touch every file), the
 * date is left out rather than guessed.
 */
function history(root: string): { last: Edit | null; sections: Record<string, Edit | null> } {
	const git = (...args: string[]) => {
		try {
			return execFileSync('git', args, {
				cwd: root,
				encoding: 'utf8',
				stdio: ['ignore', 'pipe', 'ignore']
			}).trim();
		} catch {
			return '';
		}
	};
	if (git('rev-parse', '--is-inside-work-tree') !== 'true') return { last: null, sections: {} };
	const shallow = git('rev-parse', '--git-path', 'shallow');
	const cut = new Set(
		shallow && existsSync(resolve(root, shallow))
			? readFileSync(resolve(root, shallow), 'utf8').split('\n').filter(Boolean)
			: []
	);
	const last = (paths: string[]): Edit | null => {
		const [full, hash, at] = git('log', '-1', '--format=%H %h %cI', '--', ...paths).split(' ');
		return full && !cut.has(full) ? { at, hash } : null;
	};
	const deps = (file: string, seen = new Set<string>()): string[] => {
		if (seen.has(file) || !existsSync(join(root, file))) return [...seen];
		seen.add(file);
		const src = readFileSync(join(root, file), 'utf8');
		for (const m of src.matchAll(/'(#lib\/(?:content|three)\/[^']+|\.\/[^']+\.svelte)'/g)) {
			if (m[1].endsWith('SectionHead.svelte')) continue;
			const next = m[1].startsWith('#lib/')
				? join('src/lib', m[1].slice(5))
				: join(dirname(file), m[1]);
			deps(next, seen);
		}
		return [...seen];
	};
	return {
		last: last(['.']),
		sections: Object.fromEntries(
			Object.entries(SECTIONS).map(([id, name]) => [
				id,
				last(deps(`src/lib/sections/${name}.svelte`))
			])
		)
	};
}

export const load: PageServerLoad = () => {
	const root = process.cwd();
	const version = (pkg: string): string | null => {
		try {
			return JSON.parse(readFileSync(join(root, 'node_modules', pkg, 'package.json'), 'utf8'))
				.version;
		} catch {
			return null;
		}
	};
	const pnpm = process.env.npm_config_user_agent?.match(/pnpm\/([\d.]+)/)?.[1] ?? null;

	return {
		stack: stack.map((s) => ({ ...s, version: version(s.pkg) })),
		build: {
			at: new Date().toISOString(),
			node: process.version.replace(/^v/, ''),
			pnpm
		},
		code: codebase(root),
		history: history(root),
		documents: docSlots('assets', profile.documents)
	};
};
