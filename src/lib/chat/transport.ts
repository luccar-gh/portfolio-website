/**
 * Chat transports. The UI only knows this interface, so swapping the offline
 * answerer for a real model is a one-line change in ./index.ts.
 *
 * v2 contract for the HTTP transport (chat-service/, Rust/Axum, see PORTFOLIO.md §9
 * and chat-service/openapi.json):
 *   POST {endpoint}
 *   body:     { "messages": [{ "role": "user" | "assistant", "content": string }] }
 *   response: text/event-stream, one `data: <chunk>` event per chunk (a chunk that
 *             spans lines uses one `data:` line per line) and a final `data: [DONE]`.
 *             A text/plain stream of chunks also works.
 * Model keys live on the server. Never in this bundle.
 */
export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export interface ChatTransport {
	readonly id: string;
	/** Shown in the UI so visitors know what they are talking to. */
	readonly label: string;
	send(history: ChatMessage[], signal?: AbortSignal): AsyncIterable<string>;
}
