/**
 * Offline transport: no model. Matches the question to a topic and answers
 * from the same content files as the page. Honest about what it is.
 */
import type { ChatMessage, ChatTransport } from './transport';
import { profile } from '#lib/content/profile.ts';
import { education, experience, projects } from '#lib/content/work.ts';
import { human } from '#lib/content/human.ts';
import { manifesto } from '#lib/content/manifesto.ts';
import { method } from '#lib/content/method.ts';
import {
	chess,
	notes,
	placeStatus,
	placesByContinent,
	sailing,
	travel,
	type Place
} from '#lib/content/offscreen.ts';
import { stack } from '#lib/content/stack.ts';
import { favorites } from '#lib/content/favorites.ts';

type Topic = { id: string; match: RegExp; answer: () => string };

const list = (items: string[]) => items.map((s) => `· ${s}`).join('\n');
/** "a, b and c" */
const and = (items: string[]) =>
	items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
/** still going: the years end in a dash ("2026 –") */
const now = (e: { years: string }) => /–$/.test(e.years);
/** years said out loud: "2026 –" is "since 2026", "2023 – 24" is "2023 to 24" */
const span = (y: string) =>
	/–$/.test(y) ? `since ${y.replace(/\s*–$/, '')}` : y.replace(/\s*–\s*/, ' to ');
/** "Native" → "native", but "C1 / fluent" stays */
const lower = (s: string) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());

export const topics: Topic[] = [
	{
		id: 'hello',
		match: /^(hi|hey|hello|hola|yo|good (morning|afternoon|evening))\b/i,
		answer: () =>
			"Hi. I'm the offline version, so no magic. I only know what's on this page, and I'll tell you when I don't. Ask about work, education, the stack or how to reach Carlos."
	},
	{
		id: 'available',
		match: /\b(availab|hire|hiring|position|intern|student job|open to|freelance|work with)/i,
		answer: () =>
			`Right now he works at ${and(experience.filter(now).map((e) => `${e.name} (${e.role})`))}${
				education.some(now)
					? `, and he's doing ${and(education.filter(now).map((e) => `${e.level === 'Master' ? 'an MSc' : `a ${e.level.toLowerCase()}`} at ${e.mark}`))}`
					: ''
			}. To ask about availability, write to ${profile.email}.`
	},
	{
		id: 'contact',
		match: /\b(contact|email|mail|reach|linkedin|github|twitter|medium|cv|resume|résumé)/i,
		answer: () =>
			`Write to ${profile.email}. He's also here\n${list(profile.links.map((l) => `${l.label} ${l.href}`))}`
	},
	{
		id: 'education',
		match: /\b(educat|study|studies|stud|degree|msc|master|dtu|university|uai|school)/i,
		answer: () => list(education.map((e) => `${e.name}, ${span(e.years)}. ${e.text}`))
	},
	{
		id: 'offscreen',
		match: /\b(hobb|for fun|free time|spare time|off.?screen|paint|outdoor|nature|hik|camp|trek)/i,
		answer: () =>
			`Off the screen it's ${and(notes.map((n) => n.name.toLowerCase()))}. Ask about the chess or the sailing and I'll tell you more.`
	},
	{
		id: 'motto',
		match: /\b(motto|festina|lente)\b/i,
		answer: () =>
			`His motto is ${profile.motto.text}, Latin for ${profile.motto.meaning.toLowerCase()}. It's how he works, ${profile.motto.how}.`
	},
	{
		id: 'method',
		match: /\b(method|process|sculpt|brick|prompt|how .* work|approach)/i,
		answer: () =>
			`${method.lede}\n\n${method.now.text} ${method.now.steps.map((s) => `${s.name}, ${s.text.charAt(0).toLowerCase()}${s.text.slice(1)}.`).join(' ')}\n\n${method.then.text}`
	},
	{
		id: 'work',
		match: /\b(work|experience|job|career|studio|company|companies|role|cv|did|what do you do)/i,
		answer: () => list(experience.map((e) => `${e.role} at ${e.name}, ${span(e.years)}`))
	},
	{
		id: 'projects',
		match: /\b(project|case stud|portfolio piece|insight|silvia|bci|brain|eeg)/i,
		answer: () =>
			`Right now he's building ${profile.focus.name}, his BCI project, at ${profile.focus.href}. The case studies on this site\n${list(projects.map((p) => `${p.name} (${p.year}). ${p.text} /projects/${p.slug}`))}`
	},
	{
		id: 'stack',
		match: /\b(stack|built|build|made|framework|svelte|tech|code|three|tailwind|font)/i,
		answer: () =>
			`This page is built with ${and(stack.map((s) => s.name))}. It's prerendered and static. Press X on the page to inspect anything.`
	},
	{
		id: 'manifesto',
		match: /\b(manifesto|singularity|formula|f1|opinion|think (about|of) ai|believe)/i,
		answer: () =>
			`What Carlos thinks about AI, in ${manifesto.theses.length} points.\n${list(manifesto.theses.map((t) => `${t.head} ${t.text}`))}`
	},
	{
		id: 'human',
		match: /\b(skill|taste|vision|agency|judg|human|ai|value)/i,
		answer: () => `${human.statement}\n${list(human.skills.map((s) => `${s.name}. ${s.text}`))}`
	},
	{
		id: 'books',
		match: /\b(book|read|reading|shelf|review)/i,
		answer: () => {
			// no reading list on the page: the one book it names is the favorite
			const book = favorites.items.find((f) => f.what === 'Book');
			return `Reading is one of his hobbies.${book ? ` His favorite book is ${book.pick}${book.by ? ` by ${book.by}` : ''}.` : ''}`;
		}
	},
	{
		id: 'places',
		match: /\b(travel|countr|place|visit|live|lived|from|where)/i,
		answer: () => {
			const of = (k: Place['kind']) => travel.places.filter((p) => p.kind === k);
			const visited = of('visited');
			const based = of('based')[0];
			return [
				[
					based && `Based in ${[based.where, based.name].filter(Boolean).join(', ')}.`,
					...of('from').map((p) => `From ${[p.where, p.name].filter(Boolean).join(', ')}.`),
					...of('roots').map((p) => `Roots in ${[p.where, p.name].filter(Boolean).join(', ')}.`),
					`Citizen of ${travel.places
						.filter((p) => p.citizen)
						.map((p) => p.name)
						.join(' and ')}.`
				]
					.filter(Boolean)
					.join(' '),
				`Lived in ${and(of('lived').map((p) => (p.visits ? `${p.name} (plus ${p.visits} visits)` : p.name)))}.`,
				`Visited ${visited.length} more, ${and(visited.map(short))}.`,
				`${travel.places.length} countries in all.`
			].join('\n');
		}
	},
	{
		id: 'chess',
		match: /\b(chess|hartwig)/i,
		answer: () => `Chess is one of his hobbies. ${chess.text}`
	},
	{ id: 'sailing', match: /\b(sail|boat)/i, answer: () => sailing.text },
	{
		id: 'languages',
		match: /\b(language|spanish|english|danish|speak)/i,
		answer: () => list(profile.languages.map((l) => `${l.name}, ${lower(l.level)}`))
	}
];

const short = (p: Place) => (p.visits && p.visits > 1 ? `${p.name} ×${p.visits}` : p.name);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Other names people use. Only exact equivalents: "England" is not the whole UK. */
const aliases: Record<string, RegExp> = {
	US: /\b(usa|u\.s\.a?\.?|(?<!(south|north|latin|central) )america)\b/i,
	ENG: /\b(uk|britain|great britain|united kingdom)\b/i,
	CZ: /\bczechia\b/i,
	VA: /\bvatican\b/i
};

/** "Have you been to Italy?" → the place itself. Continents → the places in them. */
function aboutPlaces(q: string): string | undefined {
	const named = travel.places.filter(
		(p) => new RegExp(`\\b${escape(p.name)}\\b`, 'i').test(q) || aliases[p.code]?.test(q)
	);
	if (named.length)
		return list(
			named.map((p) => `${p.name}, ${placeStatus(p).replace(/^./, (c) => c.toLowerCase())}`)
		);
	const continent = placesByContinent().find((g) =>
		new RegExp(`\\b${escape(g.continent)}\\b`, 'i').test(q)
	);
	if (continent) return `In ${continent.continent}, ${and(continent.places.map(short))}.`;
}

/** the words a visitor might use for each favorite, keyed by its `what` */
const FAVE_WORDS: Record<string, RegExp> = {
	Movie: /\b(movie|film)/i,
	Typeface: /\b(typeface|font|type)\b/i,
	Food: /\b(food|dish|eat)/i,
	// a clothing or watch brand has its own answer
	Company: /^(?!.*\b(cloth\w*|fashion|wear|watch\w*)\b).*\b(company|brand)\b/i,
	Car: /\bcars?\b/i,
	// not "to watch": that asks for a film or a show
	'Watch brand': /(?<!\bto )\b(wrist)?watch(es|maker)?\b|\btimepieces?\b/i,
	// the book is nonfiction, so a novel or a novelist asks for the author
	Author: /\b(author|writer|novel|novelist)s?\b/i,
	Book: /\b(book|read)/i,
	Color: /\bcolou?r/i,
	Founder: /\b(founder|entrepreneur|ceo)\b/i,
	// coffee has its own answer
	Drink: /^(?!.*\b(coffee|caf[eé])\b).*\b(drink|beverage)/i,
	Coffee: /\b(coffee|caf[eé]|espresso|latte)\b/i,
	Object: /\b(object|product|gadget|thing to own)\b/i,
	'Clothing brand': /\b(cloth(es|ing)?|fashion|wear|apparel)\b/i,
	Pen: /\b(pens?|pencils?)\b/i,
	Series: /\b(series|show|tv)\b/i,
	City: /\b(city|cities)\b/i,
	'Place in nature': /\b(nature|landscape|national park|mountains?|hik(e|es|ing)|outdoors?)\b/i,
	App: /\b(app|apps)\b/i,
	// not "language" alone: the languages he speaks are on the page too
	'Programming language': /\b(programming|coding|code)\b/i,
	Designer: /\bdesigner/i,
	Sport: /\b(sport|team)/i,
	// a person who makes music asks for the musician, the rest for the band
	Music: /\b(music|bands?|songs?|albums?)\b/i,
	Musician: /\b(musician|singer|guitarist|beatle)s?\b/i,
	Country: /\bcountr/i,
	'Video game': /\b(game|gaming)/i,
	Podcast: /\bpodcast/i,
	Genre: /\b(genre|cyberpunk|sci-?fi|science fiction)\b/i,
	Painting: /\bpaintings?\b/i,
	Artist: /\b(artist|painter|art)\b/i
};

/** "Favourite film?" and the like: the machine at the end of Talk answers them. */
function aboutFavorites(q: string): string | null {
	if (!/\b(favou?rites?|faves?|fav)\b/i.test(q)) return null;
	const by = (f: (typeof favorites.items)[number]) => (f.by ? ` (${f.by})` : '');
	const f = favorites.items.find((f) => FAVE_WORDS[f.what]?.test(q));
	if (f) return `His favorite ${f.what.toLowerCase()} is ${f.pick}${by(f)}.`;
	if (/\b(favou?rites|faves|things)\b/i.test(q))
		return list(favorites.items.map((f) => `${f.what}, ${f.pick}${by(f)}`));
	return `That one isn't on the machine, and I don't guess. Ask Carlos directly at ${profile.email}.`;
}

export function answer(question: string): string {
	const q = question.trim();
	const fave = aboutFavorites(q);
	if (fave) return fave;
	const hit = topics.find((t) => t.match.test(q));
	const travelWords =
		/\b(been|live|lived|living|visit|visited|travel|travelled|traveled|trip|went|from)\b/i;
	if (!hit || hit.id === 'places' || travelWords.test(q)) {
		const place = aboutPlaces(q);
		if (place) return place;
	}
	return hit
		? hit.answer()
		: `That isn't on this page, and I don't guess. Ask Carlos directly at ${profile.email}.`;
}

export class OfflineTransport implements ChatTransport {
	readonly id = 'offline';
	readonly label = 'offline';

	async *send(history: ChatMessage[]): AsyncIterable<string> {
		const last = [...history].reverse().find((m) => m.role === 'user');
		yield answer(last?.content ?? '');
	}
}
