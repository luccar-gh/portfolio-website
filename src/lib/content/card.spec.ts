import { describe, expect, it } from 'vitest';
import { jobMail, profile } from './profile.ts';
import { experience, isCurrent } from './work.ts';
import { llmsTxt, portfolioData, skillMd } from './agents.ts';

describe('the card’s addresses', () => {
	it('has one for every job he has now', () => {
		for (const e of experience.filter(isCurrent))
			expect([e.name, jobMail[e.name]]).toEqual([e.name, expect.stringContaining('@')]);
	});

	it('keeps them on the card: none but the studio’s in the agent files', () => {
		const files = [llmsTxt(), JSON.stringify(portfolioData()), skillMd()].join('\n');
		for (const mail of Object.values(jobMail))
			if (mail !== profile.email) expect(files).not.toContain(mail);
	});
});
