/**
 * Documents served from static/ (the CV, the case PDFs). Build time only: each one is
 * measured from its file, and a missing file is left out of the page and named in the
 * build log, so a deploy without its PDFs says so instead of shipping quietly.
 */
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type Doc = { label: string; href: string; kind: string; kb: number };
/** a document whose file is not in yet: it keeps its place, waiting (docSlots) */
export type Waiting = { label: string; href: null; kind: string; kb: null };

export function staticDocs(
	dir: string,
	list: readonly { label: string; file: string }[],
	missing = 'left off the page'
): Doc[] {
	return list.flatMap(({ label, file }) => {
		const path = join(process.cwd(), 'static', dir, file);
		if (!existsSync(path)) {
			console.warn(`[docs] missing static/${dir}/${file} (${label}): ${missing}`);
			return [];
		}
		return [
			{
				label,
				href: `/${dir}/${file}`,
				kind: file.split('.').pop()!.toUpperCase(),
				kb: Math.round(statSync(path).size / 1024)
			}
		];
	});
}

/**
 * Like staticDocs, but a missing file keeps its place on the page, drawn as waiting,
 * instead of leaving it: the CV and the portfolio are promised before they are in.
 * Drop the file in static/<dir>/ and the next build turns it into a download.
 */
export function docSlots(
	dir: string,
	list: readonly { label: string; file: string }[]
): (Doc | Waiting)[] {
	const found = staticDocs(dir, list, 'shown as Soon until it is in');
	return list.map(
		({ label, file }) =>
			found.find((d) => d.label === label) ?? {
				label,
				href: null,
				kind: file.split('.').pop()!.toUpperCase(),
				kb: null
			}
	);
}
