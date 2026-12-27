/**
 * The seven sections, numbered as the page is: the hero is 01, so the first one takes
 * you back to the top. The top bar shows the words (Nav.svelte); a phone's bottom bar
 * shows a pixel picture of five of them (Island.svelte, sectionIcons in pixel/sprites.ts).
 * Human and Anatomy stay off it (Carlos, 26 Dec 2026): on a phone they are the two
 * shortest, Anatomy folded to one row, and each passes in a single swipe.
 */
export const sections = [
	{ id: 'top', label: 'Carlos', island: true },
	{ id: 'method', label: 'Method', island: true },
	{ id: 'human', label: 'Human', island: false },
	{ id: 'work', label: 'Work', island: true },
	{ id: 'offscreen', label: 'Off-screen', island: true },
	{ id: 'anatomy', label: 'Anatomy', island: false },
	{ id: 'talk', label: 'Talk', island: true }
] as const;
