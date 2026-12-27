/**
 * Whether an element is on screen (or within `margin` of it).
 *
 * 3D scenes use it to skip recoloring while nobody can see them: a palette change
 * would otherwise make an off-screen scene draw a whole frame, which shows up as
 * a hitch in everything else that moves. They catch up as they scroll into view.
 */
export function onScreen(el: () => Element | undefined, margin = '0px') {
	let seen = $state(false);
	$effect(() => {
		const node = el();
		if (!node || typeof IntersectionObserver === 'undefined') {
			seen = true;
			return;
		}
		const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting), {
			rootMargin: margin
		});
		io.observe(node);
		return () => io.disconnect();
	});
	return {
		get seen() {
			return seen;
		}
	};
}
