/**
 * The error page: one letter on the table that did not arrive. The stamp says
 * what went wrong, in the language of the passport stamps.
 */
export const errors = {
	notFound: {
		title: 'Nothing on the table here.',
		text: 'Either the address is wrong or I moved the page without leaving a note. Probably me.',
		stamp: ['Return to sender', 'Address unknown']
	},
	broken: {
		title: 'Something broke on my side.',
		text: "Not your fault. Try again in a minute, and if it's still broken, write to me at",
		stamp: ['Damaged', 'in transit']
	},
	back: 'Back to luccar.me'
};
