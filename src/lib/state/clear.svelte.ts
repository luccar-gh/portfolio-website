/** "Clear mode": the see-through shell. Grid overlay + inspector. */
class ClearState {
	on = $state(false);

	set(value: boolean) {
		this.on = value;
		document.documentElement.classList.toggle('clear', value);
	}

	toggle() {
		this.set(!this.on);
	}
}

export const clear = new ClearState();
