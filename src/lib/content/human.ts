/**
 * The four skills. Shapes and colors follow Kandinsky's 1923 Bauhaus
 * questionnaire (yellow triangle, red square, blue circle), plus ink for the
 * one that has to decide between them.
 */
export type Skill = {
	name: 'Taste' | 'Vision' | 'Agency' | 'Judgment';
	shape: 'circle' | 'triangle' | 'square' | 'split';
	color: 'blue' | 'yellow' | 'red' | 'ink';
	text: string;
};

export const human = {
	title: "The part AI can't do",
	statement:
		"I use AI every day. It writes a lot of my first drafts, bits of this site included. It doesn't care how anything turns out. I do. That's the job.",
	skills: [
		{
			name: 'Taste',
			shape: 'circle',
			color: 'blue',
			text: 'Picking. A model gives me a hundred options in a minute and most of them are fine. Knowing which one is right, and saying why out loud, is on me.'
		},
		{
			name: 'Vision',
			shape: 'triangle',
			color: 'yellow',
			text: 'Knowing where a thing should be in a year, before anyone asks. A prompt answers a question. Vision is choosing which question is worth asking.'
		},
		{
			name: 'Agency',
			shape: 'square',
			color: 'red',
			text: 'Starting without permission. Finishing what I start. Tools made starting cheap. Shipping is still a decision, and someone has to make it.'
		},
		{
			name: 'Judgment',
			shape: 'split',
			color: 'ink',
			text: 'Spotting when the output is wrong, unsafe or just meh, and owning the call. You can delegate the work. Not the blame.'
		}
	] satisfies Skill[]
};
