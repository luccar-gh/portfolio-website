import { portfolioData } from '#lib/content/agents.ts';

export const prerender = true;

export function GET() {
	return new Response(JSON.stringify(portfolioData(), null, 2), {
		headers: { 'content-type': 'application/json; charset=utf-8' }
	});
}
