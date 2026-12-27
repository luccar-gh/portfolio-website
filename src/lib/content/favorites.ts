import { palettes } from '#lib/design/palettes.ts';

/**
 * Favorite things: a machine at the end of Talk. Pull the lever and the reel spins once
 * round and lands on the next one. The reel is shuffled on every visit (Carlos, 26 Dec
 * 2026), so the first face is a surprise; the numbers count the pulls, not this list.
 *
 * Carlos answered the first twenty in this chat (Dec 2026) and added more on 26 Dec,
 * and each was checked against the real thing: spelling, maker, year. `by` (maker, year) goes in the machine's tooltip,
 * what it says to screen readers and the chat's answer; the window shows `pick`.
 * - Color: blue. No official "Bauhaus blue" has a code, so it is the site's own Blau
 *   (the palette's background), which he picked.
 * - Object: the Playdate (Panic, 2022), whose industrial design is Teenage Engineering's.
 * - Car: the original 911, shown in 1963 as the 901 and sold from 1964.
 * - Podcast: YC publishes two shows, the Y Combinator Startup Podcast (its general feed,
 *   talks and interviews, since 2017) and the Lightcone Podcast (its partners' show).
 *   His is Lightcone (he confirmed it on 26 Dec 2026; both checked on Apple Podcasts).
 * - Painting: The Garden of Earthly Delights, by Hieronymus Bosch (El Bosco), added on
 *   26 Dec 2026. In the Prado.
 * - Clothing brand: Uniqlo. Watch brand: Junghans, the German watchmaker. Both added on
 *   26 Dec 2026, brands by name like the companies elsewhere on the page.
 * - Pen: "the typical metal Parker", which is the Jotter in stainless steel, sold since
 *   1954. Place in nature: Torres del Paine, the national park in Chilean Patagonia.
 *   Musician: George Harrison; Kings of Convenience stay as the music. Coffee: a flat
 *   white; mate stays as the drink. All four added on 26 Dec 2026.
 * - Book: Range (David Epstein, 2019), the case for generalists, in place of a Murakami
 *   novel (26 Dec 2026). Murakami stays as the author.
 * - Programming language: Mojo, made by Modular and first shown in 2023.
 * - Genre: cyberpunk. He was unsure what to call it; it is a genre of science fiction
 *   that runs through books, films, games and looks alike, so the label is just Genre.
 * The file's order is what a page without JavaScript shows, and what the chat reads.
 */
export type Favorite = { what: string; pick: string; by?: string; swatch?: string };

const blau = palettes.find((p) => p.id === 'blau')!.colors.bg;

export const favorites = {
	title: 'Favorite things',
	hint: 'Pull the lever',
	items: [
		{ what: 'Movie', pick: 'Ex Machina', by: 'Alex Garland, 2014' },
		{ what: 'Typeface', pick: 'Helvetica Now', by: 'Monotype, 2019' },
		{ what: 'Food', pick: 'Sushi' },
		{ what: 'Company', pick: 'Neuralink' },
		{ what: 'Car', pick: 'Porsche 911', by: 'The original, 1964' },
		{ what: 'Watch brand', pick: 'Junghans' },
		{ what: 'Author', pick: 'Haruki Murakami' },
		{ what: 'Book', pick: 'Range', by: 'David Epstein, 2019' },
		{ what: 'Color', pick: 'Blue', by: blau, swatch: blau },
		{ what: 'Founder', pick: 'Brian Chesky', by: 'Airbnb' },
		{ what: 'Drink', pick: 'Mate' },
		{ what: 'Coffee', pick: 'Flat white' },
		{ what: 'Object', pick: 'Playdate', by: 'Panic, designed by Teenage Engineering' },
		{ what: 'Clothing brand', pick: 'Uniqlo' },
		{ what: 'Pen', pick: 'Parker Jotter', by: 'Parker, 1954' },
		{ what: 'Series', pick: 'Black Mirror', by: 'Charlie Brooker' },
		{ what: 'City', pick: 'Lugano' },
		{ what: 'Place in nature', pick: 'Torres del Paine', by: 'Patagonia, Chile' },
		{ what: 'App', pick: 'Claude' },
		{ what: 'Programming language', pick: 'Mojo', by: 'Modular, 2023' },
		{ what: 'Designer', pick: 'Jony Ive' },
		{ what: 'Sport', pick: 'Football' },
		{ what: 'Music', pick: 'Kings of Convenience' },
		{ what: 'Musician', pick: 'George Harrison', by: 'The Beatles' },
		{ what: 'Country', pick: 'Switzerland' },
		{ what: 'Video game', pick: 'Red Dead Redemption', by: 'Rockstar Games' },
		{ what: 'Genre', pick: 'Cyberpunk' },
		{ what: 'Podcast', pick: 'Lightcone', by: 'Y Combinator' },
		{ what: 'Artist', pick: 'Claude Monet' },
		{ what: 'Painting', pick: 'The Garden of Earthly Delights', by: 'Hieronymus Bosch' }
	] as Favorite[]
};
