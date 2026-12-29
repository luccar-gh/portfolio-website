import { beforeAll, describe, expect, it } from 'vitest';
import { conversation, suggestions } from './conversation.svelte.ts';

describe('the conversation', () => {
	// reduced motion: the answer comes out whole, so the test needs no clock
	beforeAll(() => {
		globalThis.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
	});

	it('asks the page, one question at a time, and keeps what was said', async () => {
		const first = conversation.ask(suggestions[1]);
		expect(conversation.busy).toBe(true);
		// a second question while it answers is not taken
		await conversation.ask('What do you do?');
		await first;
		expect(conversation.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
		expect(conversation.messages[1].content).toContain('To ask about availability');
		expect(conversation.busy).toBe(false);
		expect(conversation.speaking).toBe(false);
		await conversation.ask('favourite pizza?');
		expect(conversation.messages).toHaveLength(4);
		expect(conversation.messages[3].content).toContain("don't guess");
	});

	it('takes no empty question', async () => {
		const n = conversation.messages.length;
		await conversation.ask('   ');
		expect(conversation.messages).toHaveLength(n);
	});
});
