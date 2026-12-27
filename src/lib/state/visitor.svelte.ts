/**
 * Who is visiting: the name the visitor types in the nav. It labels their
 * cursor, as in a multiplayer design tool. Stays in this browser only
 * (localStorage), never sent anywhere.
 */
const KEY = 'luccar:visitor';
export const MAX_NAME = 24;

class VisitorState {
	name = $state('');

	load() {
		try {
			this.name = (localStorage.getItem(KEY) ?? '').slice(0, MAX_NAME);
		} catch {
			// storage blocked: the name just lasts for this visit
		}
	}

	set(value: string) {
		this.name = value.slice(0, MAX_NAME);
		try {
			if (this.name.trim()) localStorage.setItem(KEY, this.name);
			else localStorage.removeItem(KEY);
		} catch {
			// storage blocked: keep it in memory
		}
	}
}

export const visitor = new VisitorState();
