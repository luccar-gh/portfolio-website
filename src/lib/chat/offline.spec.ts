import { describe, expect, it } from 'vitest';
import { answer } from './offline';
import { profile } from '#lib/content/profile.ts';
import { method } from '#lib/content/method.ts';

describe('offline chat', () => {
	it('answers availability from the profile', () => {
		const a = answer('Are you available for studio work?');
		expect(a).toContain('Scandinavia Studio (Founder)');
		expect(a).toContain(profile.email);
		expect(answer('What do you do?')).toContain('WPP Enterprise Solutions MAP');
	});

	it('lists education', () => {
		expect(answer('Where did you study?')).toContain('Technical University of Denmark');
	});

	it('answers what Carlos thinks about AI from the manifesto, and finds the BCI project', () => {
		expect(answer('What do you think about AI?')).toContain('Formula 1');
		expect(answer('What do you think about AI?')).not.toContain('Pareto');
		expect(answer('How do you work?')).toContain('Block, 80% of the result in 20% of the time.');
		expect(answer('Do you have a motto?')).toBe(
			"His motto is Festina lente, Latin for make haste slowly. It's how he works, fast where speed is cheap and slow where it counts."
		);
		expect(answer('Tell me about the BCI project')).toContain('Silvia');
	});

	it('answers favorites from the machine, by the words a visitor would use', () => {
		expect(answer('What is your favorite film?')).toBe(
			'His favorite movie is Ex Machina (Alex Garland, 2014).'
		);
		expect(answer('Favourite colour?')).toContain('Blue');
		expect(answer('fave font')).toContain('Helvetica Now');
		expect(answer('Your favorite things?')).toContain('Mate');
		expect(answer('Favorite author?')).toBe('His favorite author is Haruki Murakami.');
		expect(answer('Who is your favourite novelist?')).toContain('Haruki Murakami.');
		expect(answer('Favorite book?')).toBe('His favorite book is Range (David Epstein, 2019).');
		expect(answer('Your favorite programming language?')).toBe(
			'His favorite programming language is Mojo (Modular, 2023).'
		);
		expect(answer('Favorite sci-fi?')).toBe('His favorite genre is Cyberpunk.');
		expect(answer('Favorite clothing brand?')).toBe('His favorite clothing brand is Uniqlo.');
		expect(answer('What clothes are your favourite?')).toContain('Uniqlo.');
		expect(answer('Favorite watch brand?')).toBe('His favorite watch brand is Junghans.');
		expect(answer('Your favourite watches?')).toContain('Junghans.');
		expect(answer('Favorite brand?')).toBe('His favorite company is Neuralink.');
		expect(answer('Favorite pen?')).toBe('His favorite pen is Parker Jotter (Parker, 1954).');
		expect(answer('Favourite place in nature?')).toBe(
			'His favorite place in nature is Torres del Paine (Patagonia, Chile).'
		);
		expect(answer('Favorite musician?')).toBe(
			'His favorite musician is George Harrison (The Beatles).'
		);
		expect(answer('Favorite band?')).toBe('His favorite band is Kings of Convenience.');
		expect(answer('Favorite coffee?')).toBe('His favorite coffee is Flat white.');
		expect(answer('Favorite coffee drink?')).toContain('Flat white.');
		expect(answer('Favorite drink?')).toBe('His favorite drink is Mate.');
		expect(answer('Favourite painting?')).toBe(
			'His favorite painting is The Garden of Earthly Delights (Hieronymus Bosch).'
		);
		expect(answer('Favorite painter?')).toContain('Claude Monet');
	});

	it('does not guess when the answer is not on the page', () => {
		const a = answer('What is your favourite pizza topping?');
		expect(a).toContain("don't guess");
		expect(a).toContain(profile.email);
	});

	it('answers a named place with its status, and continents with their places', () => {
		expect(answer('Have you been to Italy?')).toContain('Italy, lived, visited ×2');
		expect(answer('Did you live in Canada?')).toContain('Canada, lived, visited ×3');
		expect(answer('Ever been to the USA?')).toContain('United States, visited ×3');
		expect(answer('What about South America?')).toBe(
			'In South America, Chile, Argentina, Brazil and Peru.'
		);
		expect(answer('Have you been to Spain?')).toContain('Spain, roots in Galicia, visited ×3');
		expect(answer('Are you from Chile?')).toContain('Chile, from Santiago');
	});

	it('summarises places as based, from, lived and visited', () => {
		const a = answer('Where are you from?');
		expect(a).toContain(
			'Based in Copenhagen, Denmark. From Santiago, Chile. Roots in Galicia, Spain.'
		);
		expect(a).toContain('32 countries in all.');
		expect(a).toContain('Lived in Australia, Canada (plus 3 visits) and Italy (plus 2 visits).');
		expect(a).toContain('Sweden ×4');
	});

	it('keeps other topics when a place is only context', () => {
		expect(answer('Did you work in Chile?')).not.toContain('Chile, home');
	});

	it('does not claim places that are not listed', () => {
		expect(answer('Have you been to Japan?')).toContain("don't guess");
	});
});

describe('topics that used to fall into the wrong answer', () => {
	it('answers hobbies with the post-its, not the jobs', () => {
		const a = answer('What do you do for fun?');
		expect(a).toContain('outdoors');
		expect(a).not.toContain('Consultant');
		expect(answer('Do you like cooking?')).toContain('cooking');
	});

	it('answers how he works with the method', () => {
		expect(answer('How do you work?')).toContain(method.lede);
	});
});
