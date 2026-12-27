/**
 * Can this browser draw WebGL? Asked once, only when a scene is about to load, and the
 * test context is given back right away: a browser has a small budget of live contexts,
 * and a probe that keeps one costs a real scene its place.
 */
let known: boolean | undefined;

export function hasWebGL(): boolean {
	if (known !== undefined) return known;
	try {
		const c = document.createElement('canvas');
		const gl = c.getContext('webgl2') ?? c.getContext('webgl');
		gl?.getExtension('WEBGL_lose_context')?.loseContext();
		known = !!gl;
	} catch {
		known = false;
	}
	return known;
}
