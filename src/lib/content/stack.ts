import { budget, secondsOn } from './budget.ts';

/**
 * What this site is made of. Versions are NOT written here: they are read
 * from node_modules at build time (src/routes/+page.server.ts), so the
 * Anatomy section can't drift from reality.
 */
export const stack = [
	{
		pkg: '@sveltejs/kit',
		name: 'SvelteKit',
		layer: 'Framework',
		why: 'Routing and prerendering. Every page here is static HTML.'
	},
	{
		pkg: 'svelte',
		name: 'Svelte',
		layer: 'UI',
		why: "Components with runes. It compiles away, so there's almost no runtime."
	},
	{
		pkg: 'typescript',
		name: 'TypeScript',
		layer: 'Language',
		why: 'Types for content, tokens and the 3D scenes.'
	},
	{ pkg: 'vite', name: 'Vite', layer: 'Build', why: 'Dev server and bundler, through SvelteKit.' },
	{
		pkg: 'tailwindcss',
		name: 'Tailwind CSS',
		layer: 'Styling',
		why: 'Utilities over palette variables. Default colors removed.'
	},
	{
		pkg: 'three',
		name: 'Three.js',
		layer: '3D',
		why: 'WebGL for the sculpture and the globe. Lazy-loaded.'
	},
	{ pkg: '@threlte/core', name: 'Threlte', layer: '3D', why: 'Svelte bindings for Three.js.' },
	{
		pkg: '@fontsource-variable/schibsted-grotesk',
		name: 'Schibsted Grotesk',
		layer: 'Type',
		why: "Ships with the site for devices without Helvetica Neue (Windows, Android). Apple devices already have Helvetica Neue, so there it isn't a package and isn't in this stack."
	},
	{
		pkg: '@fontsource/departure-mono',
		name: 'Departure Mono',
		layer: 'Type',
		why: 'The inside. A pixel font on an 11 px grid.'
	},
	{
		pkg: 'vitest',
		name: 'Vitest',
		layer: 'Tests',
		why: 'Unit tests for palette contrast, content and the chat.'
	},
	{
		pkg: '@playwright/test',
		name: 'Playwright',
		layer: 'Tests',
		why: 'Browser tests against the built site.'
	}
] as const;

/**
 * The design system: the back of the same pile, twelve layers like the code
 * stack, top to bottom. The page measures each layer's value (typeface, ratios,
 * targets, weight, unit, columns) at runtime; only the words live here.
 */
/** `phone`: the words where there is no Clear mode to point at */
export const designSystem = [
	{
		id: 'motion',
		layer: 'Motion',
		name: 'Steps',
		why: 'Things move in steps, like pixels on an old screen. No easing curves, no floaty nonsense.',
		reduced: 'Your system asked for less motion, so nothing here moves.',
		full: 'Your system is fine with motion. Ask it for less and everything here stops.'
	},
	{
		id: 'sound',
		layer: 'Sound',
		name: 'Clicks',
		why: 'Small retro clicks. The palettes are tuned to a pentatonic scale, so clicking through them plays a phrase. M mutes it.'
	},
	{
		id: 'clear',
		layer: 'Clear',
		name: 'See-through',
		why: 'One key turns the page into its own spec sheet, with the grid, rulers and redlines all measured live. Press X or the Clear button.',
		phone:
			'The page turns into its own spec sheet, with the grid, rulers and redlines all measured live. Open it on a desktop to try it.'
	},
	{
		id: 'shape',
		layer: 'Shape',
		name: 'Kandinsky',
		why: 'Circle, triangle, square, from his 1923 Bauhaus questionnaire, in that order blue, yellow and red. One per human skill, plus ink for the one that decides. The palettes follow the same order.'
	},
	{
		id: 'grotesk',
		layer: 'Type',
		name: 'Grotesk',
		why: 'The outside voice, for what I say. Helvetica Neue if your device has it (Apple ones do), so nothing downloads. Everyone else gets Schibsted Grotesk, which ships with the site.'
	},
	{
		id: 'mono',
		layer: 'Type',
		name: 'Mono',
		why: 'The inside voice, for specs, code and labels. Departure Mono, a pixel font on an 11 px grid. Ships with the site.'
	},
	{
		id: 'color',
		layer: 'Color',
		name: 'Bauhaus',
		why: 'Blue first, then yellow and red, in the same order as the shapes. Then the neutrals, paper and ink. Each palette reshuffles the slots. Click or tap empty space to walk through them.'
	},
	{
		id: 'contrast',
		layer: 'Contrast',
		name: 'WCAG AA',
		why: 'Ink and muted text against the background, in every palette, checked by a unit test. Below 4.5:1 and the tests fail.'
	},
	{
		id: 'access',
		layer: 'Access',
		name: 'Audit',
		why: 'Measured on this page, right now, in your browser. The arrow keys work on this pile too.'
	},
	{
		id: 'weight',
		layer: 'Weight',
		name: `Never over ${budget.kb} KB`,
		why: `A first visit downloads less than ${budget.kb} KB, about ${secondsOn(budget.kb).toFixed(1)} seconds on a slow phone connection. Every build weighs the page and refuses to ship a heavier one.`
	},
	{
		id: 'space',
		layer: 'Space',
		name: '1u',
		why: 'Margins, gutters and sections all run on one 8 px unit. No 13px.'
	},
	{
		id: 'grid',
		layer: 'Grid',
		name: 'Columns',
		why: 'The same columns as the cutting mat under this page. Press X, or the Clear button, to see them. The count changes with your screen.',
		phone:
			'The same columns as the cutting mat under this page. The count changes with your screen.'
	}
] as const;

export const sourceUrl: string | undefined = undefined; // TODO(carlos): public repo URL, if any
