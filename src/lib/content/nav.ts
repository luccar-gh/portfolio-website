/**
 * The seven sections, numbered as the page is: the hero is 01, so the first one takes
 * you back to the top. The top bar shows them (Nav.svelte), from 960 px up.
 */
export const sections = [
	{ id: 'top', label: 'Carlos' },
	{ id: 'method', label: 'Method' },
	{ id: 'human', label: 'Human' },
	{ id: 'work', label: 'Work' },
	{ id: 'offscreen', label: 'Off-screen' },
	{ id: 'anatomy', label: 'Anatomy' },
	{ id: 'talk', label: 'Talk' }
] as const;
