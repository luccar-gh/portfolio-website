/**
 * The fold: a line of type rewritten one string at a time (profile.fold). Letters keep
 * who they are from string to string, so a step can delete or retype letters, a
 * keystroke, or move them, a swap or a join. Pure: HeroName measures and draws it.
 */
export type Letter = { id: number; ch: string };
export type Kind = 'key' | 'swap' | 'join';
/** where each letter of a string starts, measured from the line's left edge, in px */
export type Layout = { xs: number[]; width: number };

/** b as a subsequence of a, matched from the right: for each letter of b, its index in a */
function fromRight(a: string, b: string): number[] | null {
	const out = new Array<number>(b.length);
	let i = a.length - 1;
	for (let j = b.length - 1; j >= 0; j--) {
		while (i >= 0 && a[i] !== b[j]) i--;
		if (i < 0) return null;
		out[j] = i--;
	}
	return out;
}

/**
 * For each letter of b, the index of the letter of a it is, or -1 for a new one.
 * A deletion or a retyping is matched from the right, so a run of equal letters loses
 * or gains its first one, where a caret coming from the left stands. Anything else is
 * matched letter by letter, the same letter first, then the same one in the other case.
 */
export function align(a: string, b: string): number[] {
	if (b.length <= a.length) {
		const m = fromRight(a, b);
		if (m) return m;
	} else {
		const m = fromRight(b, a);
		if (m) {
			const out = new Array<number>(b.length).fill(-1);
			m.forEach((j, i) => (out[j] = i));
			return out;
		}
	}
	const used = new Set<number>();
	const take = (j: number, same: (x: string) => boolean) => {
		for (let i = 0; i < a.length; i++) if (!used.has(i) && same(a[i])) return i;
		return -1;
	};
	return [...b].map((ch, j) => {
		let i = take(j, (x) => x === ch);
		if (i < 0) i = take(j, (x) => x.toLowerCase() === ch.toLowerCase());
		if (i >= 0) used.add(i);
		return i;
	});
}

/** what a step does: letters change order (swap), a space comes or goes (join), or it is typed */
function kindOf(a: string, b: string, map: number[]): Kind {
	const kept = map.filter((i) => i >= 0);
	if (kept.some((i, k) => k > 0 && i < kept[k - 1])) return 'swap';
	const gone = [...a].filter((_, i) => !map.includes(i));
	const come = [...b].filter((_, j) => map[j] < 0);
	if ([...gone, ...come].some((ch) => /\s/.test(ch))) return 'join';
	return 'key';
}

/** every string of a fold as letters with ids, and what each step between two of them is */
export function trace(states: readonly string[]) {
	let next = 0;
	let cur: Letter[] = [...states[0]].map((ch) => ({ id: next++, ch }));
	const frames: Letter[][] = [cur];
	const kinds: Kind[] = [];
	for (let s = 1; s < states.length; s++) {
		const map = align(states[s - 1], states[s]);
		const prev = cur;
		cur = [...states[s]].map((ch, j) => ({ id: map[j] >= 0 ? prev[map[j]].id : next++, ch }));
		frames.push(cur);
		kinds.push(kindOf(states[s - 1], states[s], map));
	}
	/** every letter that is ever on the line, in the order it first shows */
	const ids = [...new Set(frames.flat().map((l) => l.id))];
	return { frames, kinds, ids };
}

/**
 * Where the carets stand around a keystroke from frame a to frame b: one at every
 * letter that goes, comes or changes case. `before` is measured in a, next to the letter
 * about to change; `after` in b, where the caret is left once it has.
 */
export function carets(a: Letter[], b: Letter[], la: Layout, lb: Layout) {
	const inA = new Map(a.map((l, i) => [l.id, i]));
	const inB = new Map(b.map((l, i) => [l.id, i]));
	const at = (lay: Layout, i: number) => lay.xs[i] ?? lay.width;
	const before: number[] = [];
	const after: number[] = [];
	a.forEach((l, i) => {
		if (inB.has(l.id)) return;
		// deleted: the caret stands after it, then where it was
		before.push(at(la, i + 1));
		let k = i + 1;
		while (k < a.length && !inB.has(a[k].id)) k++;
		after.push(k < a.length ? at(lb, inB.get(a[k].id)!) : lb.width);
	});
	b.forEach((l, j) => {
		const i = inA.get(l.id);
		if (i !== undefined && a[i].ch === l.ch) return;
		if (i !== undefined) {
			// retyped in the other case: the caret stands after it, before and after
			before.push(at(la, i + 1));
		} else {
			// typed: the caret stands where it goes, then after it
			let k = j + 1;
			while (k < b.length && !inA.has(b[k].id)) k++;
			before.push(k < b.length ? at(la, inA.get(b[k].id)!) : la.width);
		}
		after.push(at(lb, j + 1));
	});
	const once = (xs: number[]) => [...new Set(xs.map((x) => Math.round(x * 2) / 2))];
	return { before: once(before), after: once(after) };
}
