import type { Persona } from "../src/ai-bot.ts";
import { type BaseRules, plainBalance } from "../src/balance.ts";
import type { Difficulty } from "../src/constants.ts";
import { createRandom } from "../src/random.ts";
import { playAll } from "./pool.ts";
import { margin, mean, percent } from "./stats.ts";
import {
	describePersona,
	randomPersona,
	STRATEGIES,
	strategiesFor,
	styleOf,
} from "./strategies.ts";

type Candidate = { readonly name: string; readonly persona: Persona };
type Scored = Candidate & { readonly winRate: number; readonly minutes: number };
type Challenge = { readonly base: BaseRules; readonly difficulty: Difficulty };

const QUALIFYING_MATCHES = 8;
const SEMIFINALISTS = 14;
const FINALISTS = 5;

function countUp(start: number, count: number): number[] {
	return Array.from({ length: count }, (_, i) => start + i);
}

function createCandidates(base: BaseRules, randomCount: number): Candidate[] {
	const random = createRandom(7);
	const named = strategiesFor(base).map((name) => ({
		name,
		persona: { ...styleOf(name), burst: 1, evolvePatience: 1 },
	}));
	const searched = countUp(1, randomCount).map((number) => ({
		name: `random${number}`,
		persona: randomPersona(base, random),
	}));
	return [...named, ...searched];
}

/** All candidates meet the same opponents. A match without a winner counts as a loss. */
async function rank(
	candidates: readonly Candidate[],
	{ base, difficulty }: Challenge,
	seeds: readonly number[],
): Promise<Scored[]> {
	const balance = plainBalance(base);
	const setups = candidates.flatMap(({ persona }) =>
		seeds.map((seed) => ({ balance, players: [persona, null] as const, seed, difficulty })),
	);
	const results = await playAll(setups);

	const scored = candidates.map((candidate, i) => {
		const own = results.slice(i * seeds.length, (i + 1) * seeds.length);
		const wins = own.filter(({ winner }) => winner === 0);
		const minutes = mean(wins.map(({ seconds }) => seconds / 60));
		return { ...candidate, winRate: wins.length / own.length, minutes };
	});
	return scored.toSorted((a, b) => b.winRate - a.winRate || a.minutes - b.minutes);
}

/** Keeps the best of ever longer rounds. The last one has new opponents, so luck does not count. */
export async function reportBeatComputer(challenge: Challenge, matches: number): Promise<void> {
	const { base, difficulty } = challenge;
	const semifinalCount = Math.ceil(matches / 4 / SEMIFINALISTS);
	const finalCount = Math.ceil(matches / 3 / FINALISTS);

	const candidates = createCandidates(base, Math.round(matches / 24));
	const all = await rank(candidates, challenge, countUp(1000, QUALIFYING_MATCHES));
	const semifinalists = all.slice(0, SEMIFINALISTS);
	const semifinal = await rank(semifinalists, challenge, countUp(2000, semifinalCount));
	const finalists = semifinal.slice(0, FINALISTS);
	const final = await rank(finalists, challenge, countUp(3000, finalCount));

	console.log(
		`\n=== ${base}, difficulty ${difficulty}: best of ${candidates.length} strategies ===`,
	);
	for (const { name, persona, winRate, minutes } of final) {
		const chance = `${percent(winRate)} ±${percent(margin(winRate, finalCount))}`;
		console.log(`${name}: wins ${chance} in ${minutes.toFixed(1)} minutes`);
		console.log(`    ${describePersona(persona)}`);
	}

	const named = all.filter(({ name }) => name in STRATEGIES);
	const rates = named.map(({ name, winRate }) => `${name} ${percent(winRate)}`);
	console.log(`Named strategies, ${QUALIFYING_MATCHES} matches each: ${rates.join(", ")}`);
}
