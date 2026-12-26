import { BOT_STYLES, createPersona, type Persona, type Style } from "../src/ai-bot.ts";
import type { BaseRules } from "../src/balance.ts";
import type { ClassIndex, PerClass } from "../src/constants.ts";

/** Named strategies for the lab; the shipped computer uses only the ones in `BOT_STYLES`. */
export const STRATEGIES: Readonly<Record<string, Style>> = {
	...BOT_STYLES,
	rush: { weights: [1, 0, 0], turretShare: 0, slots: 1 },
	flood: { weights: [2, 1.5, 1], turretShare: 0, slots: 1, unitCap: 40 },
	wave: { weights: [2, 1.5, 1], turretShare: 0, slots: 1, waveSize: 6 },
	/** The best answer to the computer that `beat-computer` found when turrets were half the price. */
	hoard: { weights: [2, 1, 1.6], turretShare: 0.08, slots: 4, waveSize: 10, unitCap: 40 },
	tank: { weights: [0.25, 0, 1], turretShare: 0, slots: 1 },
	tankrange: { weights: [0.3, 1.5, 1.5], turretShare: 0.15, slots: 1 },
	counter: { weights: [1, 1, 1], turretShare: 0.1, slots: 1, counters: true },
	hybrid: { weights: [2, 1.5, 1], turretShare: 0.3, slots: 2 },
	turtle: { weights: [1, 1, 0.5], turretShare: 0.6, slots: 4 },
	techmelee: { weights: [3, 1, 0.5], turretShare: 0.15, slots: 1, research: 0 },
	techtank: { weights: [0.5, 1.2, 2], turretShare: 0.15, slots: 1, research: 2 },
};

/** Without a school, research strategies are copies of the others. */
export function strategiesFor(base: BaseRules): string[] {
	return Object.keys(STRATEGIES).filter(
		(name) => base === "school" || STRATEGIES[name]?.research === undefined,
	);
}

export function styleOf(name: string): Style {
	const style = STRATEGIES[name];
	if (!style) throw new RangeError(`No strategy ${name}`);
	return style;
}

/** A named strategy with small random differences, like the shipped computer plays it. */
export function personaOf(name: string, random: () => number): Persona {
	return createPersona(styleOf(name), random);
}

function pick<T>(random: () => number, options: readonly [T, ...T[]]): T {
	return options[Math.floor(random() * options.length)] ?? options[0];
}

/** Any strategy the bot can play, for searching beyond the named ones. */
export function randomPersona(base: BaseRules, random: () => number): Persona {
	const weight = () => (random() < 0.25 ? 0 : random());
	const weights: PerClass = [weight(), weight(), weight()];
	if (weights.every((value) => value === 0)) weights[0] = 1;
	const hasResearch = base === "school" && random() < 0.7;
	return {
		weights,
		turretShare: random() < 0.3 ? 0 : random() * 0.7,
		slots: pick(random, [1, 2, 3, 4]),
		waveSize: pick(random, [undefined, undefined, 3, 6, 10]),
		unitCap: pick(random, [4, 6, 10, 20, 40]),
		specialAt: pick(random, [1, 2, 3, 5, 8]),
		counters: random() < 0.3,
		opportunist: random() < 0.5,
		research: hasResearch
			? pick<ClassIndex | "balanced">(random, ["balanced", 0, 1, 2])
			: undefined,
		schoolFrom: pick(random, [0, 45, 90, 180]),
		schoolLevel: pick(random, [1, 2, 3]),
		burst: pick(random, [1, 2, 3, 4, 6]),
		evolvePatience: pick(random, [1, 1, 1.5, 2.5]),
	};
}

function describeUnits({ weights, counters }: Persona): string {
	if (counters) return "counters the enemy units";

	const total = weights.reduce((sum, weight) => sum + weight, 0);
	const shares = weights.map((weight) => Math.round((100 * weight) / total));
	return `${shares.join("/")} melee/range/tank`;
}

export function describePersona(persona: Persona): string {
	const { turretShare, slots, waveSize, burst, unitCap, specialAt, evolvePatience } = persona;
	const parts = [
		describeUnits(persona),
		turretShare ? `${Math.round(100 * turretShare)}% on turrets in ${slots} slots` : "no turrets",
		waveSize ? `saves for ${waveSize} units` : `bursts of ${burst}`,
		`${unitCap ?? 6} units at most`,
		`special at ${specialAt ?? 3} enemies`,
		`evolves at ${evolvePatience}x XP`,
	];
	if (persona.opportunist) parts.push("attacks weak moments");

	const { research, schoolLevel = 1, schoolFrom = 0 } = persona;
	if (research !== undefined) {
		parts.push(`school ${schoolLevel} from ${schoolFrom}s, research ${research}`);
	}

	return parts.join(", ");
}
