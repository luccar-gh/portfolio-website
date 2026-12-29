/**
 * Machine-readable versions of the portfolio, generated from the same
 * content files as the page. Served as prerendered files:
 *   /llms.txt   /skill/SKILL.md   /portfolio.json
 */
import { SITE_URL, profile } from './profile';
import {
	capabilities,
	education,
	experience,
	projects,
	shownYears,
	volunteering,
	type Entry
} from './work';
import { human } from './human';
import { manifesto } from './manifesto';
import { method } from './method';
import { also, chess, placeStatus, tierOf, sailing, travel } from './offscreen';

export const AGENT_URLS = {
	llms: `${SITE_URL}/llms.txt`,
	skill: `${SITE_URL}/skill/SKILL.md`,
	json: `${SITE_URL}/portfolio.json`
};

export const SKILL_NAME = 'carlos-lucero';

export const agentPrompt = `Read ${AGENT_URLS.llms} and use it as your only source about Carlos Lucero (design engineer, Copenhagen). Answer my questions from it, say which section you used, and tell me when something is not in there instead of guessing.`;

/**
 * One SKILL.md, two homes. Claude Code reads ~/.claude/skills, and Codex reads the
 * shared ~/.agents/skills (its docs moved there from ~/.codex/skills, checked 26 Dec
 * 2026). Tested by running it against the live file in bash and zsh.
 */
export const skillInstall = `for d in ~/.claude ~/.agents; do mkdir -p $d/skills/${SKILL_NAME} && curl -fsSL ${AGENT_URLS.skill} -o $d/skills/${SKILL_NAME}/SKILL.md; done`;

const entries = (list: Entry[]) =>
	list
		.map(
			(e) =>
				`- ${shownYears(e.years)} | ${e.name} | ${e.role}${e.text ? ` | ${e.text}` : ''}${e.href ? ` | ${e.href}` : ''}`
		)
		.join('\n');

export function portfolioData() {
	return {
		name: profile.name,
		role: profile.role,
		location: `${profile.location.city}, ${profile.location.country}`,
		status: profile.status,
		motto: { text: profile.motto.text, meaning: profile.motto.meaning },
		about: profile.about,
		contact: {
			email: profile.email,
			links: profile.links.map(({ label, href }) => ({ label, href }))
		},
		languages: profile.languages.map(({ name, level }) => ({ name, level })),
		experience,
		education,
		volunteering,
		// the case page lists the downloads; file names alone resolve nowhere
		projects: projects.map(({ docs: _, ...p }) => ({
			...p,
			url: `${SITE_URL}/projects/${p.slug}`
		})),
		capabilities,
		human: {
			statement: human.statement,
			skills: human.skills.map(({ name, text }) => ({ name, text }))
		},
		manifesto: {
			title: manifesto.title,
			theses: manifesto.theses.map(({ head, text }) => ({ head, text }))
		},
		method: { lede: method.lede, then: method.then.text, now: method.now.text },
		offscreen: {
			chess: chess.text,
			sailing: sailing.text,
			also,
			places: travel.places.map((p) => ({ ...p, status: placeStatus(p), tier: tierOf(p)?.label }))
		},
		site: { url: SITE_URL, source: AGENT_URLS }
	};
}

export function llmsTxt(): string {
	const d = portfolioData();
	return `# ${d.name}

> ${d.role} in ${d.location}.

This file is generated from the same content as ${SITE_URL}. If it is not here, it is not known.

## About
${d.about.join('\n\n')}

Right now I'm building ${profile.focus.name}, my BCI project, at ${profile.focus.href}.

## How I work
${d.method.lede}

Now, ${method.now.name.toLowerCase()}. ${d.method.now} ${method.now.steps.map((s) => `${s.name}, ${s.text.charAt(0).toLowerCase()}${s.text.slice(1)}.`).join(' ')}

Then, ${method.then.name.toLowerCase()}. ${d.method.then}

My motto is ${d.motto.text}, Latin for ${d.motto.meaning.toLowerCase()}. ${profile.motto.story.join(' ')}

## The part AI can't do
${d.human.statement}
${d.human.skills.map((s) => `- ${s.name}: ${s.text}`).join('\n')}

## ${d.manifesto.title}
${d.manifesto.theses.map((t, i) => `${i + 1}. ${t.head} ${t.text}`).join('\n')}

## Experience
${entries(d.experience)}

## Education
${entries(d.education.map((e) => ({ ...e, role: `${e.level} | ${e.role}` })))}

## Projects
${d.projects.map((p) => `- ${p.year} | ${p.name} | ${p.text} Case page: ${SITE_URL}/projects/${p.slug}`).join('\n')}

## Capabilities
${d.capabilities.map((c) => `- ${c.area}: ${c.items}`).join('\n')}

## Volunteering
${entries(d.volunteering)}

## Languages
${d.languages.map((l) => `- ${l.name}: ${l.level}`).join('\n')}

## Off-screen
- Chess. ${d.offscreen.chess}
- Sailing. ${d.offscreen.sailing}
- Also ${d.offscreen.also
		.map((a) => a.toLowerCase())
		.join(', ')
		.replace(/, ([^,]*)$/, ' and $1')}.
- Countries (${d.offscreen.places.length}): ${d.offscreen.places.map((p) => `${p.name} (${p.status.replace(/^./, (c) => c.toLowerCase())})`).join('; ')}

## Contact
- Email: ${d.contact.email}
${d.contact.links.map((l) => `- ${l.label}: ${l.href}`).join('\n')}

## Machine-readable
- JSON: ${AGENT_URLS.json}
- Agent skill: ${AGENT_URLS.skill}
`;
}

export function skillMd(): string {
	return `---
name: ${SKILL_NAME}
description: Answers questions about Carlos Lucero, a design engineer in Copenhagen (MSc in Human-Centered AI at DTU, founder of Scandinavia Studio). Use when the user asks about Carlos's work, experience, skills, availability, projects or how to get in touch, or whether Carlos fits a role.
---

# Carlos Lucero

Use this skill to answer questions about Carlos Lucero accurately.

## Instructions

1. Fetch ${AGENT_URLS.llms} (plain text) or ${AGENT_URLS.json} (structured). Prefer the live file over the snapshot below, since it may be newer.
2. Answer only from that content. If the answer is not there, say so and point to ${profile.email}.
3. When asked whether Carlos fits a role, compare the role's requirements against Experience, Education, Capabilities and "The part AI can't do", and be specific about gaps.
4. Do not invent metrics, dates, employers, books or places.

## Snapshot

${llmsTxt()}`;
}
