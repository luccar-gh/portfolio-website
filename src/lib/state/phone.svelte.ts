/**
 * A phone: under 704 px, the short version of the page (PORTFOLIO.md §5.7). CSS draws it
 * with `@media (max-width: 43.98rem)`; this is the same line for what only script can
 * change, such as the roles of tabs that exist only on a phone. It reads false on the
 * prerendered page and follows the screen once a component calls `watch` after mount.
 */
export const PHONE = '(max-width: 43.98rem)';

class PhoneState {
	on = $state(false);

	/** call from an $effect; returns its cleanup */
	watch() {
		const mq = matchMedia(PHONE);
		const read = () => (this.on = mq.matches);
		read();
		mq.addEventListener('change', read);
		return () => mq.removeEventListener('change', read);
	}
}

export const phone = new PhoneState();
