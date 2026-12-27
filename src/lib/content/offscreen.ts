/**
 * The human part, off the screen.
 * Rule: nothing here is invented. Unknown -> empty state + TODO(carlos).
 */

export type Continent = 'Europe' | 'Asia' | 'South America' | 'North America' | 'Oceania';

export type Place = {
	/** ISO 3166-1 numeric, as used by world-atlas (e.g. "208" = Denmark); "826-ENG" = England */
	id: string;
	/** ISO 3166-1 alpha-2, or the usual code where there is none (ENG) */
	code: string;
	name: string;
	continent: Continent;
	/** from = where I grew up; roots = family roots; based = where I live now; lived = lived there before */
	kind: 'from' | 'roots' | 'based' | 'lived' | 'visited';
	/** city or region, e.g. "Copenhagen", "Galicia" */
	where?: string;
	/** I hold this country's passport */
	citizen?: true;
	/**
	 * Trips as a visitor. Visited: all trips (omitted = one).
	 * From, roots, based or lived: trips on top of that (omitted = none).
	 */
	visits?: number;
};

export const chess = {
	title: 'Chess',
	text: 'Josef Hartwig designed his Bauhaus chess set in 1924. Every piece is shaped by how it moves, so the rook is a cube, the bishop an X and the knight an L. Form follows function, even when you are losing.'
};

/** A hobby and nothing more: no list of books and no profile links (Carlos, Dec 2026). */
export const shelf = {
	title: 'Reading'
};

/**
 * The rest, named and nothing more. Outdoors covers camping, hiking and trekking,
 * anything far from a screen in nature (Carlos, Dec 2026).
 * TODO(carlos): a line for each (what you paint, what you write, where you go
 * outdoors), and they get it on their post-it.
 */
export const also = ['Painting', 'Writing', 'Outdoors'];

export const sailing = {
	title: 'Sailing',
	text: 'Member of DTU Sailing since 2026.',
	note: 'Copenhagen is mostly water. It felt rude not to.',
	href: 'https://dtusailing.dk/'
};

/**
 * The hobbies as post-its on the page (Off-screen), in this order: the name and an
 * icon, nothing more (Carlos, Dec 2026). The longer texts above go to agents and the
 * chat. Each name needs an icon in hobbyIcons (pixel/sprites.ts).
 */
export type Note = { name: string };
export const notes: Note[] = [chess.title, shelf.title, sailing.title, ...also].map((name) => ({
	name
}));

export const travel = {
	title: "Countries I've been to",
	text: "Where I'm from, where I've lived and where I've been. One stamp each. No airport layovers.",
	/**
	 * Optional: the real number of international trips. Left out, the page counts
	 * visits per country (a trip through Italy and the Vatican counts twice) and says so.
	 */
	trips: undefined as number | undefined,
	places: [
		{ id: '032', code: 'AR', name: 'Argentina', continent: 'South America', kind: 'visited' },
		{ id: '036', code: 'AU', name: 'Australia', continent: 'Oceania', kind: 'lived' },
		{ id: '040', code: 'AT', name: 'Austria', continent: 'Europe', kind: 'visited', visits: 2 },
		{ id: '076', code: 'BR', name: 'Brazil', continent: 'South America', kind: 'visited' },
		{
			id: '124',
			code: 'CA',
			name: 'Canada',
			continent: 'North America',
			kind: 'lived',
			visits: 3
		},
		{
			id: '152',
			code: 'CL',
			name: 'Chile',
			continent: 'South America',
			kind: 'from',
			where: 'Santiago',
			citizen: true
		},
		{ id: '156', code: 'CN', name: 'China', continent: 'Asia', kind: 'visited' },
		{ id: '191', code: 'HR', name: 'Croatia', continent: 'Europe', kind: 'visited' },
		{ id: '203', code: 'CZ', name: 'Czech Republic', continent: 'Europe', kind: 'visited' },
		{
			id: '208',
			code: 'DK',
			name: 'Denmark',
			continent: 'Europe',
			kind: 'based',
			where: 'Copenhagen'
		},
		{ id: '250', code: 'FR', name: 'France', continent: 'Europe', kind: 'visited' },
		{ id: '276', code: 'DE', name: 'Germany', continent: 'Europe', kind: 'visited', visits: 2 },
		{ id: '292', code: 'GI', name: 'Gibraltar', continent: 'Europe', kind: 'visited' },
		{ id: '344', code: 'HK', name: 'Hong Kong', continent: 'Asia', kind: 'visited' },
		{ id: '348', code: 'HU', name: 'Hungary', continent: 'Europe', kind: 'visited', visits: 2 },
		{ id: '360', code: 'ID', name: 'Indonesia', continent: 'Asia', kind: 'visited' },
		{ id: '380', code: 'IT', name: 'Italy', continent: 'Europe', kind: 'lived', visits: 2 },
		{ id: '428', code: 'LV', name: 'Latvia', continent: 'Europe', kind: 'visited' },
		{ id: '446', code: 'MO', name: 'Macao', continent: 'Asia', kind: 'visited' },
		{ id: '492', code: 'MC', name: 'Monaco', continent: 'Europe', kind: 'visited' },
		{ id: '578', code: 'NO', name: 'Norway', continent: 'Europe', kind: 'visited' },
		{ id: '604', code: 'PE', name: 'Peru', continent: 'South America', kind: 'visited' },
		{ id: '616', code: 'PL', name: 'Poland', continent: 'Europe', kind: 'visited' },
		{ id: '620', code: 'PT', name: 'Portugal', continent: 'Europe', kind: 'visited' },
		{ id: '703', code: 'SK', name: 'Slovakia', continent: 'Europe', kind: 'visited' },
		{
			id: '724',
			code: 'ES',
			name: 'Spain',
			continent: 'Europe',
			kind: 'roots',
			where: 'Galicia',
			citizen: true,
			visits: 3
		},
		{ id: '752', code: 'SE', name: 'Sweden', continent: 'Europe', kind: 'visited', visits: 4 },
		{ id: '756', code: 'CH', name: 'Switzerland', continent: 'Europe', kind: 'visited', visits: 2 },
		{ id: '158', code: 'TW', name: 'Taiwan', continent: 'Asia', kind: 'visited' },
		// England is cut out of the UK by scripts/build-globe.ts
		{ id: '826-ENG', code: 'ENG', name: 'England', continent: 'Europe', kind: 'visited' },
		{
			id: '840',
			code: 'US',
			name: 'United States',
			continent: 'North America',
			kind: 'visited',
			visits: 3
		},
		{ id: '336', code: 'VA', name: 'Vatican City', continent: 'Europe', kind: 'visited', visits: 3 }
	] as Place[]
};

const lead = { from: 'From', roots: 'Roots in', based: 'Based in' } as const;

export type Metal = 'gold' | 'silver' | 'bronze';

/** A stamp's finish: gold = citizen (passport), silver = resident now, bronze = lived there. */
export function tierOf(p: Place): { metal: Metal; label: string } | undefined {
	if (p.citizen) return { metal: 'gold', label: 'Citizen' };
	if (p.kind === 'based') return { metal: 'silver', label: 'Resident' };
	if (p.kind === 'lived') return { metal: 'bronze', label: 'Lived' };
	return undefined;
}

export const tiers: { metal: Metal; label: string; rule: string }[] = [
	{ metal: 'gold', label: 'Gold', rule: 'Citizen' },
	{ metal: 'silver', label: 'Silver', rule: 'Resident' },
	{ metal: 'bronze', label: 'Bronze', rule: 'Lived there' }
];

/**
 * "From Santiago" · "Roots in Galicia, visited ×3" · "Based in Copenhagen" ·
 * "Lived, visited ×2" · "Visited ×3". One wording for page, chat and agent files.
 */
export function placeStatus(p: Place): string {
	if (p.kind === 'visited') return p.visits && p.visits > 1 ? `Visited ×${p.visits}` : 'Visited';
	const base = p.kind === 'lived' ? 'Lived' : `${lead[p.kind]} ${p.where ?? p.name}`;
	return p.visits ? `${base}, visited ×${p.visits}` : base;
}

/**
 * Visits abroad, counted per country: once per trip, once for each place lived in.
 * Where I am from and my roots count only their trips. A trip through two countries counts twice.
 */
export function visitsAbroad(places: Place[] = travel.places): number {
	return places.reduce(
		(n, p) =>
			n +
			(p.kind === 'from' || p.kind === 'roots'
				? (p.visits ?? 0)
				: p.kind === 'visited'
					? (p.visits ?? 1)
					: 1 + (p.visits ?? 0)),
		0
	);
}

/** Album order: continents by how many places they hold, then home, lived, most visited, A–Z. */
export function placesByContinent(places: Place[] = travel.places) {
	const rank = { based: 0, from: 1, roots: 2, lived: 3, visited: 4 };
	const groups = new Map<Continent, Place[]>();
	for (const p of places) groups.set(p.continent, [...(groups.get(p.continent) ?? []), p]);
	return [...groups]
		.map(([continent, list]) => ({
			continent,
			places: list.toSorted(
				(a, b) =>
					rank[a.kind] - rank[b.kind] ||
					(b.visits ?? 1) - (a.visits ?? 1) ||
					a.name.localeCompare(b.name)
			)
		}))
		.toSorted(
			(a, b) => b.places.length - a.places.length || a.continent.localeCompare(b.continent)
		);
}
