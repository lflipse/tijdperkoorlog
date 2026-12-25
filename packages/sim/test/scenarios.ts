import { createHash } from "node:crypto";

/** A game implementation the scenarios can drive: the legacy sim when recording, the new one when testing. */
export type Driver = {
	command(side: 0 | 1, name: string, ...args: number[]): void;
	grant(side: 0 | 1, gold: number, xp: number): void;
	step(): void;
	isOver(): boolean;
	/** Canonical state, in the exact shape described by `Snapshot`. */
	snapshot(): Snapshot;
};

export type Snapshot = {
	readonly winner: number;
	readonly players: readonly unknown[];
	readonly units: readonly unknown[];
	readonly projectiles: readonly unknown[];
};

export type Scenario = {
	readonly name: string;
	readonly rules: "orig" | "bal" | "tech";
	readonly mode: "ai" | "net";
	readonly difficulty: 0 | 1 | 2;
	readonly seed: number;
	readonly ticks: number;
	/** Gold and XP handed out every 10 seconds, scaled by time, so later ages are reached. */
	readonly boost: number;
	/** At most one evolution per side per this many ticks, so every age gets played. */
	readonly evolveInterval?: number;
};

const RULE_SETS = ["orig", "bal", "tech"] as const;

export const SCENARIOS: readonly Scenario[] = RULE_SETS.flatMap((rules) => [
	{ name: `${rules}-ai-easy`, rules, mode: "ai", difficulty: 0, seed: 11, ticks: 18000, boost: 0 },
	{ name: `${rules}-ai-hard`, rules, mode: "ai", difficulty: 2, seed: 12, ticks: 36000, boost: 40 },
	{ name: `${rules}-ai-long`, rules, mode: "ai", difficulty: 1, seed: 13, ticks: 60000, boost: 400 },
	{ name: `${rules}-net-a`, rules, mode: "net", difficulty: 0, seed: 21, ticks: 36000, boost: 60 },
	{ name: `${rules}-net-b`, rules, mode: "net", difficulty: 0, seed: 22, ticks: 36000, boost: 600 },
	{ name: `${rules}-net-c`, rules, mode: "net", difficulty: 0, seed: 23, ticks: 36000, boost: 3000 },
	{ name: `${rules}-net-idle`, rules, mode: "net", difficulty: 0, seed: 24, ticks: 6000, boost: -1 },
	{
		name: `${rules}-net-slow`,
		rules,
		mode: "net",
		difficulty: 0,
		seed: 25,
		ticks: 48000,
		boost: 900,
		evolveInterval: 9000,
	},
]);

export function mulberry32(seed: number): () => number {
	let a = seed;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function randomCommand(random: () => number): [string, ...number[]] {
	const pick = (n: number) => Math.floor(random() * n);
	const roll = random();
	if (roll < 0.5) return ["unit", pick(3)];
	if (roll < 0.53) return ["unit", 3];
	if (roll < 0.63) return ["turret", 1 + pick(3), pick(4)];
	if (roll < 0.65) return ["sell", pick(4)];
	if (roll < 0.7) return ["slot"];
	if (roll < 0.78) return ["evolve"];
	if (roll < 0.84) return ["special"];
	if (roll < 0.89) return ["school"];
	if (roll < 0.98) return ["research", pick(3), pick(2)];
	if (roll < 0.99) return ["workshop"];
	return ["sellSchool"];
}

/** Plays a scenario and returns one state hash per second of game time. */
export function play(scenario: Scenario, driver: Driver, onSecond?: (snapshot: Snapshot) => void): string[] {
	const random = mulberry32(scenario.seed * 7919);
	const hashes: string[] = [];
	const evolutions: [number, number] = [0, 0];
	const sides = scenario.mode === "ai" ? ([0] as const) : ([0, 1] as const);
	for (let tick = 1; tick <= scenario.ticks && !driver.isOver(); tick++) {
		if (scenario.boost > 0 && tick % 600 === 0) {
			const amount = scenario.boost * (tick / 600) ** 1.5;
			driver.grant(0, Math.round(amount), Math.round(amount * 3));
			driver.grant(1, Math.round(amount), Math.round(amount * 3));
		}
		if (scenario.boost >= 0 && tick % 17 === 0) {
			for (const side of sides) {
				const command = randomCommand(random);
				if (command[0] === "evolve" && scenario.evolveInterval) {
					if (evolutions[side] >= Math.floor(tick / scenario.evolveInterval)) continue;
					evolutions[side]++;
				}
				driver.command(side, ...command);
			}
		}
		driver.step();
		if (tick % 60 !== 0) continue;
		const snapshot = driver.snapshot();
		onSecond?.(snapshot);
		hashes.push(createHash("sha1").update(JSON.stringify(snapshot)).digest("hex").slice(0, 12));
	}
	return hashes;
}
