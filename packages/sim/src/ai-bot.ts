import type { Rules } from "./balance.ts";
import { applyCommand, nextSlotPrice, ownedSlots, turretSalePrice } from "./commands.ts";
import {
	AGE_GOLD_SCALE,
	Age,
	CLASS_INDEXES,
	type ClassIndex,
	EVOLVE_XP,
	LAST_AGE,
	opponentOf,
	type PerClass,
	SCHOOL,
	type Side,
	SUPER_SOLDIER,
	type TurretTier,
	WORLD_WIDTH,
} from "./constants.ts";
import { schoolPrice, workshopPrice } from "./economy.ts";
import { livingUnits, mirrorX } from "./field.ts";
import { ageOf, turretKeyOf, unitKeyOf } from "./keys.ts";
import { workshopBlocker } from "./school.ts";
import type { Game, Player } from "./state.ts";

export type Style = {
	/** Preferred share of melee, range and tank. */
	readonly weights: Readonly<PerClass>;
	/** Share of all spending that goes to turrets. */
	readonly turretShare: number;
	readonly slots: number;
	/** Saves this many times the unit price before sending a wave. */
	readonly waveSize?: number;
	readonly research?: ClassIndex | "balanced";
	readonly schoolFrom?: number;
	readonly schoolLevel?: number;
	/** Looks for weaknesses and rushes or saves its base accordingly. */
	readonly opportunist?: boolean;
	/** Units on the field before it stops training; 6 when absent. */
	readonly unitCap?: number;
	/** Enemies on its half before it fires the special; 3 when absent. */
	readonly specialAt?: number;
	/** Trains the class that beats what is on the field. */
	readonly counters?: boolean;
};

/** Strategies from the balance lab that are part of an optimal mix. */
export const BOT_STYLES = {
	range: { weights: [1, 2, 0], turretShare: 0, slots: 1 },
	wait: { weights: [2, 1.5, 1], turretShare: 0.45, slots: 3, waveSize: 6 },
	push: { weights: [2, 1.5, 1], turretShare: 0.08, slots: 1 },
	techrange: { weights: [1, 2.5, 0.5], turretShare: 0.15, slots: 1, research: 1 },
	smart: {
		weights: [2, 1.5, 1],
		turretShare: 0.2,
		slots: 2,
		research: "balanced",
		schoolFrom: 60,
		schoolLevel: 2,
		opportunist: true,
	},
	smarttank: {
		weights: [1, 1.2, 2],
		turretShare: 0.15,
		slots: 1,
		research: 2,
		schoolFrom: 45,
		opportunist: true,
	},
} as const satisfies Record<string, Style>;
export type BotStyle = keyof typeof BOT_STYLES;

export type Persona = Style & { readonly burst: number; readonly evolvePatience: number };

/** A bot that can play either side. */
export type Bot = {
	readonly side: Side;
	readonly persona: Persona;
	nextMove: number;
	unitSpending: number;
	turretSpending: number;
	trained: PerClass;
	rushing: boolean;
	breaking: boolean;
	burstLeft: number;
};

/** The computer opponent. */
export type BotState = Bot & { readonly kind: "bot"; readonly style: BotStyle };

const COMPUTER_SIDE: Side = 1;
const UNIT_CAP = 6;
const SPECIAL_AT = 3;
const RANDOM_UNIT_CHANCE = 0.1;

const STYLE_MIX: Record<Rules["base"], readonly (readonly [BotStyle, number])[]> = {
	original: [["push", 1]],
	balanced: [
		["push", 0.56],
		["wait", 0.28],
		["range", 0.16],
	],
	school: [
		["smart", 0.5],
		["smarttank", 0.3],
		["techrange", 0.2],
	],
};

function chooseStyle(rules: Rules, random: () => number): BotStyle {
	const mix = STYLE_MIX[rules.base];
	let roll = random();
	for (const [style, share] of mix) {
		if (roll < share) return style;
		roll -= share;
	}
	return mix[0]?.[0] ?? "push";
}

function gaussian(random: () => number): number {
	return Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random());
}

/** Varies a style a little, so no two matches play the same. */
export function createPersona(style: Style, random: () => number): Persona {
	const vary = (weight: number) => (weight ? weight * Math.exp(gaussian(random) * 0.5) : 0);
	const weights: PerClass = [
		vary(style.weights[0]),
		vary(style.weights[1]),
		vary(style.weights[2]),
	];
	const turretShare = style.turretShare
		? Math.min(0.9, style.turretShare * Math.exp(gaussian(random) * 0.4))
		: 0;
	const burst = 1 + Math.floor(random() * 4);
	return { ...style, weights, turretShare, burst, evolvePatience: random() < 0.3 ? 1.5 : 1 };
}

export function botFor(side: Side, persona: Persona): Bot {
	return {
		side,
		persona,
		nextMove: 0.25,
		unitSpending: 0,
		turretSpending: 0,
		trained: [0, 0, 0],
		rushing: false,
		breaking: false,
		burstLeft: 0,
	};
}

export function createBot(rules: Rules, random: () => number): BotState {
	const style = chooseStyle(rules, random);
	return { ...botFor(COMPUTER_SIDE, createPersona(BOT_STYLES[style], random)), kind: "bot", style };
}

/** Enemies within this fraction of the field, seen from the bot's base. */
function enemiesWithin(game: Game, side: Side, fraction: number): number {
	const enemies = livingUnits(game, opponentOf(side));
	return enemies.filter((unit) => mirrorX(side, unit.x) < WORLD_WIDTH * fraction).length;
}

function frontLine(game: Game, side: Side): number {
	return Math.max(0, ...livingUnits(game, side).map((unit) => mirrorX(side, unit.x)));
}

function sum(values: readonly number[]): number {
	return values.reduce((total, value) => total + value, 0);
}

function armyValue(game: Game, side: Side): number {
	return sum(livingUnits(game, side).map((unit) => unit.spec.reward));
}

function turretValue(game: Game, side: Side): number {
	return sum(
		game.players[side].base.turrets.map((turret) =>
			turret ? game.rules.turrets[turret.key].cost : 0,
		),
	);
}

type Situation = {
	readonly game: Game;
	readonly bot: Bot;
	readonly player: Player;
	/** Enemy units close to the bot's base. */
	readonly threat: number;
	/** Unit prices without research surcharge; the bot plans with these. */
	readonly costs: Readonly<PerClass>;
};

function assessOpportunity({ game, bot, player, threat, costs }: Situation): void {
	const enemySide = opponentOf(bot.side);
	const enemyBase = game.players[enemySide].base;
	const army = armyValue(game, bot.side);
	const strength = army + player.gold;
	const enemyStrength = armyValue(game, enemySide) + 0.6 * turretValue(game, enemySide);
	const scale = AGE_GOLD_SCALE[player.age];
	const enemyIsWeak = enemyBase.health / enemyBase.maxHealth < 0.35 && army > 0.8 * enemyStrength;
	bot.rushing =
		game.time > 60 &&
		army > 120 * scale &&
		(strength > 1.6 * enemyStrength + 150 * scale || enemyIsWeak);
	bot.breaking =
		turretValue(game, enemySide) > 0 &&
		frontLine(game, bot.side) > 0.6 * WORLD_WIDTH &&
		armyValue(game, enemySide) < 0.5 * army;
	const isDesperate =
		player.base.health < 0.3 * player.base.maxHealth && threat > 0 && player.gold < costs[0];
	if (isDesperate && player.school) applyCommand(game, bot.side, { type: "sellSchool" });
}

/** Returns true when the bot spent its move on the workshop or the school it needs for it. */
function investInWorkshop({ game, bot, player, threat }: Situation): boolean {
	const blocker = workshopBlocker(player);
	if (player.age < Age.Military || threat > 0 || blocker === "maxReached") return false;
	if (blocker === "needsSchool") {
		if (player.schoolBuildLeft > 0 || player.gold < schoolPrice(player.age, player.school) * 2)
			return false;
		return applyCommand(game, bot.side, { type: "school" }).ok;
	}
	return (
		player.gold >= workshopPrice(player) * 1.5 &&
		applyCommand(game, bot.side, { type: "workshop" }).ok
	);
}

function investInSchool({ game, bot, player, threat }: Situation): boolean {
	const { research, schoolFrom = 0, schoolLevel = 1 } = bot.persona;
	if (research === undefined || bot.rushing) return false;
	const lateLevels =
		(player.age >= Age.Medieval ? 1 : 0) + (player.age >= Age.Military && schoolLevel >= 2 ? 1 : 0);
	const wanted = Math.min(SCHOOL.maxLevel, schoolLevel + lateLevels);
	if (player.school < wanted && threat === 0 && game.time >= schoolFrom) {
		if (applyCommand(game, bot.side, { type: "school" }).ok) return true;
	}
	// One less than `researchLimit` allows. Using all of them would change how strong the bot is.
	if (!player.school || player.researchPerAge[player.age] >= player.school) return false;
	const { attackResearch, defenseResearch } = player;
	const total = (unit: ClassIndex) => attackResearch[unit] + defenseResearch[unit];
	const leastResearched = CLASS_INDEXES.toSorted((a, b) => total(a) - total(b))[0] ?? 0;
	const unit = research === "balanced" ? leastResearched : research;
	const kind = attackResearch[unit] <= defenseResearch[unit] ? "attack" : "defense";
	applyCommand(game, bot.side, { type: "research", unit, kind });
	return false;
}

/** Replaces one turret from an earlier age. */
function modernizeTurret({ game, bot, player }: Situation): boolean {
	const cheapest = turretKeyOf(player.age, 1);
	const price = game.rules.turrets[cheapest].cost;
	for (const [slot, turret] of player.base.turrets.entries()) {
		if (!turret || ageOf(turret.key) === player.age) continue;
		if (player.gold + turretSalePrice(game, turret.key) < price * 1.2) continue;
		applyCommand(game, bot.side, { type: "sellTurret", slot });
		if (applyCommand(game, bot.side, { type: "buildTurret", tier: 1, slot }).ok)
			bot.turretSpending += price;
		return true;
	}
	return false;
}

const TIERS_BEST_FIRST = [3, 2, 1] as const satisfies readonly TurretTier[];

function investInTurrets(situation: Situation): boolean {
	const { game, bot, player, threat, costs } = situation;
	const { turretShare, slots } = bot.persona;
	if (turretShare <= 0) return false;
	if (modernizeTurret(situation)) return true;
	const budget = turretShare * (bot.unitSpending + bot.turretSpending + 175);
	if (bot.turretSpending >= budget && bot.turretSpending !== 0) return false;
	const slot = player.base.slots.indexOf(0);
	if (slot >= 0) {
		for (const tier of TIERS_BEST_FIRST) {
			const price = game.rules.turrets[turretKeyOf(player.age, tier)].cost;
			if (player.gold < price || (threat > 0 && player.gold < price + costs[0])) continue;
			if (!applyCommand(game, bot.side, { type: "buildTurret", tier, slot }).ok) continue;
			bot.turretSpending += price;
			return true;
		}
		return false;
	}
	const price = nextSlotPrice(player.base.slots);
	if (ownedSlots(player.base.slots) >= slots || player.gold < price * 1.3) return false;
	if (!applyCommand(game, bot.side, { type: "buySlot" }).ok) return false;
	bot.turretSpending += price;
	return true;
}

function tryTrain({ game, bot, costs }: Situation, unit: ClassIndex): boolean {
	if (!applyCommand(game, bot.side, { type: "train", unit }).ok) return false;
	bot.trained[unit]++;
	bot.unitSpending += costs[unit];
	return true;
}

/** Shares that lean towards the classes that beat the enemy units on the field. */
function counterWeights(game: Game, side: Side): PerClass {
	const enemies = livingUnits(game, opponentOf(side));
	const share = (unit: ClassIndex) => {
		const beaten = enemies.filter(
			({ classIndex }) => classIndex === (unit + 1) % CLASS_INDEXES.length,
		);
		return 0.6 + (2 * beaten.length) / Math.max(1, enemies.length);
	};
	return [share(0), share(1), share(2)];
}

/** Picks the class that lags most behind its preferred share. */
function preferredUnit({ game, bot, player, costs }: Situation): ClassIndex {
	const weights = bot.persona.counters ? counterWeights(game, bot.side) : bot.persona.weights;
	let best: ClassIndex = 0;
	let bestScore = Number.NEGATIVE_INFINITY;
	for (const unit of CLASS_INDEXES) {
		const score = weights[unit] / (1 + bot.trained[unit]);
		if (!weights[unit] || score <= bestScore) continue;
		bestScore = score;
		best = unit;
	}
	if (game.random() >= RANDOM_UNIT_CHANCE) return best;
	const affordable = CLASS_INDEXES.filter((unit) => player.gold >= costs[unit]);
	if (affordable.length === 0) return best;
	return affordable[Math.floor(game.random() * affordable.length)] ?? best;
}

function trainUnits(situation: Situation): void {
	const { game, bot, player, threat, costs } = situation;
	const { weights, waveSize, burst: personaBurst } = bot.persona;
	if (player.queue.length >= 4) return;
	if (bot.breaking && player.gold >= costs[2] && tryTrain(situation, 2)) return;
	const armySize = livingUnits(game, bot.side).length;
	const calmCap = bot.persona.unitCap ?? UNIT_CAP;
	const cap = bot.rushing ? calmCap + 5 : calmCap;
	if (armySize + player.queue.length >= cap && threat === 0) return;

	const wanted = preferredUnit(situation);
	const price = costs[wanted];
	if (waveSize && threat === 0 && player.gold < price * waveSize) return;
	const burst = waveSize ? 1 : personaBurst;
	if (burst > 1 && !bot.burstLeft && player.gold < price * burst && threat === 0) return;
	bot.burstLeft = burst > 1 && player.gold >= price ? (bot.burstLeft || burst) - 1 : 0;
	if (player.gold >= price) {
		tryTrain(situation, wanted);
		return;
	}
	if (threat > 0 && player.queue.length === 0 && frontLine(game, bot.side) < 300 && armySize <= 1) {
		for (const unit of [0, 1] as const) {
			if (
				(weights[unit] > 0 || unit === 0) &&
				player.gold >= costs[unit] &&
				tryTrain(situation, unit)
			)
				return;
		}
	}
	const superPrice = game.rules.units[SUPER_SOLDIER].cost;
	if (player.age !== LAST_AGE || player.gold < superPrice * 1.1) return;
	if (applyCommand(game, bot.side, { type: "train", unit: "super_soldier" }).ok)
		bot.unitSpending += superPrice;
}

/** Spends at most one investment per call, like a human clicking through the menu. */
function makeMove(game: Game, bot: Bot): void {
	const player = game.players[bot.side];
	const cost = (unit: ClassIndex) => game.rules.units[unitKeyOf(player.age, unit)].cost;
	const costs: PerClass = [cost(0), cost(1), cost(2)];
	if (player.age < LAST_AGE && player.xp >= EVOLVE_XP[player.age] * bot.persona.evolvePatience) {
		if (applyCommand(game, bot.side, { type: "evolve" }).ok) return;
	}
	if (
		player.specialCooldown <= 0 &&
		enemiesWithin(game, bot.side, 0.5) >= (bot.persona.specialAt ?? SPECIAL_AT)
	) {
		applyCommand(game, bot.side, { type: "special" });
		return;
	}
	const situation: Situation = {
		game,
		bot,
		player,
		threat: enemiesWithin(game, bot.side, 0.45),
		costs,
	};
	if (bot.persona.opportunist) assessOpportunity(situation);
	if (game.rules.hasSchool && (investInWorkshop(situation) || investInSchool(situation))) return;
	if (investInTurrets(situation)) return;
	trainUnits(situation);
}

export function tickBot(game: Game, bot: Bot): void {
	if (game.time < bot.nextMove) return;
	bot.nextMove = game.time + 0.4 + game.random() * 0.3;
	makeMove(game, bot);
}
