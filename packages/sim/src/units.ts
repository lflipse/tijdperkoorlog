import { advanceAnimation, startAnimation } from "./animation.ts";
import {
	BASE_HALF_WIDTH,
	BASE_X,
	type ClassIndex,
	GROUND_Y,
	opponentOf,
	SCHOOL,
	type Side,
	TICK_SECONDS,
	type UnitKey,
	type UnitState,
} from "./constants.ts";
import { directionOf, isOwnHalf } from "./field.ts";
import { ageOf, classOf } from "./keys.ts";
import { manifest, type UnitSpec } from "./manifest.ts";
import { randomBetween, randomInt } from "./random.ts";
import type { Front, Game, Unit, UnitOrigin } from "./state.ts";

/** Every hit does up to this much less damage. */
const DAMAGE_VARIATION = 2;
const CORPSE_SECONDS = 2;
/** Keeps rounding errors in positions from looking like a gap or an overlap. */
const ROUNDING = 0.01;

type SpawnOptions = {
	readonly side: Side;
	readonly key: UnitKey;
	readonly x: number;
	readonly origin?: UnitOrigin | null;
};

type Recruit = Pick<Unit, "side" | "key" | "classIndex" | "origin">;

/** Barbarians belong to nobody, so neither difficulty nor research changes them. */
function startHealth(game: Game, { side, key, classIndex, origin }: Recruit): number {
	const { health } = game.rules.units[key];
	if (origin === "barbarian") return health;

	const isComputer = game.mode === "computer" && side === 1;
	const scaled = isComputer ? health * game.rules.computer.health[game.difficulty] : health;
	if (!game.rules.hasSchool) return scaled;

	const level = game.players[side].defenseResearch[classIndex];
	return Math.round(scaled * (1 + SCHOOL.researchBonus[classIndex] * level));
}

export function spawnUnit(game: Game, { side, key, x, origin = null }: SpawnOptions): Unit {
	const classIndex = classOf(key);
	const health = startHealth(game, { side, key, classIndex, origin });
	const unit: Unit = {
		id: game.nextUnitId++,
		side,
		key,
		classIndex,
		spec: manifest.units[key],
		origin,
		x,
		health,
		maxHealth: health,
		state: "walk",
		anim: startAnimation("walk"),
		front: null,
		nextLook: 0,
		dying: false,
		corpseTime: CORPSE_SECONDS,
		gone: false,
	};

	game.units.push(unit);
	game.events.push({ type: "spawn", side });

	return unit;
}

function animationFor(spec: UnitSpec, state: UnitState): string {
	const attacks = spec.kind === "melee" ? "attack" : "melee_attack";
	return state === attacks && spec.hasAttackVariants ? `${state}_1` : state;
}

function setState(unit: Unit, state: UnitState): void {
	unit.state = state;
	const name = animationFor(unit.spec, state);
	if (unit.anim.name === name && unit.anim.playing) return;
	unit.anim = startAnimation(name);
}

/** Space that a unit keeps to whatever is in front of it. */
const STOP_GAP = 4.5;

/** Seconds between two looks ahead, as in the Flash game. It also saves time. */
const LOOK_INTERVAL = 0.125;

/** This loop runs for every pair of units, so it only remembers the nearest ones. */
function lookAhead(game: Game, unit: Unit): Front {
	const direction = directionOf(unit.side);
	const enemySide = opponentOf(unit.side);
	const halfWidth = unit.spec.collider.width / 2;
	const baseEdge = BASE_X[enemySide] - direction * BASE_HALF_WIDTH;

	let enemy: Unit | null = null;
	let enemyDistance = (baseEdge - unit.x) * direction;
	let gap = enemyDistance - halfWidth;
	let isPiled = false;

	for (const other of game.units) {
		if (other === unit || other.dying) continue;

		const lead = (other.x - unit.x) * direction;
		const isAhead = lead > 0 || (lead === 0 && other.id < unit.id);
		if (!isAhead) continue;

		const distance = lead - other.spec.collider.width / 2;
		if (distance - halfWidth < gap) gap = distance - halfWidth;

		if (other.side === unit.side) {
			isPiled ||= distance - halfWidth < -ROUNDING;
		} else if (distance < enemyDistance) {
			enemyDistance = distance;
			enemy = other;
		}
	}

	return { gap, enemy, enemyDistance, isPiled };
}

/** What is ahead of the unit, up to an eighth of a second ago. */
function frontOf(game: Game, unit: Unit): Front {
	unit.nextLook -= TICK_SECONDS;
	if (unit.front && unit.nextLook > 0) return unit.front;

	unit.nextLook += LOOK_INTERVAL;
	unit.front = lookAhead(game, unit);

	return unit.front;
}

function walk(game: Game, unit: Unit, front: Front): void {
	const step = unit.spec.speed * game.rules.knobs.walkSpeed * TICK_SECONDS;
	const distance = Math.min(step, front.gap - STOP_GAP);

	unit.x += directionOf(unit.side) * distance;
	front.gap -= distance;
	front.enemyDistance -= distance;
}

/** Units shoot while they walk, but only a unit that stands still starts to hit. */
function nextState(game: Game, unit: Unit, front: Front, isWalking: boolean): UnitState {
	const { spec, state } = unit;
	const canAttack = !front.isPiled || game.rules.pilesFight;
	const isClose = canAttack && front.enemyDistance < spec.meleeReach;
	const isShot =
		canAttack && !isClose && spec.kind === "ranged" && front.enemyDistance < spec.rangedReach;

	if (isWalking) {
		if (isShot) return "walk_attack";
		return isClose && state !== "idle" ? state : "walk";
	}

	if (isClose) return spec.kind === "melee" ? "attack" : "melee_attack";
	return isShot ? "idle_attack" : "idle";
}

/** Melee beats range, range beats tank, tank beats melee. */
function counterFactor(game: Game, attacker: ClassIndex, defender: ClassIndex): number {
	return defender === (attacker + 1) % 3 ? game.rules.knobs.counterStrength : 1;
}

export function damageBase(game: Game, side: Side, damage: number): void {
	const { base } = game.players[side];
	base.health -= damage;
	if (base.health > 0 || game.winner !== null) return;

	game.winner = opponentOf(side);
	game.events.push({ type: "end", winner: game.winner });
}

type Attack = "melee" | "ranged";

/** The rules hold only the main attack; the blows of a ranged unit change in proportion. */
function attackDamage(game: Game, { side, key, spec, origin }: Unit, attack: Attack): number {
	const { damage } = game.rules.units[key];
	const isBlow = spec.kind === "ranged" && attack === "melee";
	const base = isBlow ? (spec.closeDamage * damage) / spec.damage : damage;

	const isComputer = game.mode === "computer" && side === 1 && origin !== "barbarian";
	const scaled = isComputer ? base * game.rules.computer.damage[game.difficulty] : base;

	return Math.max(0, scaled - randomBetween(game, 0, DAMAGE_VARIATION));
}

function damageUnit(game: Game, attacker: Unit, target: Unit, damage: number): void {
	const { classIndex, side } = attacker;
	const factor = counterFactor(game, classIndex, target.classIndex);
	if (factor > 1) game.events.push({ type: "counter", unit: target.id });

	const level = game.rules.hasSchool ? game.players[side].attackResearch[classIndex] : 0;
	target.health -= damage * factor * (1 + SCHOOL.researchBonus[classIndex] * level);
}

/** Applies the damage and sounds that belong to the current animation frame. */
function runFrameEvents(game: Game, unit: Unit, enemy: Unit | null): void {
	const { anim, spec, state } = unit;
	if (!anim.isNewFrame) return;

	for (const event of spec.frameEvents[state] ?? []) {
		if (event.anim && event.anim !== anim.name) continue;
		if (event.frame !== anim.frame) continue;

		if (event.kind === "sound") {
			game.events.push({ type: "sound", path: event.sound, x: unit.x });
			continue;
		}

		const damage = attackDamage(game, unit, event.attack);
		if (enemy) damageUnit(game, unit, enemy, damage);
		else damageBase(game, opponentOf(unit.side), damage);
	}
}

/** Walks, shoots or hits, depending on what is in front of the unit. */
function act(game: Game, unit: Unit): void {
	const front = frontOf(game, unit);
	const isWalking = front.gap > STOP_GAP + ROUNDING;
	if (isWalking) walk(game, unit, front);

	setState(unit, nextState(game, unit, front, isWalking));
	runFrameEvents(game, unit, front.enemy);
}

function rewardKill(game: Game, unit: Unit): void {
	const side = opponentOf(unit.side);
	const killer = game.players[side];
	const { attackReward, defenseReward } = game.rules.knobs;

	const reward = unit.spec.reward * game.rules.ageRewards[ageOf(unit.key)];
	const factor = isOwnHalf(side, unit.x) ? defenseReward : attackReward;
	const gold = Math.round(reward * factor);

	killer.gold += gold;
	killer.stats.goldEarned += gold;
	killer.stats.kills++;
	killer.xp += 2 * reward * factor;
	game.players[unit.side].xp += Math.round(reward / 2);
	if (reward <= 0) return;

	const x = unit.x + (unit.side === 1 ? 23 : -23);
	game.events.push({ type: "gold", side, x, y: GROUND_Y - 97, amount: gold });
}

/** Attack animations with two variants pick a new one after every loop. */
function pickAttackVariant(game: Game, unit: Unit): void {
	const attack = unit.spec.kind === "melee" ? "attack" : "melee_attack";
	if (unit.state !== attack || !unit.spec.hasAttackVariants) return;
	unit.anim = startAnimation(`${attack}_${randomInt(game, 1, 2)}`);
}

function tickCorpse(unit: Unit): void {
	animate(unit);
	unit.corpseTime -= TICK_SECONDS;
	if (unit.corpseTime <= 0) unit.gone = true;
}

function die(game: Game, unit: Unit): void {
	unit.dying = true;
	setState(unit, "die");

	const path = unit.spec.deathSound ?? `audio/sfx/die_0${randomInt(game, 1, 5)}.mp3`;
	game.events.push({ type: "sound", path, x: unit.x });
}

function animate(unit: Unit, onLoop?: () => void): void {
	advanceAnimation(unit.anim, unit.spec.anims[unit.anim.name], { onLoop });
}

export function tickUnit(game: Game, unit: Unit): void {
	if (unit.dying) {
		tickCorpse(unit);
		return;
	}

	act(game, unit);

	if (unit.health <= 0) {
		die(game, unit);
		// Barbarians give no reward and start their death animation one tick later.
		if (unit.origin === "barbarian") return;
		rewardKill(game, unit);
	}

	animate(unit, () => pickAttackVariant(game, unit));
}
