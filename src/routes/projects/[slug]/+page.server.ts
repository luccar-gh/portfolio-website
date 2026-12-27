/**
 * A case page per project, prerendered. Runs at build time only: documents are
 * measured from their files, and a missing one is left out (see staticDocs).
 */
import { error } from '@sveltejs/kit';
import { projects } from '#lib/content/work.ts';
import { staticDocs } from '#lib/server/docs.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => projects.map((p) => ({ slug: p.slug }));

export const load: PageServerLoad = ({ params }) => {
	const i = projects.findIndex((p) => p.slug === params.slug);
	if (i < 0) error(404, 'No such project');
	const project = projects[i];
	const next = projects[(i + 1) % projects.length];
	return {
		index: i,
		project: { ...project, docs: undefined },
		docs: staticDocs('projects', project.docs),
		next: next.slug === project.slug ? null : { slug: next.slug, name: next.name }
	};
};
