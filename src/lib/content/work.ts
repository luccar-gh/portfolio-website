import type { Stock } from '#lib/design/palettes.ts';

export type Entry = {
	years: string;
	name: string;
	href?: string;
	text: string;
	role: string;
};

/** "2026 –" means still there: the page prints it "2026 – Now", like a CV would */
export const isCurrent = (e: Entry) => /–$/.test(e.years);
export const shownYears = (years: string) => years.replace(/\s*–$/, ' – Now');

export const experience: Entry[] = [
	{
		// from Carlos's LinkedIn (Dec 2026): part-time, on-site in Copenhagen
		years: '2026 –',
		name: 'WPP Enterprise Solutions MAP',
		href: 'https://map.enterprisesolutions.wpp.com',
		text: 'Agentic AI Lab, part-time. I prototype and build AI and software products.',
		role: 'AI Consultant'
	},
	{
		years: '2024 –',
		name: 'Scandinavia Studio',
		href: 'https://www.scandinavia.studio/',
		text: 'My design engineering studio. I work with startups and bigger companies, from strategy to shipped code.',
		role: 'Founder'
	},
	{
		years: '2023 –',
		name: 'Design Lab UAI',
		href: 'https://www.uai.cl/designlab',
		text: "I teach UX, CX, XR, AI and no-code in the MA in Innovation & Design, and I'm setting up the school's Intelligent Experience Center.",
		role: 'Adjunct Professor'
	},
	{
		years: '2023 – 24',
		name: 'The Defiant',
		href: 'https://thedefiant.io/',
		text: 'I designed the DeFi Terminal end to end (dynamic feed, AI and crypto asset dashboards) for an independent DeFi newsroom reaching 300K+ investors.',
		role: 'Design Engineer'
	},
	{
		years: '2022 – 23',
		// no link: conomy.app answers "Site not found" (checked 23 Dec 2026)
		name: 'Conomy',
		text: 'Sole product designer for a personal finance app. I did the research, UX and UI across the product and redesigned onboarding for activation and conversion.',
		role: 'Product Designer'
	},
	{
		years: '2021 – 22',
		name: 'Loken',
		href: 'https://loken.cl/',
		text: 'I co-founded a procurement SaaS for small and mid-size companies and led product, design and go-to-market from the first sketch to paying customers. Backed by Start-Up Chile.',
		role: 'Co-Founder'
	},
	{
		years: '2021',
		name: 'Digevo',
		href: 'https://digevo.com/en/',
		text: 'An AI consultancy. I did product and UX work there, starting from user research and behavior analysis.',
		role: 'Product Associate'
	}
];

/**
 * Education is shown by each school's classic logo, recolored in the page's ink, with
 * the name under it (Carlos, 26 Dec 2026: the old emblems, round seals where the school
 * had one, not wordmarks, and every school gets one so the set matches; companies in
 * the index still go by name only). The logos live in static/education/ as one ink on
 * transparency (`logo`), made from the files named next to each entry: dark became
 * ink, light became transparent, cropped to the emblem. All four are vector, so every
 * screen draws them sharp at its own density: each was traced from the largest original
 * found, drawn 1600 px across.
 * All four logos are drawn the same height (Carlos, 26 Dec 2026). The two line drawn
 * seals, DTU's and EPFL's, are reversed: a disc of ink with the lines cut out of it, so
 * they weigh as much as the solid crest and the solid course mark beside them, with a
 * clear band of ink round the seal before the edge.
 *
 * Under the logo goes `mark`, the school's own short name (DTU, UAI, EPFL; a course with
 * no short name keeps its whole one), with `flag`, the country it is in, as a small flag
 * in the colors the stamps use (src/lib/design/stamps.ts). `level` is printed under it
 * next to a foil square, and the foil keeps the order of importance: gold for a degree,
 * silver for the exchange, bronze for a course. `soon` marks what has not started yet,
 * dashed like the documents that are not in.
 */
export type Credential = Entry & {
	mark: string;
	level: 'Master' | 'Bachelor' | 'Exchange' | 'Certificate';
	logo: string;
	flag?: 'DK' | 'CL' | 'CH';
	soon?: boolean;
};

/** Ordered by importance (Carlos, 26 Dec 2026): the degrees, then the exchange, then the course. */
export const education: Credential[] = [
	{
		years: '2026 –',
		name: 'Technical University of Denmark',
		href: 'https://www.dtu.dk/english/education/graduate/msc-programmes/human-centered-artificial-intelligence',
		// DTU calls it a specialization, not a track (its programme page, checked 26 Dec 2026)
		text: 'MSc in Human-Centered Artificial Intelligence. Human-Computer Interaction specialization.',
		role: 'Lyngby, DK',
		mark: 'DTU',
		level: 'Master',
		flag: 'DK',
		// the 1929 seal, still in use, whole, with both names round the ring (Den
		// Polytekniske Læreanstalt, Danmarks Tekniske Højskole). The middle is DTU's own clean
		// drawing of it (historie.dtu.dk/dtus-historie/navn-og-logo, the timeline graphic).
		// The only copy of the ring is a coarse 1994 halftone (the Sletten article on the same
		// site, page 5), so the names are set again over its layout, in a condensed bold
		// serif (Times New Roman) like the seal's: the top name over 184 degrees, the bottom
		// one under 160, a dot between them on each side
		logo: '/education/dtu.svg'
	},
	{
		years: '2016 – 22',
		name: 'Universidad Adolfo Ibáñez',
		href: 'https://www.uai.cl/',
		// never more lines than the other captions, at any width (Carlos, 26 Dec 2026)
		text: 'Double major in Design and Business Engineering. Top thesis grade in my cohort.',
		role: 'Santiago, CL',
		mark: 'UAI',
		level: 'Bachelor',
		flag: 'CL',
		// the crest (griffins, star, tower, Veritas liberabit nos), the emblem of the logo
		// from at least 2004 to 2023. Traced from the official logo on Wikimedia Commons
		// (File:Logo Universidad Adolfo Ibáñez.JPG, 2739 px, CC BY-SA 3.0); the vector at
		// uai.cl/logo.svg is a rough automatic trace of the same drawing
		logo: '/education/uai.svg'
	},
	{
		years: '2027',
		name: 'École polytechnique fédérale de Lausanne',
		href: 'https://www.epfl.ch/en/',
		// TODO(carlos): EPFL's minor is called Neuro-X (epfl.ch, checked 26 Dec 2026), and no
		// page says an exchange student can take it. Name it here once it is confirmed, and
		// drop `soon` when the exchange starts in fall 2027
		text: 'Exchange in fall 2027, specializing in neurotechnology.',
		role: 'Lausanne, CH',
		mark: 'EPFL',
		level: 'Exchange',
		flag: 'CH',
		// the EPFL seal of 1970, still in use (the cog, the waterfall, the Swiss cross), from
		// EPFL's page on its signage and logos, epfl.ch/campus/visitors/fr/batiments/les-
		// premiers-batiments-de-lepfl/signaletique-et-logo (the 4342 px triptych). The same
		// page has the 1946 and 1969 seals: finer engravings, too rough in print to trace clean
		logo: '/education/epfl.svg',
		soon: true
	},
	{
		years: '2025',
		name: 'DeepLearning.AI',
		href: 'https://www.coursera.org/account/accomplishments/specialization/P58PMI5WRV52',
		text: 'Machine Learning Specialization. Three courses, one professional certificate.',
		role: 'Online',
		mark: 'DeepLearning.AI',
		level: 'Certificate',
		// a course has no old emblem: its own mark, from the full size logo in
		// deeplearning.ai's header (deeplearning.ai/dlai/assets/dlai-logo.png, 2677 px wide)
		logo: '/education/deeplearning-ai.svg'
	}
];

/**
 * Each patch is a printed object in one of four --obj-* colors, picked to suit the
 * place (the Red Cross is red, sailing is blue).
 */
export type Patch = Entry & { patch: Stock };

export const volunteering: Patch[] = [
	{
		years: '2026 –',
		name: 'DTU Sailing',
		href: 'https://dtusailing.dk/',
		text: '',
		role: 'Member',
		patch: 'blue'
	},
	{
		years: '2026 –',
		name: 'Danish Red Cross',
		href: 'https://lyngby-taarbaek.drk.dk/',
		text: '',
		role: 'Technical Volunteer',
		patch: 'red'
	},
	{
		years: '2022 –',
		name: 'Business School UAI',
		href: 'https://www.uai.cl/negocios',
		text: '',
		role: 'Mentor',
		patch: 'yellow'
	},
	{
		years: '2022 –',
		name: 'Start-Up Chile',
		href: 'https://startupchile.org/en/',
		text: '',
		role: 'Mentor',
		patch: 'cream'
	}
];

/**
 * Projects, each with a page of its own at /projects/{slug}, newest first. The older
 * texts are rewritten from the Vol. 01 case pages (luccar.me/projects/…, read Dec 2026),
 * and Silvia, Human vs. AI labels and Patient experience mining from their final reports
 * (Dec 2026), facts unchanged.
 *
 * A title says what the project is in words a stranger gets, never the course (the
 * course has its own line). A project with a name keeps it first, then a comma and what
 * it is. Short enough for two lines on a card, so every card stays the same height.
 * Audited with Carlos, 27 Dec 2026. Computational data analysis (the course) became
 * Small data and stress signals, Declared provenance (the report's jargon) became Human
 * vs. AI labels in storytelling, and Silvia and InSight got what they are after the
 * name. Slugs keep the short form, and the old Vol. 01 addresses redirect in vercel.json. Silvia also stays in the hero's call to action
 * (profile.focus), which goes to the live prototype.
 *
 * `docs` are served from static/projects/. A document only shows if its file exists
 * at build time (projects/[slug]/+page.server.ts), so there are no dead links. Files
 * are named {slug}-{document}, so a download says what it is and whose case it
 * belongs to, like the personal ones in profile.documents (carlos-lucero-{document}).
 * The Silvia report was 50 MB of screenshots, saved again with macOS's Reduce File
 * Size filter (images at 144 dpi, text and links kept) to 7 MB.
 */
export type Project = {
	slug: string;
	year: string;
	name: string;
	/** one line, for the card on the belt, the chat and agents */
	text: string;
	course: string;
	school: string;
	team: string;
	/** the first paragraph, bigger */
	lede: string;
	body: string[];
	links: { label: string; href: string }[];
	docs: { label: string; file: string }[];
};

export const projects: Project[] = [
	{
		slug: 'silvia',
		year: '2026',
		name: 'Silvia, software for brain headsets',
		text: 'Software that connects brain headsets to any interface.',
		course: 'UX Design Prototyping',
		school: 'Technical University of Denmark',
		team: 'Five of us',
		lede: 'Every brain headset maker ships its own software and its own data format, so changing headset or app can mean starting over. Silvia is the layer in the middle.',
		body: [
			'A non-invasive headset reads tiny electrical signals from the scalp. In our task the wearer imagines squeezing their left or right hand, and a model learns to tell the two apart. Signals differ from person to person, so every wearer needs their own model and an operator to record, train and test it. Five headsets and five apps take 25 custom connections. One layer in between takes ten.',
			'Silvia walks the operator through that in six steps, set up, connect the headset, record, train, send to an app, and test and improve, and turns the result into a plain LEFT or RIGHT command any software can use. It runs in the browser on simulated data, so anyone can try the whole flow without a headset. It is built for BCI researchers and ML engineers in rehabilitation, robotics and games.',
			'We went through five iterations. The first pitch took almost two minutes and people thought of Neuralink, so we cut it to one sentence and said early that nothing needs surgery. Then explaining more made the screens crowded, text that read as AI-generated made people trust it less, and two of four testers thought it was for patients. So we cut words, raised body text to at least 16 px, added a switch to reduce motion and leaned on two wordings, Plain for everyone and Technical for experts.',
			'In the final round six people with no BCI experience finished all five tasks on their own, with a mean System Usability Scale score of 78.3. Only two of them could say who Silvia is for, and all six skipped the landing page, so the product itself has to say it. Brain data shaped the design too. Apps get commands and never brain data, wearers are a code and not a name, and commands only go out above a confidence minimum, with the operator able to stop them at any time.',
			'I was the main developer of the prototype and worked on every part of the project. My individual report is the honest part. We validated the interface more than the problem, and people in the field liking the idea is not evidence. Next is talking to BCI researchers and ML engineers with a written hypothesis and a pass or fail target, and then connecting one real headset through BrainFlow or LSL.'
		],
		links: [
			{ label: 'Landing page and prototype', href: 'https://silvia-snowy.vercel.app/' },
			{ label: 'Code on GitHub', href: 'https://github.com/luccar-gh/silvia-bci' },
			{ label: 'FigJam board', href: 'https://www.figma.com/board/FpSXsxjLR6wRZp987ZbCJB' }
		],
		docs: [
			{ label: 'Final report', file: 'silvia-report.pdf' },
			{ label: 'Individual report', file: 'silvia-individual-report.pdf' }
		]
	},
	{
		slug: 'human-vs-ai-labels',
		year: '2026',
		name: 'Human vs. AI labels in storytelling',
		text: 'Does a story move you more if you think a human wrote it? 22 listeners, four stories and a chest sensor.',
		course: 'Experiment in Cognitive Science',
		school: 'Technical University of Denmark',
		team: 'Three of us',
		lede: 'Same story, same voices, same four minutes. The only thing we changed was who we said wrote it.',
		body: [
			"People rate the same text or image higher when they're told a human made it. We wanted to know if that goes deeper than an opinion. When people listen to the same story their heart rates tend to rise and fall together, and that synchrony drops when attention drifts. So if the label changes how absorbed you are, it might show up in the heart.",
			'We adapted four movie scenes into four-minute dialogues with an LLM and voiced them with ElevenLabs, with the same two voices and the same loudness in all of them. 22 DTU students each heard all four. Before every recording we said it was written by a human or generated by AI, two of each, at random for every person. After each one they filled in the Narrative Engagement Scale, while a chest sensor recorded every heartbeat. A debrief at the end told them how every recording had really been made.',
			'Every analysis choice was fixed before we compared the labels. Engagement went into a linear mixed model with each person and each story as random effects, checked with a likelihood ratio test and a permutation test. For synchrony we correlated every pair of listeners against 5,000 random time shifts, and for the label we modelled the pairs directly, with a model we built ourselves and tested on simulated data first.',
			'The label worked on what people said. Stories they thought a human wrote were rated about half a point more engaging on a scale of 1 to 7 (p = .005), though for 7 of the 22 it went the other way. Hearts synchronized above chance in two of the four stories, and which two depended on how we cleaned the data. The label changed nothing there (p = .58).',
			"So the word human changes how people judge a story, not how their body follows it. With 22 people that's a first answer and not a final one. A null result only rules out a large effect, and a smaller one could still be there."
		],
		links: [
			{
				label: 'Code on GitHub',
				href: 'https://github.com/luccar-gh/declared-provenance-analysis'
			}
		],
		docs: [
			{ label: 'Final report', file: 'human-vs-ai-labels-report.pdf' },
			{ label: 'Analysis code', file: 'human-vs-ai-labels-code.zip' }
		]
	},
	{
		slug: 'patient-experience-mining',
		year: '2026',
		name: 'Patient experience mining',
		text: 'What 215,063 online drug reviews say about side effects, similar drugs and ratings.',
		course: 'Computational Tools for Data Science',
		school: 'Technical University of Denmark',
		team: 'Five of us',
		lede: 'Clinical trials test drugs on selected people, and some side effects slip through. Patients write about the rest online, far more than anyone can read, so we read it by machine.',
		body: [
			'We started from 215,063 Drugs.com reviews in the UCI Drug Review Dataset. Most duplicates were one review listed under a brand and its generic name, Zoloft and sertraline, and an exact hash removed 86,311 of them. For near-copies we wrote MinHash and LSH ourselves, with 128 hashes in 16 bands of 8 rows, which left 128,663 reviews. We kept four conditions with many reviews per drug, birth control, depression, pain and acne.',
			'To find side effects we built our own lexicon of 57 effects and 450 ways patients actually say them, like “gained 20 lbs” for weight gain, and threw out mentions that were negated or only feared. Then we clustered each condition’s reviews, labelled the clusters with Sentence-BERT and mined which side effects come together with A-priori and PCY, both written from scratch.',
			'Some side effects travel together everywhere. Vomiting goes with nausea in all four conditions, and 78% of birth control reviews that mention suicidal thoughts also report a depressed mood. Others belong to one drug, like dry skin with dry lips on isotretinoin. The clusters were less clean than we hoped, since 51 of the 100 had a drug or condition name among their top terms.',
			'My part was the link to medicine’s own map. I gave every drug its WHO ATC class through RxNorm, 99.8% of the reviews got one, and tested whether drugs of the same class feel alike to patients. In all four conditions they do. The exceptions are the interesting part, like mirtazapine and quetiapine, two different classes that patients describe the same way, with weight gain and drowsiness. And the kind of experience a patient had predicted their rating better than the drug they took, in three of the four conditions.',
			'The limits stay in the report. Reviewers chose to write, so they don’t speak for every patient, and 35 to 44% of the ratings are a 1 or a 10. Our extraction finds 67% of the side effects mentioned, so every count is a minimum.'
		],
		links: [{ label: 'Code on GitHub', href: 'https://github.com/luccar-gh/ctfds-project' }],
		docs: [{ label: 'Project report', file: 'patient-experience-mining-report.pdf' }]
	},
	{
		slug: 'small-data-stress-signals',
		year: '2026',
		name: 'Small data and stress signals',
		text: 'Two case studies, one on sparse high-dimensional regression and one on biosignal representation learning.',
		course: 'Computational Data Analysis',
		school: 'Technical University of Denmark',
		team: 'Three of us',
		lede: 'Two very different machine learning problems and one rule for both. Report the honest number, not the flattering one.',
		body: [
			'The first case had 100 features and only 100 observations, which is exactly where ordinary least squares overfits everything it touches. We built an Elastic Net pipeline with KNN imputation for the 15% of values that were missing, robust scaling and one-hot encoding, and tuned it inside nested cross-validation so the test fold never got a say in the hyperparameters. It ended up as a pure LASSO that kept 26 of 115 coefficients, with an RMSE of 27.55 we can actually defend.',
			'The second case asked whether you can tell stress from rest in the body. The data was EmoPairCompete, heart rate, electrodermal activity and skin temperature from 26 people solving a stressful team puzzle. We compared PCA, CCA, t-SNE and UMAP across three ways of standardizing, and validated everything by leaving one person out at a time, so nobody could leak from one fold into another.',
			"People turned out to differ from each other far more than from themselves. About 45% of the variance was between people and only 2% between phases of the task, so stress only showed up once we removed each person's baseline. That took phase prediction from 48% to about 57%, with phasic electrodermal activity doing most of the work.",
			'The fancy embeddings added nothing over PCA, so the signal is roughly linear. And the in-sample correlations made the link between body and emotion look twice as strong as it was, until validating person by person cut them down to size.'
		],
		links: [
			{ label: 'Case 2 code on GitHub', href: 'https://github.com/albertcasajuana01/cda_case2' }
		],
		docs: [
			{ label: 'Case 1, regression', file: 'small-data-stress-signals-case-1.pdf' },
			{
				label: 'Case 2, representation learning',
				file: 'small-data-stress-signals-case-2.pdf'
			}
		]
	},
	{
		slug: 'insight',
		year: '2026',
		name: 'Insight, co-designing public services',
		text: 'A co-design game for mapping and improving public-service workflows.',
		course: 'Holistic Design of Engineering Systems',
		school: 'Technical University of Denmark',
		team: 'Seven of us',
		lede: 'Visually impaired people in Denmark wait six to twelve months for assistive aids that the law says should take eight weeks. We went looking for where the time goes.',
		body: [
			'We worked with two public clients, Hillerød Communication Center (CKU Hillerød) and Rudersdal Municipality. Desk research first, then field work, with interviews with IBOS and visually impaired users and cold calls to fourteen municipalities and communication centers until they agreed to meet us. Our first instinct was to build a better assistive device. The evidence killed it fast.',
			'The problem was never the technology. Cases stall in the handoffs between municipalities, communication centers and doctors, and every municipality runs the process its own way, so there is no ideal workflow to impose. We treated it as a wicked problem, with systems thinking and the N-model, and changed the brief to a flexible tool that lets the people inside the system see and cut the friction in their own processes.',
			'That tool is Insight, a tabletop design game. Players pick a real process, map its stakeholders, tasks, inputs, outputs and timings, mark where it gets stuck, and use prompt cards from lean, systems engineering and behavioral design to come up with fixes. Everyone at the table sees only part of the system, and the board is where they put the whole thing back together.',
			'We tested it in co-creation workshops with real stakeholders from CKU Hillerød and Rudersdal. The first sessions were rough, so we simplified the rules, added a video guide and moved the map to a wall with someone taking notes. Things people had stopped noticing came out, and they were surprised by how many dependencies hide inside a simple workflow.',
			'It ships as an open print-and-play toolkit with boards, stakeholder and method cards, task trackers and friction markers, plus a landing page with the downloads, built with Claude Code. Municipalities can run it themselves, again and again, as their processes change. On the side we prototyped the analysis as a CrewAI multi-agent simulation in Python, to see how much of the workflow reasoning agents could do on their own.'
		],
		links: [
			{ label: 'The toolkit', href: 'https://insight-toolkit.vercel.app/' },
			{ label: 'Agent simulation on GitHub', href: 'https://github.com/luccar-gh/CrewAI' }
		],
		docs: [{ label: 'Project report', file: 'insight-report.pdf' }]
	},
	{
		slug: 'language-models-sustainability',
		year: '2026',
		name: 'Sustainability of language models',
		text: 'Life-cycle assessment across environmental, economic and social impact.',
		course: 'Quantitative Methods to Assess Sustainability',
		school: 'Technical University of Denmark',
		team: 'Four of us',
		lede: 'Language models are going into everything faster than anyone is counting what they cost. We measured a small one end to end and did the math up to a global fleet.',
		body: [
			'We ran it as a life-cycle assessment, with one training run and one inference as the units, and drew the line around the operational phase, where the energy goes. Making and scrapping the hardware stayed out. The model was a character-level, decoder-only GPT-style transformer of about 6.5 million parameters, trained on Tiny Shakespeare on a single laptop.',
			'We measured energy and power with CodeCarbon on an NVIDIA RTX 3060 and took emissions from the Danish DK2 grid, about 0.059 kg CO2e per kWh, mostly wind and low-carbon imports. From a baseline we ran five scenarios that each changed one thing. For training that was iterations, embedding dimension and batch size, and for inference prompt length and generated tokens. We priced every run against AWS EC2 on demand and turned it into health impact with a disability-adjusted life year factor.',
			'To judge whether any of it was safe, we gave AI one percent of the 1.5 °C carbon budget and assumed a million training runs a year worldwide, which puts the boundary at about 330 kg CO2e per run. Then we compared our small model with a production system, using EcoLogits data for Mistral Large 2.',
			'Training is where the impact is. One run emitted about 0.15 g CO2e, some 45,000 times a single inference at 0.0000033 g, and a bigger model or a longer run raised emissions and cloud cost almost in step. Every scenario stayed several orders of magnitude under the 330 kg boundary.',
			'So one model is nothing. A global fleet is something else. Millions of deployments add up to real environmental and health costs, and they land hardest on the people who live near power plants and hardware mines. The practical levers are sizing the model to the task, training on clean grids and cutting wasted runs, and in the long run specialized models, open weights and recycled hardware. All of that against the rebound effect, where cheaper inference creates enough new demand to eat the savings.'
		],
		links: [],
		docs: [{ label: 'Final report', file: 'language-models-sustainability-report.pdf' }]
	}
];

export const capabilities = [
	{
		area: 'Design',
		items: 'Product design, UX research, UI design, interaction design, prototyping.'
	},
	{
		area: 'Product',
		items: 'Product strategy, product management, prioritization.'
	},
	{
		area: 'AI & engineering',
		items: 'Machine learning, generative AI, LLMs, Python, data analytics.'
	},
	{
		area: 'Tools',
		items: 'Claude Code, GitHub, Figma, Adobe Creative Cloud.'
	}
];
