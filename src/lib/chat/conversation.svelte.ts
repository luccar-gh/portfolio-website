import { transport, type ChatMessage } from './index.ts';
import { profile } from '#lib/content/profile.ts';

/**
 * One conversation for the whole page: the chat in Talk and the chat behind the ruler
 * show the same one, so a question asked in one is there in the other. An answer is
 * written out a few letters at a time, the page's machine voice typing; `speaking` is on
 * meanwhile, and the companion moves its mouth to it. Reduced motion: all at once.
 */
export const suggestions = [
	'What do you do?',
	'Are you available?',
	'How is this site built?',
	"What can't AI do?"
];

/** letters per beat, and the beat */
const LETTERS = 3;
const BEAT = 25;

class Conversation {
	messages = $state<ChatMessage[]>([]);
	busy = $state(false);
	speaking = $state(false);
	#rush = false;

	/** show the rest of the answer being written, at once */
	rush() {
		this.#rush = true;
	}

	async ask(text: string) {
		const q = text.trim();
		if (!q || this.busy) return;
		this.messages.push({ role: 'user', content: q });
		const history = $state.snapshot(this.messages);
		this.messages.push({ role: 'assistant', content: '' });
		const reply = this.messages[this.messages.length - 1];
		this.busy = true;
		this.#rush =
			typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
		let said = '';
		let done = false;
		void (async () => {
			try {
				for await (const chunk of transport.send(history)) said += chunk;
			} catch {
				said ||= `The chat didn't answer. Write to ${profile.email} instead.`;
			} finally {
				done = true;
			}
		})();
		await new Promise<void>((end) => {
			const beat = setInterval(() => {
				const n = this.#rush ? said.length : Math.min(said.length, reply.content.length + LETTERS);
				if (n > reply.content.length) reply.content = said.slice(0, n);
				this.speaking = reply.content.length < said.length || (!done && !!said);
				if (done && reply.content.length >= said.length) {
					clearInterval(beat);
					this.speaking = false;
					end();
				}
			}, BEAT);
		});
		this.busy = false;
	}
}

export const conversation = new Conversation();
