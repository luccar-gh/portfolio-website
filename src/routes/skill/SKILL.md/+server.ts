import { skillMd } from '#lib/content/agents.ts';

export const prerender = true;

export function GET() {
	return new Response(skillMd(), { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
}
