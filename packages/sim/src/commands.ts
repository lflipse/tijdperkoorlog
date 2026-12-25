import { z } from "zod";
import { turretKeyOf, unitKeyOf } from "./balance.ts";
import {
	AGE_XP_SCALE,
	type AgeIndex,
	BASE_MAX_HEALTH,
	type ClassIndex,
	EVOLVE_HEAL,
	EVOLVE_XP,
	LAST_AGE,
	SCHOOL,
	type Side,
	SLOT_PRICES,
	SPECIAL_COOLDOWN_SECONDS,
	SUPER_SOLDIER,
	SUPER_SOLDIER_TRAIN_SECONDS,
	TRAIN_SECONDS,
	type TurretKey,
	type TurretTier,
} from "./constants.ts";
import { queueSize, schoolPrice, unitPrice, workshopPrice } from "./economy.ts";
import { launchSpecial } from "./specials.ts";
import type { Game, Player } from "./state.ts";
import { placeTurret } from "./turrets.ts";

const classIndex = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const slot = z.number().int().min(0).max(3);

/** Everything a player can do. The server parses client input with this schema. */
export const commandSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("train"), unit: z.union([classIndex, z.literal("super_soldier")]) }),
	z.object({ type: z.literal("buildTurret"), tier: z.union([z.literal(1), z.literal(2), z.literal(3)]), slot }),
	z.object({ type: z.literal("sellTurret"), slot }),
	z.object({ type: z.literal("buySlot") }),
	z.object({ type: z.literal("evolve") }),
	z.object({ type: z.literal("special") }),
	z.object({ type: z.literal("school") }),
	z.object({ type: z.literal("sellSchool") }),
	z.object({ type: z.literal("workshop") }),
	z.object({ type: z.literal("research"), unit: classIndex, kind: z.enum(["attack", "defense"]) }),
]);
export type Command = z.infer<typeof commandSchema>;

export type Rejection =
	| "notEnoughGold"
	| "notEnoughXp"
	| "queueFull"
	| "maxReached"
	| "unavailable"
	| "onCooldown"
	| "alreadyBuilding"
	| "needsSchool"
	| "researchLimit";
export type CommandResult = { readonly ok: true } | { readonly ok: false; readonly reason: Rejection };

const OK: CommandResult = { ok: true };
function reject(reason: Rejection): CommandResult {
	return { ok: false, reason };
}

export function ownedSlots(slots: readonly number[]): number {
	return slots.filter((state) => state >= 0).length;
}

export function nextSlotPrice(slots: readonly number[]): number {
	return SLOT_PRICES[ownedSlots(slots)] ?? Number.POSITIVE_INFINITY;
}

export function researchPrice(age: AgeIndex, level: number): number {
	return Math.round(SCHOOL.researchCost * AGE_XP_SCALE[age] * (level + 1));
}

export function turretSalePrice(game: Pick<Game, "rules">, key: TurretKey): number {
	return Math.floor(game.rules.turrets[key].cost / 2);
}

export function schoolSalePrice(player: Pick<Player, "age" | "school">): number {
	return Math.round(schoolPrice(player.age, player.school - 1) * 0.5);
}

function train(game: Game, player: Player, unit: ClassIndex | "super_soldier"): CommandResult {
	const isSuper = unit === "super_soldier";
	if (isSuper && player.age !== LAST_AGE) return reject("unavailable");
	const price = isSuper ? game.rules.units[SUPER_SOLDIER].cost : unitPrice(game.rules, player, unit);
	if (player.gold < price) return reject("notEnoughGold");
	if (player.queue.length >= queueSize(player)) return reject("queueFull");
	player.gold -= price;
	player.queue.push(
		isSuper
			? { key: SUPER_SOLDIER, seconds: SUPER_SOLDIER_TRAIN_SECONDS }
			: { key: unitKeyOf(player.age, unit), seconds: TRAIN_SECONDS[unit] * game.rules.knobs.trainTime },
	);
	return OK;
}

function buildTurret(game: Game, side: Side, { tier, slot }: { tier: TurretTier; slot: number }): CommandResult {
	const player = game.players[side];
	const key = turretKeyOf(player.age, tier);
	const { cost } = game.rules.turrets[key];
	if (player.base.slots[slot] !== 0) return reject("unavailable");
	if (player.gold < cost) return reject("notEnoughGold");
	player.gold -= cost;
	placeTurret(game, { side, slot, key });
	return OK;
}

function sellTurret(game: Game, player: Player, slot: number): CommandResult {
	const turret = player.base.turrets[slot];
	if (!turret) return reject("unavailable");
	player.gold += turretSalePrice(game, turret.key);
	player.base.turrets[slot] = null;
	player.base.slots[slot] = 0;
	return OK;
}

function buySlot(player: Player): CommandResult {
	const price = nextSlotPrice(player.base.slots);
	if (price === Number.POSITIVE_INFINITY) return reject("maxReached");
	if (player.gold < price) return reject("notEnoughGold");
	player.gold -= price;
	player.base.slots[player.base.slots.indexOf(-1)] = 0;
	return OK;
}

const NEXT_AGE = { 0: 1, 1: 2, 2: 3, 3: 4 } as const;

/** Moves a player to the next age without checking XP. */
export function advanceAge(game: Game, side: Side): void {
	const player = game.players[side];
	if (player.age === LAST_AGE) return;
	player.age = NEXT_AGE[player.age];
	player.base.health += EVOLVE_HEAL[player.age];
	player.base.maxHealth = BASE_MAX_HEALTH[player.age];
	game.events.push({ type: "evolve", side, age: player.age });
}

function evolve(game: Game, side: Side): CommandResult {
	const player = game.players[side];
	if (player.age === LAST_AGE) return reject("maxReached");
	if (player.xp < EVOLVE_XP[player.age]) return reject("notEnoughXp");
	advanceAge(game, side);
	return OK;
}

function special(game: Game, side: Side): CommandResult {
	const player = game.players[side];
	if (player.specialCooldown > 0) return reject("onCooldown");
	player.specialCooldown = SPECIAL_COOLDOWN_SECONDS * game.rules.knobs.specialCooldown;
	launchSpecial(game, side, player.age);
	return OK;
}

function buildSchool(game: Game, player: Player): CommandResult {
	if (!game.rules.hasSchool) return reject("unavailable");
	if (player.school >= SCHOOL.maxLevel) return reject("maxReached");
	if (player.schoolBuildLeft > 0) return reject("alreadyBuilding");
	const price = schoolPrice(player.age, player.school);
	if (player.gold < price) return reject("notEnoughGold");
	player.gold -= price;
	player.schoolBuildLeft = SCHOOL.buildSeconds;
	return OK;
}

function sellSchool(game: Game, player: Player): CommandResult {
	if (!game.rules.hasSchool || !player.school) return reject("unavailable");
	player.gold += schoolSalePrice(player);
	player.school--;
	return OK;
}

function buyWorkshop(game: Game, player: Player): CommandResult {
	if (!game.rules.hasSchool) return reject("unavailable");
	if (player.workshop >= SCHOOL.workshopMax) return reject("maxReached");
	if (player.school < SCHOOL.workshopSchoolLevel) return reject("needsSchool");
	const price = workshopPrice(player);
	if (player.gold < price) return reject("notEnoughGold");
	player.gold -= price;
	player.workshop++;
	return OK;
}

function research(game: Game, player: Player, { unit, kind }: Command & { type: "research" }): CommandResult {
	if (!game.rules.hasSchool || !player.school) return reject("unavailable");
	const levels = kind === "defense" ? player.defenseResearch : player.attackResearch;
	if (levels[unit] >= SCHOOL.researchMax) return reject("maxReached");
	if (player.researchPerAge[player.age] >= player.school + SCHOOL.extraResearch) return reject("researchLimit");
	const price = researchPrice(player.age, levels[unit]);
	if (player.xp < price) return reject("notEnoughXp");
	player.xp -= price;
	levels[unit]++;
	player.researchPerAge[player.age]++;
	return OK;
}

export function applyCommand(game: Game, side: Side, command: Command): CommandResult {
	const player = game.players[side];
	if (game.winner !== null) return reject("unavailable");
	switch (command.type) {
		case "train":
			return train(game, player, command.unit);
		case "buildTurret":
			return buildTurret(game, side, command);
		case "sellTurret":
			return sellTurret(game, player, command.slot);
		case "buySlot":
			return buySlot(player);
		case "evolve":
			return evolve(game, side);
		case "special":
			return special(game, side);
		case "school":
			return buildSchool(game, player);
		case "sellSchool":
			return sellSchool(game, player);
		case "workshop":
			return buyWorkshop(game, player);
		case "research":
			return research(game, player, command);
		default:
			return command satisfies never;
	}
}
