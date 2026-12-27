import type { ChatMessage, ChatTransport } from './transport';

/**
 * The model first, the page second. When the chat service fails, times out or is
 * rate-limited before it says anything, the offline answerer takes that question,
 * so the chat never dies. `id` and `label` follow whichever answered last, so the
 * bar never claims a model for an answer that came from the page.
 */
export class LiveTransport implements ChatTransport {
	readonly #live: ChatTransport;
	readonly #offline: ChatTransport;
	#current = $state<'live' | 'offline'>('live');

	constructor(live: ChatTransport, offline: ChatTransport) {
		this.#live = live;
		this.#offline = offline;
	}

	get #answering() {
		return this.#current === 'live' ? this.#live : this.#offline;
	}

	get id() {
		return this.#answering.id;
	}

	get label() {
		return this.#answering.label;
	}

	async *send(history: ChatMessage[], signal?: AbortSignal): AsyncIterable<string> {
		let said = false;
		try {
			for await (const chunk of this.#live.send(history, signal)) {
				if (!chunk) continue;
				this.#current = 'live';
				said = true;
				yield chunk;
			}
			if (said) return;
		} catch (err) {
			// the visitor stopped it, so there is nothing to answer
			if (signal?.aborted) throw err;
			// part of the answer is already on screen, so keep it as it is
			if (said) return;
		}
		this.#current = 'offline';
		yield* this.#offline.send(history, signal);
	}
}
