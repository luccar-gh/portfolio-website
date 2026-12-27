/**
 * The two shapes a site is looked at in the agent box (AgentBlock.svelte): the viewport
 * its live page is laid out in, and the still from pnpm gen:peeks, taken at the same
 * size so the one lines up with the other when they swap. A laptop's first screen, and
 * a square for a box about as tall as it is wide.
 */
export const PEEK_VIEWS = { wide: { w: 1280, h: 800 }, square: { w: 1000, h: 1000 } } as const;
export type PeekShape = keyof typeof PEEK_VIEWS;
/** a box narrower than this, width over height, takes the square (between 1.6 and 1) */
export const SQUARE_BELOW = 1.26;
