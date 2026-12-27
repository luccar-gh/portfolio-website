import { describe, expect, it } from 'vitest';
import { LiveTransport } from './live.svelte';
import type { ChatMessage, ChatTransport } from './transport';

const ask: ChatMessage[] = [{ role: 'user', content: 'What does he do?' }];

const page: ChatTransport = {
	id: 'offline',
	label: 'offline · answers from this page, no model',
	async *send() {
		yield 'From the page.';
	}
};

/** A stand-in for the HTTP transport that yields `chunks`, then fails if `error` is set. */
function service(chunks: string[], error?: Error): ChatTransport {
	return {
		id: 'http',
		label: 'live · open model, answers from this page',
		async *send() {
			for (const chunk of chunks) yield chunk;
			if (error) throw error;
		}
	};
}

async function read(transport: ChatTransport, signal?: AbortSignal) {
	let text = '';
	for await (const chunk of transport.send(ask, signal)) text += chunk;
	return text;
}

describe('live chat with an offline fallback', () => {
	it('streams the model and says so', async () => {
		const chat = new LiveTransport(service(['He is ', 'a design engineer.']), page);
		expect(chat.id).toBe('http');
		expect(await read(chat)).toBe('He is a design engineer.');
		expect(chat.label).toBe('live · open model, answers from this page');
	});

	it('answers from the page when the service fails, and says that instead', async () => {
		const chat = new LiveTransport(service([], new Error('Chat service answered 429')), page);
		expect(await read(chat)).toBe('From the page.');
		expect(chat.id).toBe('offline');
		expect(chat.label).toContain('no model');
	});

	it('answers from the page when the service says nothing', async () => {
		const chat = new LiveTransport(service(['', '']), page);
		expect(await read(chat)).toBe('From the page.');
	});

	it('keeps a partial answer rather than mixing in the page', async () => {
		const chat = new LiveTransport(service(['He is '], new Error('ended early')), page);
		expect(await read(chat)).toBe('He is ');
		expect(chat.id).toBe('http');
	});

	it('goes back to the model once it answers again', async () => {
		let fail = true;
		const flaky: ChatTransport = {
			id: 'http',
			label: 'live',
			async *send() {
				if (fail) throw new Error('down');
				yield 'Back.';
			}
		};
		const chat = new LiveTransport(flaky, page);
		await read(chat);
		expect(chat.id).toBe('offline');
		fail = false;
		expect(await read(chat)).toBe('Back.');
		expect(chat.id).toBe('http');
	});

	it('does not answer a question the visitor stopped', async () => {
		const stop = new AbortController();
		stop.abort();
		const aborted = Object.assign(new Error('aborted'), { name: 'AbortError' });
		const chat = new LiveTransport(service([], aborted), page);
		await expect(read(chat, stop.signal)).rejects.toThrow('aborted');
	});
});
