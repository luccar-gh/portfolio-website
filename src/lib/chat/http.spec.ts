import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpTransport } from './http';
import type { ChatMessage } from './transport';

const encoder = new TextEncoder();

type Reply = { status?: number; type?: string; hang?: boolean };

/**
 * Stands in for fetch: streams `parts` as the body and, like the real one, errors the
 * body when the request's signal aborts.
 */
function serve(parts: string[], reply: Reply = {}) {
	const requests: RequestInit[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (_url: string, init: RequestInit) => {
			requests.push(init);
			const body = new ReadableStream<Uint8Array>({
				start(controller) {
					init.signal?.addEventListener('abort', () => controller.error(init.signal?.reason));
					for (const part of parts) controller.enqueue(encoder.encode(part));
					if (!reply.hang) controller.close();
				}
			});
			return new Response(body, {
				status: reply.status ?? 200,
				headers: { 'content-type': reply.type ?? 'text/event-stream; charset=utf-8' }
			});
		})
	);
	return requests;
}

/** `text` cut into pieces of `size` characters, so lines and \r\n split anywhere. */
const cut = (text: string, size: number) =>
	text.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g')) ?? [];

const ask: ChatMessage[] = [{ role: 'user', content: 'What does he do?' }];

async function read(transport: HttpTransport, history = ask, signal?: AbortSignal) {
	const out: string[] = [];
	for await (const chunk of transport.send(history, signal)) out.push(chunk);
	return out;
}

const answer = 'data: Carlos\n\ndata:  is a design\n\ndata: engineer.\n\ndata: [DONE]\n\n';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('http chat transport', () => {
	it('reads events however the stream is split', async () => {
		for (const size of [1, 3, 7, 1000]) {
			serve(cut(answer, size));
			expect(await read(new HttpTransport('/chat'))).toEqual([
				'Carlos',
				' is a design',
				'engineer.'
			]);
		}
	});

	it('reads CRLF line endings, even with \\r and \\n in different chunks', async () => {
		const crlf = answer.replaceAll('\n', '\r\n');
		for (const size of [1, 2, 5]) {
			serve(cut(crlf, size));
			expect(await read(new HttpTransport('/chat'))).toEqual([
				'Carlos',
				' is a design',
				'engineer.'
			]);
		}
	});

	it('strips one optional space after data:, and only one', async () => {
		serve(['data:tight\n\ndata:  two spaces\n\ndata: [DONE]\n\n']);
		expect(await read(new HttpTransport('/chat'))).toEqual(['tight', ' two spaces']);
	});

	it('joins an event that spans lines, and skips comments and other fields', async () => {
		serve([
			': ping\n\nevent: message\nid: 1\ndata: one\r\ndata: two\n\nretry: 10\n\ndata: [DONE]\n\n'
		]);
		expect(await read(new HttpTransport('/chat'))).toEqual(['one\ntwo']);
	});

	it('stops at [DONE]', async () => {
		serve(['data: a\n\ndata: [DONE]\n\ndata: after\n\n']);
		expect(await read(new HttpTransport('/chat'))).toEqual(['a']);
	});

	it('keeps what arrived, then throws, when the stream ends without [DONE]', async () => {
		serve(['data: partial\n\ndata: tail']);
		const out: string[] = [];
		await expect(async () => {
			for await (const chunk of new HttpTransport('/chat').send(ask)) out.push(chunk);
		}).rejects.toThrow('ended early');
		expect(out).toEqual(['partial', 'tail']);
	});

	it('throws when the service refuses', async () => {
		serve(['{"error":"rate_limited"}'], { status: 429, type: 'application/json' });
		await expect(read(new HttpTransport('/chat'))).rejects.toThrow('429');
	});

	it('posts the last six messages as JSON', async () => {
		const requests = serve(['data: ok\n\ndata: [DONE]\n\n']);
		const history: ChatMessage[] = Array.from({ length: 9 }, (_, i) => ({
			role: i % 2 ? 'assistant' : 'user',
			content: `m${i}`
		}));
		await read(new HttpTransport('/chat'), history);
		const [request] = requests;
		expect(request.method).toBe('POST');
		expect(request.headers).toEqual({ 'content-type': 'application/json' });
		const sent = JSON.parse(String(request.body)).messages as ChatMessage[];
		expect(sent.map((m) => m.content)).toEqual(['m3', 'm4', 'm5', 'm6', 'm7', 'm8']);
	});

	it('gives up when the service stalls past the timeout', async () => {
		serve(['data: slow\n\n'], { hang: true });
		const out: string[] = [];
		await expect(async () => {
			for await (const chunk of new HttpTransport('/chat', { timeoutMs: 50 }).send(ask))
				out.push(chunk);
		}).rejects.toMatchObject({ name: 'TimeoutError' });
		expect(out).toEqual(['slow']);
	});

	it('stops when the visitor aborts', async () => {
		serve([], { hang: true });
		const stop = new AbortController();
		const reading = read(new HttpTransport('/chat'), ask, stop.signal);
		stop.abort();
		await expect(reading).rejects.toMatchObject({ name: 'AbortError' });
	});

	it('passes a plain text stream through', async () => {
		serve(['Hel', 'lo'], { type: 'text/plain' });
		expect((await read(new HttpTransport('/chat'))).join('')).toBe('Hello');
	});

	it('says what it is', () => {
		expect(new HttpTransport('/chat').label).toBe('live · open model, answers from this page');
	});
});
