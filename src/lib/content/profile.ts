export const SITE_URL = 'https://www.luccar.me';

export const profile = {
	name: 'Carlos Lucero',
	role: 'Design engineer',
	headline: ['Carlos Lucero,', 'design engineer.'],
	/**
	 * From the first time Negativ, the secret palette, comes on until a reload, in every
	 * palette (HeroName): the headline rewrites itself, one keystroke or one move per
	 * string. Carlos and Lucero lose their last three letters, swap and join as Luccar,
	 * the domain (luccar.me). The title loses "engin".
	 */
	fold: [
		['Carlos Lucero,', 'Carlo Lucer,', 'Carl Luce,', 'Car Luc,', 'Luc Car,', 'LucCar,', 'Luccar,'],
		[
			'design engineer.',
			'design engieer.',
			'design engeer.',
			'design eneer.',
			'design eeer.',
			'design eer.',
			'designeer.'
		]
	],
	location: {
		city: 'Copenhagen',
		code: 'CPH',
		country: 'Denmark',
		countryCode: 'DK',
		timeZone: 'Europe/Copenhagen'
	},
	/** the line above the name, next to the LED */
	status: 'Based in Copenhagen',
	/**
	 * His motto, the way schools have one on their seal: the first words of the last line
	 * of the page (Colophon), in Latin, with the meaning on hover. Augustus's motto, and the
	 * mark of the printer Aldus Manutius, a dolphin round an anchor. It is How I work in two
	 * words, fast for the rough form and slow for the details (Carlos, 26 Dec 2026).
	 */
	motto: {
		text: 'Festina lente',
		lang: 'la',
		meaning: 'Make haste slowly',
		/*
		 * Its own band on the page (Motto.svelte), and llms.txt. One name only, Augustus,
		 * the one the saying is known by (Suetonius has it among his favourite sayings);
		 * the dolphin and anchor stay unnamed, though the mark beside it is Aldus's
		 * (Carlos, 26 Dec 2026).
		 */
		story: [
			'Two words that pull against each other and only work together. The emperor Augustus said it often, about how a commander should move. Hurry, but never rush. Centuries later it was drawn as a dolphin wrapped round an anchor. Speed, held by weight.',
			"AI made the first part almost free. A shape is on the screen in minutes, and another after that, as fast as I can ask. Speed stopped being the hard part. What's left is the anchor. Knowing which version is right, what to cut, and when a detail is finished instead of only looking finished. That part doesn't get faster, and it shouldn't.",
			"So I move fast where speed is cheap and slow where it counts. The dolphin gets the work there. The anchor is why it's worth keeping."
		],
		/** the short form, for the chat */
		how: 'fast where speed is cheap and slow where it counts'
	},
	/** the page shows the first; llms.txt, the skill and the chat get all of it */
	about: [
		'I design things and build them myself, with no handoff in between. Product, code and AI, start to finish.',
		"I work in the Agentic AI Lab at WPP Enterprise Solutions MAP, run Scandinavia Studio out of Copenhagen and teach at Design Lab UAI. I'm also doing an MSc in Human-Centered AI at the Technical University of Denmark. Before that I worked in startups and media."
	],
	email: 'carlos@scandinavia.studio',
	/**
	 * The two calls to action: the studio, and the BCI project I am building. The button
	 * says only My BCI project, shorter (Carlos, 26 Dec 2026); its name, Silvia, is what
	 * llms.txt and the chat call it. While the pointer rests on a button, the agent box
	 * shows the site's first screen in a tab named after it (stills, from pnpm gen:peeks);
	 * the studio's tab says only Scandinavia (Carlos, 27 Dec 2026).
	 */
	studio: {
		label: 'Visit my studio',
		name: 'Scandinavia',
		href: 'https://www.scandinavia.studio/',
		stills: { wide: '/peeks/scandinavia-wide.jpg', square: '/peeks/scandinavia-square.jpg' }
	},
	focus: {
		label: 'My BCI project',
		name: 'Silvia',
		href: 'https://silvia-snowy.vercel.app/',
		stills: { wide: '/peeks/silvia-wide.jpg', square: '/peeks/silvia-square.jpg' }
	},
	/** shown as a row of icons (src/lib/design/icons.ts); the label is each link's name */
	links: [
		{ label: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/in/carlosluceror/' },
		{ label: 'GitHub', icon: 'github', href: 'https://github.com/luccar-gh' },
		{ label: 'X / Twitter', icon: 'x', href: 'https://x.com/luccar_x' },
		{ label: 'Medium', icon: 'medium', href: 'https://medium.com/@carlosluceror' }
	],
	/**
	 * A short list of downloads under the links in Talk, served from static/assets/. Until
	 * a file is there it waits, dashed and marked Soon, and links nowhere (docSlots). Put
	 * the PDF in static/assets/ with this exact name and the next build makes it a download.
	 * Cover letter, not motivation letter: the word Danish job ads use in English
	 * (Carlos asked for one of the two, 26 Dec 2026).
	 * Named carlos-lucero-{document}, as the case files are {slug}-{document} (27 Dec 2026).
	 * All three are made in documents/ (pnpm gen:documents) and copied here once Carlos
	 * approves them, all in since 27 Dec 2026. Render again and copy after any edit.
	 */
	documents: [
		{ label: 'CV', file: 'carlos-lucero-cv.pdf' },
		{ label: 'Portfolio', file: 'carlos-lucero-portfolio.pdf' },
		{ label: 'Cover letter', file: 'carlos-lucero-cover-letter.pdf' }
	],
	/** the flag beside each in Talk (Carlos, 29 Dec 2026): Spain, the United Kingdom, Denmark, France */
	languages: [
		{ name: 'Spanish', level: 'Native', flag: 'ES' },
		{ name: 'English', level: 'Fluent', flag: 'GB' },
		{ name: 'Danish', level: 'Learning', flag: 'DK' },
		{ name: 'French', level: 'Learning', flag: 'FR' }
	]
} as const;

/**
 * The card over the home page only (Card.svelte): his address at each job he has now, by
 * the job's name, beside the job (Carlos, 29 Dec 2026). Not on the page, in the agent files
 * or in the chat.
 */
/** On the card his own studio comes first, its name a link to its site (Carlos, 29 Dec 2026) */
export const ownStudio = 'Scandinavia Studio';

export const jobMail: Record<string, string> = {
	'WPP Enterprise Solutions MAP': 'carlos.lucero@es.wpp.com',
	'Scandinavia Studio': profile.email,
	'Design Lab UAI': 'carlos.lucero@edu.uai.cl'
};
