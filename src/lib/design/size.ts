/** A file size as the page prints it: KB under a megabyte, MB with one decimal above. */
export const size = (kb: number) => (kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`);
