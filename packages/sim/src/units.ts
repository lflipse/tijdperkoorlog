import { advanceAnimation, startAnimation } from "./animation.ts";
import {
	BASE_HALF_WIDTH,
	BASE_HEIGHT,
	BASE_X,
	BASE_Y,
	type ClassIndex,
	DIFFICULTY_HEALTH,
	GROUND_Y,
	opponentOf,
	SCHOOL,
	type Side,
	TICK_SECONDS,
	type UnitKey,
	type UnitState,
} from "./constants.ts";
import { directionOf, isOwnHalf, unitBox } from "./field.ts";
import { ageOf, classOf } from "./keys.ts";
import { manifest, type Reach, type UnitSpec } from "./manifest.ts";
import { randomInt } from "./random.ts";
import type { Game, Unit, UnitOrigin } from "./state.ts";

type SpawnOptions = { readonly side: Side; readonly key: UnitKey; readonly x: number; readonly origin?: UnitOrigin };

export function spawnUnit(game: Game, { side, key, x, origin }: SpawnOptions): Unit {
	const classIndex = classOf(key);
	let health = game.rules.units[key].health;
	if (origin !== "barbarian") {
		if (game.mode === "computer" && side === 1) health *= DIFFICULTY_HEALTH[game.difficulty];
		if (game.rules.hasSchool) {
			const bonus = SCHOOL.researchBonus[classIndex] * game.players[side].defenseResearch[classIndex];
			health = Math.round(health * (1 + bonus));
		}
	}
	const unit: Unit = {
		id: game.nextUnitId++,
		side,
		key,
		classIndex,
		spec: manifest.units[key],
		origin: origin ?? null,
		x,
		health,
		maxHealth: health,
		state: "walk",
		anim: startAnimation("walk"),
		dying: false,
		corpseTime: null,
		gone: false,
		lastSound: null,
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

function isStanding(unit: Unit): boolean {
	return unit.spec.kind === "melee"
		? unit.state === "idle" || unit.state === "attack"
		: unit.state === "idle" || unit.state === "idle_attack" || unit.state === "melee_attack";
}

function isWalking(unit: Unit): boolean {
	return unit.state === "walk" || unit.state === "walk_attack";
}

type Hit =
	| { readonly kind: "enemy"; readonly unit: Unit }
	| { readonly kind: "friend"; readonly unit: Unit; readonly isOverlapping: boolean }
	| { readonly kind: "base"; readonly side: Side };

/** Space between a unit and the one ahead of it; negative when they overlap. */
function gapTo(unit: Unit, ahead: Unit): number {
	return Math.abs(ahead.x - unit.x) - (unit.spec.collider.width + ahead.spec.collider.width) / 2;
}

/**
 * Units may overlap at the door of their base. The last one waits there until the others have left. It does not
 * attack meanwhile, because a pile of ranged units would make a base impossible to take.
 */
function overlappingFriend(game: Game, unit: Unit): Unit | undefined {
	const direction = directionOf(unit.side);
	return game.units.find((other) => {
		if (other === unit || other.dying || other.side !== unit.side) return false;
		const lead = (other.x - unit.x) * direction;
		const isAhead = lead > 0 || (lead === 0 && other.id < unit.id);
		return isAhead && gapTo(unit, other) < -0.01;
	});
}

/** Finds the nearest unit or enemy base in front of a unit. */
function castRay(game: Game, unit: Unit, reach: Reach, ignoreFriends = false): Hit | null {
	const friend = ignoreFriends ? undefined : overlappingFriend(game, unit);
	if (friend) return { kind: "friend", unit: friend, isOverlapping: true };
	const direction = directionOf(unit.side);
	const originX = unit.x;
	const originY = GROUND_Y + reach.offsetY;
	const endX = originX + direction * reach.length;
	const low = Math.min(originX, endX);
	const high = Math.max(originX, endX);
	let nearest: Hit | null = null;
	let nearestDistance = 1e9;
	const consider = (left: number, right: number, hit: Hit) => {
		if (originX >= left && originX <= right) return;
		if (right < low || left > high) return;
		const distance = direction > 0 ? left - originX : originX - right;
		if (distance >= nearestDistance) return;
		nearestDistance = distance;
		nearest = hit;
	};
	for (const other of game.units) {
		if (other === unit || other.dying) continue;
		if (ignoreFriends && other.side === unit.side) continue;
		const box = unitBox(other);
		if (originY < box.top || originY > box.bottom) continue;
		const isFriend = other.side === unit.side;
		const hit: Hit = isFriend ? { kind: "friend", unit: other, isOverlapping: false } : { kind: "enemy", unit: other };
		consider(box.left, box.right, hit);
	}
	const enemy = opponentOf(unit.side);
	if (originY >= BASE_Y - BASE_HEIGHT && originY <= BASE_Y) {
		consider(BASE_X[enemy] - BASE_HALF_WIDTH, BASE_X[enemy] + BASE_HALF_WIDTH, { kind: "base", side: enemy });
	}
	return nearest;
}

function walk(game: Game, unit: Unit): void {
	if (overlappingFriend(game, unit)) return;
	const direction = directionOf(unit.side);
	let distance = unit.spec.speed * game.rules.knobs.walkSpeed * TICK_SECONDS;
	for (const other of game.units) {
		if (other === unit || other.dying) continue;
		if ((other.x - unit.x) * direction <= 0) continue;
		const gap = gapTo(unit, other);
		if (gap < -0.01) continue;
		if (gap < distance) distance = Math.max(0, gap);
	}
	unit.x += direction * distance;
}

/** Melee beats range, range beats tank, tank beats melee. */
function counterFactor(game: Game, attacker: ClassIndex, defender: ClassIndex): number {
	return defender === (attacker + 1) % 3 ? game.rules.knobs.counterStrength : 1;
}

function strike(game: Game, attacker: Unit, hit: Hit | null): void {
	if (!hit || hit.kind === "friend") return;
	let damage = game.rules.units[attacker.key].damage;
	if (hit.kind === "base") {
		const { base } = game.players[hit.side];
		base.health -= damage;
		if (base.health <= 0 && game.winner === null) {
			game.winner = opponentOf(hit.side);
			game.events.push({ type: "end", winner: game.winner });
		}
		return;
	}
	const factor = counterFactor(game, attacker.classIndex, hit.unit.classIndex);
	damage *= factor;
	// A hit lasts as long as its animation frame; only the first tick of it is reported.
	if (factor > 1 && attacker.anim.time < TICK_SECONDS) {
		game.events.push({ type: "counter", side: attacker.side, unit: hit.unit.id, x: hit.unit.x, factor });
	}
	if (game.rules.hasSchool) {
		const level = game.players[attacker.side].attackResearch[attacker.classIndex];
		damage *= 1 + SCHOOL.researchBonus[attacker.classIndex] * level;
	}
	hit.unit.health -= damage;
}

type Targets = { readonly melee: Hit | null; readonly ranged: Hit | null };

/** Applies the damage and sounds that belong to the current animation frame. */
function runFrameEvents(game: Game, unit: Unit, targets: Targets): void {
	for (const event of unit.spec.frameEvents[unit.state] ?? []) {
		if (event.anim && event.anim !== unit.anim.name) continue;
		if (unit.anim.frame !== event.frame) continue;
		if (event.kind === "damage") {
			strike(game, unit, targets[event.target]);
			continue;
		}
		const isRepeat = unit.lastSound?.tick === game.tick - 1 && unit.lastSound.frame === event.frame;
		if (!isRepeat) game.events.push({ type: "sound", path: event.sound, x: unit.x });
		unit.lastSound = { tick: game.tick, frame: event.frame };
	}
}

function thinkMelee(game: Game, unit: Unit): void {
	const hit = castRay(game, unit, unit.spec.meleeReach);
	if (unit.state === "walk") {
		if (!hit) walk(game, unit);
		else if (hit.kind !== "friend") setState(unit, "attack");
		else if (hit.isOverlapping || isStanding(hit.unit)) setState(unit, "idle");
	} else if (unit.state === "attack") {
		if (!hit) setState(unit, "walk");
		else runFrameEvents(game, unit, { melee: hit, ranged: hit });
	} else if (unit.state === "idle") {
		if (!hit) setState(unit, "walk");
	}
}

function thinkRanged(game: Game, unit: Unit, rangedReach: Reach): void {
	const startState = unit.state;
	if (startState === "walk" || startState === "walk_attack") walk(game, unit);
	// Nothing below moves a unit, so one pair of rays serves the whole tick.
	const melee = castRay(game, unit, unit.spec.meleeReach);
	const ranged = castRay(game, unit, rangedReach, true);
	const attackIfUnchanged = () => {
		if (unit.state === startState) runFrameEvents(game, unit, { melee, ranged });
	};
	switch (startState) {
		case "idle":
			if (!melee) setState(unit, "walk");
			else if (melee.kind === "friend" && !melee.isOverlapping && ranged) setState(unit, "idle_attack");
			return;
		case "idle_attack":
			if (!ranged) setState(unit, "walk");
			if (!melee) setState(unit, "walk_attack");
			attackIfUnchanged();
			return;
		case "melee_attack":
			if (!melee) setState(unit, ranged ? "walk_attack" : "walk");
			attackIfUnchanged();
			return;
		case "walk":
			if (ranged && (!melee || (melee.kind === "friend" && isWalking(melee.unit)))) setState(unit, "walk_attack");
			if (melee) blockByMelee(unit, melee, "idle");
			return;
		case "walk_attack":
			if (!ranged) setState(unit, "walk");
			if (melee) blockByMelee(unit, melee, "idle_attack");
			attackIfUnchanged();
			return;
		default:
			return;
	}
}

function blockByMelee(unit: Unit, melee: Hit, behindFriend: UnitState): void {
	if (melee.kind !== "friend") setState(unit, "melee_attack");
	else if (melee.isOverlapping) setState(unit, "idle");
	else if (isStanding(melee.unit)) setState(unit, behindFriend);
}

function rewardKill(game: Game, unit: Unit): void {
	const killer = opponentOf(unit.side);
	const { attackReward, defenseReward } = game.rules.knobs;
	const reward = unit.spec.reward * game.rules.ageRewards[ageOf(unit.key)];
	const factor = isOwnHalf(killer, unit.x) ? defenseReward : attackReward;
	const gold = Math.round(reward * factor);
	game.players[killer].gold += gold;
	game.players[killer].stats.goldEarned += gold;
	game.players[killer].stats.kills++;
	game.players[killer].xp += 2 * reward * factor;
	game.players[unit.side].xp += Math.floor(reward / 2);
	if (reward <= 0) return;
	const x = unit.x + (unit.side === 1 ? 23 : -23);
	game.events.push({ type: "gold", side: killer, x, y: GROUND_Y - 97, amount: gold });
}

/** Attack animations with two variants pick a new one after every loop. */
function pickAttackVariant(game: Game, unit: Unit): void {
	const attack = unit.spec.kind === "melee" ? "attack" : "melee_attack";
	if (unit.state !== attack || !unit.spec.hasAttackVariants) return;
	unit.anim = startAnimation(`${attack}_${randomInt(game, 1, 2)}`);
}

export function tickUnit(game: Game, unit: Unit): void {
	const startCorpseTimer = () => {
		unit.corpseTime = 1;
	};
	if (unit.dying) {
		if (unit.corpseTime === null) {
			advanceAnimation(unit.anim, unit.spec.anims[unit.anim.name], { onFinish: startCorpseTimer });
			return;
		}
		unit.corpseTime -= TICK_SECONDS;
		if (unit.corpseTime <= 0) unit.gone = true;
		return;
	}
	if (unit.spec.kind === "melee") thinkMelee(game, unit);
	else thinkRanged(game, unit, unit.spec.rangedReach);
	if (unit.health <= 0) {
		unit.dying = true;
		setState(unit, "die");
		const path = unit.spec.deathSound ?? `audio/sfx/die_0${randomInt(game, 1, 5)}.mp3`;
		game.events.push({ type: "sound", path, x: unit.x });
		if (unit.origin === "barbarian") return;
		rewardKill(game, unit);
	}
	advanceAnimation(unit.anim, unit.spec.anims[unit.anim.name], {
		onLoop: () => pickAttackVariant(game, unit),
		onFinish: startCorpseTimer,
	});
}
