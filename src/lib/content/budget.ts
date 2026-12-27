/**
 * The weight limit. A decision, not a measurement: the first visit to the home
 * page may never download more than this. `pnpm build` weighs the page after
 * every build (scripts/check-weight.ts) and fails if it is over.
 *
 * The speed it buys is computed against Lighthouse's "Slow 4G" profile, the
 * connection Lighthouse uses to test mobile pages: 1.6 Mbps down.
 * Source: https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md
 */
export const budget = {
	kb: 300,
	connection: { name: 'Slow 4G', mbps: 1.6 }
} as const;

/** Seconds to download `kb` kilobytes on the reference connection (transfer only). */
export function secondsOn(kb: number, mbps: number = budget.connection.mbps): number {
	return (kb * 1024 * 8) / (mbps * 1_000_000);
}
