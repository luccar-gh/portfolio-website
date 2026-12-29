import { describe, expect, it } from 'vitest';
import { toMs } from './side.svelte.ts';

describe('the length of the chat glide', () => {
	it('reads the same time however the build writes it', () => {
		for (const t of ['440ms', ' 440ms', '.44s', '0.44s', ' .44s '])
			expect(toMs(t)).toBeCloseTo(440);
		expect(toMs('')).toBe(0);
		expect(toMs('0s')).toBe(0);
	});
});
