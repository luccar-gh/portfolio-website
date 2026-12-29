/**
 * §02. How I work: with AI in the loop, by sculpting. "Now" comes first and is
 * the default; "then" is there for contrast.
 *
 * Sculpting keeps the Pareto rule, which moved here from What I think about AI (Carlos,
 * 26 Dec 2026: it is how he works, not a thirteenth thesis). Block and Carve are its two
 * halves, in his words: in 20% of the time you get 80% of the result, and with AI that
 * part is very fast; the last 20%, the details that finish the work, takes the other 80%.
 * The sculpture's timeline keeps the same split (NOW in src/lib/three/car.ts).
 */
export const method = {
	title: 'How I work',
	// a short title leaves room beside it: the line says the three steps below in words
	// (Carlos, 29 Dec 2026). TODO(carlos): drafted from those steps, reword as you like
	lede: "With AI, obviously. That's where the real work starts. The model gets far more context than it needs and blocks out the whole thing in minutes. Then I carve, slowly, until every detail is right.",
	now: {
		label: 'Now',
		title: 'How I work now',
		name: 'Sculpting',
		text: 'You see the shape from the first minute, and with AI it comes fast. The details that finish the work take the rest of the time.',
		steps: [
			{ n: '01', name: 'Context', text: 'Too much of it, on purpose' },
			{ n: '02', name: 'Block', text: '80% of the result in 20% of the time' },
			{ n: '03', name: 'Carve', text: 'The last 20% in the other 80%' }
		]
	},
	then: {
		label: 'Then',
		title: 'How it used to be done',
		name: 'Brick by brick',
		text: 'Software went up one brick at a time, in order. You saw the shape at the end.',
		steps: [
			{ n: '01', name: 'Plan', text: 'Every brick, up front' },
			{ n: '02', name: 'Stack', text: 'One after the other' },
			{ n: '03', name: 'See', text: 'The shape. Too late.' }
		]
	}
};
