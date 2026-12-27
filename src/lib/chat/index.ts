import { HttpTransport } from './http.ts';
import { LiveTransport } from './live.svelte.ts';
import { OfflineTransport } from './offline.ts';
import type { ChatTransport } from './transport.ts';

export type { ChatMessage, ChatTransport } from './transport.ts';

/**
 * Set VITE_CHAT_ENDPOINT at build time (e.g. in .env) to talk to the v2 chat
 * service (chat-service/). Without it, the chat runs offline from the content files.
 * With it, any question the service cannot answer is answered offline instead.
 * SvelteKit 3 has no $env modules; public build-time values come from Vite.
 */
const endpoint: string | undefined = import.meta.env.VITE_CHAT_ENDPOINT;

export const transport: ChatTransport = endpoint
	? new LiveTransport(new HttpTransport(endpoint), new OfflineTransport())
	: new OfflineTransport();
