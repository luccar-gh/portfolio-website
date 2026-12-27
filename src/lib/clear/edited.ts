/** A change git saw: when, and the short commit hash. Read at build time. */
export type Edit = { at: string; hash: string };

/** "22 Dec 2026", in Copenhagen time, where the commits are made. */
export const editedOn = (iso: string) =>
	new Date(iso).toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'Europe/Copenhagen'
	});
