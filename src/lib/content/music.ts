/**
 * Music, in Talk beside the favorites machine (Carlos, 29 Dec 2026): a playlist of his on
 * Tidal, as a cassette. The label shows the album of the song on it, the song and who
 * plays it; the tape opens the playlist. Null until it is in: the cassette waits with
 * Soon on its label and the stripes a blank tape had.
 * TODO(carlos): the playlist's name and address on Tidal, and the song to show (its title,
 * its artist, and its album's cover, a file in static/ or an address).
 */
export type Playlist = {
	name: string;
	href: string;
	/** the song on the label; without one, the label says the playlist's name */
	song?: { title: string; artist: string; cover?: string };
};

export const music: { title: string; playlist: Playlist | null } = {
	title: 'Playlist',
	playlist: null
};
