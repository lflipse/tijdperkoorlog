export const AGES = ["cave", "knight", "medival", "miltary", "future"] as const;
type AgeName = (typeof AGES)[number];
/** Index into AGES. */
export const Age = { Cave: 0, Knight: 1, Medieval: 2, Military: 3, Future: 4 } as const;
export type AgeIndex = (typeof Age)[keyof typeof Age];
export const AGE_INDEXES = [
	Age.Cave,
	Age.Knight,
	Age.Medieval,
	Age.Military,
	Age.Future,
] as const satisfies readonly AgeIndex[];
export const LAST_AGE = Age.Future;

export const UNIT_CLASSES = ["melee", "range", "tank"] as const;
export type UnitClass = (typeof UNIT_CLASSES)[number];
/** Index into UNIT_CLASSES. */
export type ClassIndex = 0 | 1 | 2;
export const CLASS_INDEXES = [0, 1, 2] as const satisfies readonly ClassIndex[];
export type PerClass = [number, number, number];
export type PerAge = [number, number, number, number, number];

export const SUPER_SOLDIER = "future_super_soldier";
export const UNIT_KEYS = [
	"cave_melee",
	"cave_range",
	"cave_tank",
	"knight_melee",
	"knight_range",
	"knight_tank",
	"medival_melee",
	"medival_range",
	"medival_tank",
	"miltary_melee",
	"miltary_range",
	"miltary_tank",
	"future_melee",
	"future_range",
	"future_tank",
	SUPER_SOLDIER,
] as const satisfies readonly (`${AgeName}_${UnitClass}` | typeof SUPER_SOLDIER)[];
export type UnitKey = (typeof UNIT_KEYS)[number];

export type TurretTier = 1 | 2 | 3;
export const TURRET_TIERS = [1, 2, 3] as const satisfies readonly TurretTier[];
export const TURRET_KEYS = [
	"cave_1",
	"cave_2",
	"cave_3",
	"knight_1",
	"knight_2",
	"knight_3",
	"medival_1",
	"medival_2",
	"medival_3",
	"miltary_1",
	"miltary_2",
	"miltary_3",
	"future_1",
	"future_2",
	"future_3",
] as const satisfies readonly `${AgeName}_${TurretTier}`[];
export type TurretKey = (typeof TURRET_KEYS)[number];

export const UNIT_STATES = [
	"walk",
	"idle",
	"attack",
	"die",
	"idle_attack",
	"melee_attack",
	"walk_attack",
] as const;
export type UnitState = (typeof UNIT_STATES)[number];

export type Side = 0 | 1;
export const SIDES = [0, 1] as const satisfies readonly Side[];
export function opponentOf(side: Side): Side {
	return side === 0 ? 1 : 0;
}

/** Seconds per simulation step. */
export const TICK_SECONDS = 1 / 60;

/* World geometry in pixels. Side 1 is side 0 mirrored around WORLD_WIDTH / 2. */
export const WORLD_WIDTH = 2132;
export const GROUND_Y = 570;
export const FLOOR_Y = 581;
export const BASE_X = [118, 2014] as const;
export const BASE_Y = 565;
export const BASE_HALF_WIDTH = 156;
export const BASE_HEIGHT = 183;
/** Where progress across the field starts and ends. */
export const FIELD_X = [201, 1931] as const;
/** Door of the base in each age, measured in the artwork of side 0; units appear here. */
export const ENTRANCE_X: Readonly<PerAge> = [219, 257, 245, 236, 222];
export const SLOT_OFFSETS = [
	[60, -174],
	[60, -244],
	[60, -334],
	[60, -427],
] as const;
export const SLOT_COUNT = 4;

export const TRAIN_SECONDS: Readonly<Record<UnitKey, number>> = {
	cave_melee: 1,
	cave_range: 1,
	cave_tank: 2.5,
	knight_melee: 1.75,
	knight_range: 1.25,
	knight_tank: 2.5,
	medival_melee: 2.5,
	medival_range: 2.5,
	medival_tank: 5,
	miltary_melee: 2.5,
	miltary_range: 2.5,
	miltary_tank: 7.5,
	future_melee: 2.5,
	future_range: 2.5,
	future_tank: 7.5,
	[SUPER_SOLDIER]: 2.5,
};

/** XP needed to leave each age. */
export const EVOLVE_XP: Readonly<PerAge> = [4000, 14000, 45000, 200000, Number.POSITIVE_INFINITY];
/** XP scale per age, used for research prices and school income. */
export const AGE_XP_SCALE: Readonly<PerAge> = [4000, 14000, 45000, 200000, 400000];
/** Price level per age, relative to the first. */
export const AGE_GOLD_SCALE: Readonly<PerAge> = [1, 3.33, 13.3, 100, 333];
export const BASE_MAX_HEALTH: Readonly<PerAge> = [500, 1100, 2000, 3200, 4700];
export const EVOLVE_HEAL: Readonly<PerAge> = [0, 600, 900, 1200, 1500];
/** Price of the nth turret spot, indexed by the number already owned. */
export const SLOT_PRICES: Readonly<PerAge> = [0, 1000, 3000, 7500, Number.POSITIVE_INFINITY];
export const SPECIAL_COOLDOWN_SECONDS = 50;
export const BASE_QUEUE_SIZE = 5;
/** Units of one side on the field; about as many as fit in a row. Keeps the server fast. */
export const MAX_FIELD_UNITS = 40;
export type Difficulty = 0 | 1 | 2;
export type PerDifficulty = readonly [number, number, number];

/** Rules that only apply when the balance has `school` enabled. */
export const SCHOOL = {
	price: 250,
	priceStep: 2.5,
	maxLevel: 4,
	buildSeconds: 35,
	/** Building stalls while enemies are inside this fraction of the field near the base. */
	threatZone: 0.2,
	xpRate: 0.03,
	researchCost: 0.25,
	researchMax: 3,
	extraResearch: 1,
	researchBonus: [0.06, 0.08, 0.09],
	researchPriceIncrease: 0.1,
	workshopPrice: 400,
	workshopMax: 2,
	workshopSchoolLevel: 3,
	workshopSpeed: 0.5,
	workshopQueue: 2,
	/** Seconds without units on the field before barbarians or militia appear. */
	militiaSeconds: 7,
	idleUnits: 2,
	barbarianDistance: 0.15,
} as const;
