/** Seeded generator (mulberry32), so a match can be replayed exactly. */
export function createRandom(seed: number): () => number {
	let state = seed;
	return () => {
		state |= 0;
		state = (state + 0x6d2b79f5) | 0;

		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

type RandomSource = { readonly random: () => number };

export function randomBetween({ random }: RandomSource, min: number, max: number): number {
	return min + random() * (max - min);
}

/** Whole number, both ends included. */
export function randomInt({ random }: RandomSource, min: number, max: number): number {
	return min + Math.floor(random() * (max - min + 1));
}
