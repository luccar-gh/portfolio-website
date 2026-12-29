import { PHONE } from './phone.svelte.ts';

/**
 * "Clear mode": the see-through shell. Grid overlay + inspector. A phone has none: no
 * button in its nav, and no key turns it on there (Carlos, 29 Dec 2026).
 */
class ClearState {
	on = $state(false);

	set(value: boolean) {
		if (value && matchMedia(PHONE).matches) return;
		this.on = value;
		document.documentElement.classList.toggle('clear', value);
	}

	toggle() {
		this.set(!this.on);
	}

	/** a window made as narrow as a phone turns it off; returns the cleanup */
	watch() {
		const mq = matchMedia(PHONE);
		const read = () => mq.matches && this.on && this.set(false);
		mq.addEventListener('change', read);
		return () => mq.removeEventListener('change', read);
	}
}

export const clear = new ClearState();
