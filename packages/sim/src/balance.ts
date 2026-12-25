import { z } from "zod";
import {
	AGES,
	type PerAge,
	SUPER_SOLDIER,
	TURRET_KEYS,
	type TurretKey,
	UNIT_CLASSES,
	UNIT_KEYS,
	type UnitKey,
} from "./constants.ts";
import { manifest } from "./manifest.ts";

export const BASE_RULES = ["original", "balanced", "school"] as const;
export type BaseRules = (typeof BASE_RULES)[number];

type Range = { readonly min: number; readonly max: number; readonly step: number };

export const KNOBS = {
	/** Steps per tick of the clock. Whoever runs the match applies it; the sim itself does not notice. */
	gameSpeed: { min: 0.5, max: 3, step: 0.5 },
	startGold: { min: 0, max: 100_000, step: 5 },
	/** Gold per second, scaled by the price level of the age. */
	passiveGold: { min: 0, max: 100, step: 0.1 },
	/** Reward multiplier for kills on the opponent's half. */
	attackReward: { min: 0, max: 10, step: 0.05 },
	/** Reward multiplier for kills on your own half. */
	defenseReward: { min: 0, max: 10, step: 0.05 },
	firstAgeReward: { min: 0, max: 10, step: 0.05 },
	trainTime: { min: 0.1, max: 10, step: 0.05 },
	walkSpeed: { min: 0.25, max: 4, step: 0.05 },
	specialCooldown: { min: 0.1, max: 10, step: 0.05 },
	specialDamage: { min: 0, max: 10, step: 0.05 },
	/** Damage multiplier against the class you counter; 1 disables counters. */
	counterStrength: { min: 1, max: 5, step: 0.05 },
	/** Seconds with an empty field before barbarians attack; school rules only. */
	barbarianDelay: { min: 1, max: 600, step: 1 },
	/** Seconds at the start of a match in which that countdown does not run; school rules only. */
	barbarianGrace: { min: 0, max: 600, step: 1 },
} as const satisfies Record<string, Range>;
export type Knob = keyof typeof KNOBS;
export const KNOB_KEYS = Object.keys(KNOBS).filter((key): key is Knob => key in KNOBS);

/** Knobs that do nothing without the school rules. */
export const SCHOOL_KNOBS: readonly Knob[] = ["barbarianDelay", "barbarianGrace"];

export const STATS = {
	cost: { min: 1, max: 10_000_000, step: 1 },
	health: { min: 1, max: 1_000_000, step: 1 },
	damage: { min: 0, max: 1_000_000, step: 1 },
} as const satisfies Record<string, Range>;
export type Stat = keyof typeof STATS;

const within = ({ min, max }: Range) => z.number().min(min).max(max).optional();
const knobsSchema = z.strictObject({
	gameSpeed: within(KNOBS.gameSpeed),
	startGold: within(KNOBS.startGold),
	passiveGold: within(KNOBS.passiveGold),
	attackReward: within(KNOBS.attackReward),
	defenseReward: within(KNOBS.defenseReward),
	firstAgeReward: within(KNOBS.firstAgeReward),
	trainTime: within(KNOBS.trainTime),
	walkSpeed: within(KNOBS.walkSpeed),
	specialCooldown: within(KNOBS.specialCooldown),
	specialDamage: within(KNOBS.specialDamage),
	counterStrength: within(KNOBS.counterStrength),
	barbarianDelay: within(KNOBS.barbarianDelay),
	barbarianGrace: within(KNOBS.barbarianGrace),
} satisfies Record<Knob, z.ZodType>);

const wholeCost = z.number().int().min(STATS.cost.min).max(STATS.cost.max).optional();
const turretStats = z.strictObject({ cost: wholeCost, damage: within(STATS.damage) });
const unitStats = turretStats.extend({ health: within(STATS.health) });

/** A base rule set plus only the values that differ from it. */
export const balanceSchema = z.strictObject({
	base: z.enum(BASE_RULES),
	knobs: knobsSchema.default({}),
	units: z.partialRecord(z.enum(UNIT_KEYS), unitStats).default({}),
	turrets: z.partialRecord(z.enum(TURRET_KEYS), turretStats).default({}),
});
export type BalanceConfig = z.infer<typeof balanceSchema>;

export type UnitStats = { readonly cost: number; readonly health: number; readonly damage: number };
export type TurretStats = { readonly cost: number; readonly damage: number };

/** Fully resolved numbers for one match. */
export type Rules = {
	readonly base: BaseRules;
	readonly knobs: Readonly<Record<Knob, number>>;
	/** Special attack damage multiplier per age. */
	readonly specialDamage: Readonly<PerAge>;
	/** Reward multiplier per age of the killed unit. */
	readonly ageRewards: Readonly<PerAge>;
	readonly hasSchool: boolean;
	readonly units: Readonly<Record<UnitKey, UnitStats>>;
	readonly turrets: Readonly<Record<TurretKey, TurretStats>>;
};

const UNIT_COSTS: Record<UnitKey, number> = {
	cave_melee: 15,
	cave_range: 25,
	cave_tank: 100,
	knight_melee: 50,
	knight_range: 75,
	knight_tank: 500,
	medival_melee: 200,
	medival_range: 400,
	medival_tank: 1000,
	miltary_melee: 1500,
	miltary_range: 2000,
	miltary_tank: 7000,
	future_melee: 5000,
	future_range: 6000,
	future_tank: 20000,
	[SUPER_SOLDIER]: 150000,
};
const TURRET_COSTS: Record<TurretKey, number> = {
	cave_1: 100,
	cave_2: 200,
	cave_3: 500,
	knight_1: 500,
	knight_2: 750,
	knight_3: 1000,
	medival_1: 1500,
	medival_2: 3000,
	medival_3: 6000,
	miltary_1: 7500,
	miltary_2: 9000,
	miltary_3: 14000,
	future_1: 24000,
	future_2: 40000,
	future_3: 100000,
};

const ORIGINAL_KNOBS: Record<Knob, number> = {
	gameSpeed: 1,
	startGold: 175,
	passiveGold: 0,
	attackReward: 1,
	defenseReward: 1,
	firstAgeReward: 1,
	trainTime: 1,
	walkSpeed: 1,
	specialCooldown: 1,
	specialDamage: 1,
	counterStrength: 1,
	barbarianDelay: 15,
	barbarianGrace: 30,
};
const BALANCED_KNOBS: Record<Knob, number> = {
	...ORIGINAL_KNOBS,
	startGold: 250,
	attackReward: 1.4,
	defenseReward: 0.85,
	firstAgeReward: 1.3,
	trainTime: 0.7,
	walkSpeed: 1.15,
	specialCooldown: 1.25,
	counterStrength: 1.5,
};
const BASE_KNOBS: Record<BaseRules, Record<Knob, number>> = {
	original: ORIGINAL_KNOBS,
	balanced: BALANCED_KNOBS,
	school: { ...BALANCED_KNOBS, startGold: 400 },
};

/** Health and damage multipliers of the balanced rules, tuned with simulated matches. */
const BALANCED_UNITS: Record<UnitKey, readonly [health: number, damage: number]> = {
	cave_melee: [1, 1],
	cave_range: [1, 1.02],
	cave_tank: [1.2, 1.4],
	knight_melee: [1.15, 1.15],
	knight_range: [0.6, 0.595],
	knight_tank: [1, 0.6],
	medival_melee: [1.43, 1],
	medival_range: [0.83, 0.85],
	medival_tank: [1.02, 1.02],
	miltary_melee: [1.14, 0.98],
	miltary_range: [0.6, 0.85],
	miltary_tank: [1.68, 1],
	future_melee: [1.3, 1.3],
	future_range: [0.7, 0.85],
	future_tank: [1.5, 0.6],
	[SUPER_SOLDIER]: [1, 1],
};
const BALANCED_TURRET_COST = 1.5;
const SCHOOL_RANGE_DAMAGE = 0.9;

function baseUnit(base: BaseRules, key: UnitKey): UnitStats {
	const { health, damage } = manifest.units[key];
	const cost = UNIT_COSTS[key];
	if (base === "original") return { cost, health, damage };
	const [healthFactor, damageFactor] = BALANCED_UNITS[key];
	const balanced = { cost, health: Math.round(health * healthFactor), damage: Math.round(damage * damageFactor) };
	if (base === "balanced" || !key.endsWith("_range")) return balanced;
	return { ...balanced, damage: Math.max(1, Math.round(balanced.damage * SCHOOL_RANGE_DAMAGE)) };
}

function baseTurret(base: BaseRules, key: TurretKey): TurretStats {
	const cost = TURRET_COSTS[key];
	return {
		cost: base === "original" ? cost : Math.round(cost * BALANCED_TURRET_COST),
		damage: manifest.turrets[key].damage,
	};
}

/** Drops undefined entries, so an absent override never hides the base value. */
function defined<T extends object>(value: T | undefined): { [K in keyof T]?: Exclude<T[K], undefined> } {
	const result: { [K in keyof T]?: Exclude<T[K], undefined> } = {};
	for (const key in value) {
		const entry = value[key];
		if (entry !== undefined) Object.assign(result, { [key]: entry });
	}
	return result;
}

/** Builds a record from a complete list of keys. */
function recordOf<K extends string, V>(keys: readonly K[], valueFor: (key: K) => V): Record<K, V> {
	return Object.fromEntries(keys.map((key) => [key, valueFor(key)])) as Record<K, V>;
}

export function resolveRules(config: BalanceConfig): Rules {
	const { base } = config;
	const knobs = { ...BASE_KNOBS[base], ...defined(config.knobs) };
	const specialDamage: PerAge = base === "original" ? [1, 1, 1, 1, 1] : [0.5, 0.7, 1, 1, 1];
	return {
		base,
		knobs,
		specialDamage: [
			specialDamage[0] * knobs.specialDamage,
			specialDamage[1] * knobs.specialDamage,
			specialDamage[2] * knobs.specialDamage,
			specialDamage[3] * knobs.specialDamage,
			specialDamage[4] * knobs.specialDamage,
		],
		ageRewards: [knobs.firstAgeReward, 1, 1, 1, 1],
		hasSchool: base === "school",
		units: recordOf(UNIT_KEYS, (key) => ({ ...baseUnit(base, key), ...defined(config.units[key]) })),
		turrets: recordOf(TURRET_KEYS, (key) => ({ ...baseTurret(base, key), ...defined(config.turrets[key]) })),
	};
}

export function plainBalance(base: BaseRules): BalanceConfig {
	return { base, knobs: {}, units: {}, turrets: {} };
}

/** Points at one number in a balance. */
export type BalanceField =
	| { readonly group: "knobs"; readonly key: Knob }
	| { readonly group: "units"; readonly key: UnitKey; readonly stat: Stat }
	| { readonly group: "turrets"; readonly key: TurretKey; readonly stat: Exclude<Stat, "health"> };

export type BalanceChange = BalanceField & { readonly from: number; readonly to: number };

/** Lists every value that differs from the base rules, for the lobby and setup screen. */
export function balanceChanges(config: BalanceConfig): BalanceChange[] {
	const from = resolveRules(plainBalance(config.base));
	const to = resolveRules(config);
	const changes: BalanceChange[] = [];
	for (const key of KNOB_KEYS) {
		if (from.knobs[key] !== to.knobs[key])
			changes.push({ group: "knobs", key, from: from.knobs[key], to: to.knobs[key] });
	}
	for (const key of UNIT_KEYS) {
		for (const stat of ["cost", "health", "damage"] as const) {
			const [before, after] = [from.units[key][stat], to.units[key][stat]];
			if (before !== after) changes.push({ group: "units", key, stat, from: before, to: after });
		}
	}
	for (const key of TURRET_KEYS) {
		for (const stat of ["cost", "damage"] as const) {
			const [before, after] = [from.turrets[key][stat], to.turrets[key][stat]];
			if (before !== after) changes.push({ group: "turrets", key, stat, from: before, to: after });
		}
	}
	return changes;
}

export function unitKeyOf(age: number, classIndex: number): UnitKey {
	const key = UNIT_KEYS[age * UNIT_CLASSES.length + classIndex];
	if (!key || age >= AGES.length) throw new RangeError(`No unit for age ${age}, class ${classIndex}`);
	return key;
}

export function turretKeyOf(age: number, tier: number): TurretKey {
	const key = TURRET_KEYS[age * 3 + tier - 1];
	if (!key) throw new RangeError(`No turret for age ${age}, tier ${tier}`);
	return key;
}
