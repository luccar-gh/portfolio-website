import type { ChatMessage, ChatTransport } from './transport';

/** The service only reads the last six messages, so only those are sent. */
const TURNS = 6;
const TIMEOUT_MS = 20_000;

export class HttpTransport implements ChatTransport {
	readonly id = 'http';
	readonly label: string;
	readonly #endpoint: string;
	readonly #timeoutMs: number;

	constructor(
		endpoint: string,
		{
			label = 'live · open model, answers from this page',
			timeoutMs = TIMEOUT_MS
		}: { label?: string; timeoutMs?: number } = {}
	) {
		this.#endpoint = endpoint;
		this.label = label;
		this.#timeoutMs = timeoutMs;
	}

	async *send(history: ChatMessage[], signal?: AbortSignal): AsyncIterable<string> {
		const timeout = AbortSignal.timeout(this.#timeoutMs);
		const res = await fetch(this.#endpoint, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ messages: history.slice(-TURNS) }),
			signal: signal ? AbortSignal.any([signal, timeout]) : timeout
		});
		if (!res.ok || !res.body) throw new Error(`Chat service answered ${res.status}`);

		const text = res.body.pipeThrough(new TextDecoderStream());
		if (res.headers.get('content-type')?.includes('text/event-stream')) yield* events(text);
		else yield* chunks(text);
	}
}

async function* chunks(stream: ReadableStream<string>): AsyncIterable<string> {
	const reader = stream.getReader();
	while (true) {
		const { value, done } = await reader.read();
		if (done) return;
		yield value;
	}
}

/**
 * Server-sent events. Lines end in \n or \r\n, one optional space after `data:` is
 * framing, and an event's data lines are joined with \n. `data: [DONE]` ends the
 * answer, and a stream that stops before it was cut short, so it throws.
 */
async function* events(stream: ReadableStream<string>): AsyncIterable<string> {
	let buffer = '';
	let data: string[] = [];
	const read = (line: string) => {
		if (line !== 'data' && !line.startsWith('data:')) return;
		const value = line.slice(5);
		data.push(value.startsWith(' ') ? value.slice(1) : value);
	};
	for await (const chunk of chunks(stream)) {
		buffer += chunk;
		const lines = buffer.split(/\r?\n/);
		buffer = lines.pop() ?? '';
		for (const line of lines) {
			// comments (": …") and other fields (event, id, retry) carry no text
			if (line !== '') read(line);
			else if (data.length) {
				const event = data.join('\n');
				data = [];
				if (event === '[DONE]') return;
				yield event;
			}
		}
	}
	// the stream stopped: keep what arrived, then say it was cut short
	read(buffer);
	const rest = data.join('\n');
	if (rest === '[DONE]') return;
	if (data.length) yield rest;
	throw new Error('The chat stream ended early');
}
