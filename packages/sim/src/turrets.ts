import { advanceAnimation, startAnimation } from "./animation.ts";
import { BASE_X, BASE_Y, GROUND_Y, type Side, SLOT_OFFSETS, type TurretKey } from "./constants.ts";
import { directionOf, unitBox } from "./field.ts";
import { manifest } from "./manifest.ts";
import { randomBetween } from "./random.ts";
import type { Game, Turret, Unit } from "./state.ts";

export function slotPosition(side: Side, slot: number): { x: number; y: number } {
	const offset = SLOT_OFFSETS[slot];
	if (!offset) throw new RangeError(`No turret slot ${slot}`);
	return { x: BASE_X[side] + directionOf(side) * offset[0], y: BASE_Y + offset[1] };
}

type Placement = { readonly side: Side; readonly slot: number; readonly key: TurretKey };

export function placeTurret(game: Game, { side, slot, key }: Placement): void {
	const { base } = game.players[side];
	base.turrets[slot] = {
		key,
		side,
		...slotPosition(side, slot),
		anim: startAnimation("idle"),
		rotation: 0,
		targets: [],
		inRange: new Set(),
		lastSoundTick: Number.NEGATIVE_INFINITY,
	};

	base.slots[slot] = 1;
}

function reaches(turret: Turret, unit: Unit): boolean {
	const { left, right, top, bottom } = unitBox(unit);
	const { range } = manifest.turrets[turret.key];
	if (range.kind === "circle") {
		const nearestX = Math.max(left, Math.min(turret.x, right));
		const nearestY = Math.max(top, Math.min(turret.y, bottom));
		return (nearestX - turret.x) ** 2 + (nearestY - turret.y) ** 2 <= range.radius * range.radius;
	}

	const centerX = turret.x + directionOf(turret.side) * range.x;
	const centerY = turret.y + range.y;

	return (
		right > centerX - range.width / 2 &&
		left < centerX + range.width / 2 &&
		bottom > centerY - range.height / 2 &&
		top < centerY + range.height / 2
	);
}

/** Keeps targets in the order in which they entered the range. */
function updateTargets(game: Game, turret: Turret): void {
	for (const unit of game.units) {
		if (unit.side === turret.side || unit.origin === "barbarian") continue;
		if (unit.dying || !reaches(turret, unit)) {
			turret.inRange.delete(unit.id);
			continue;
		}

		if (turret.inRange.has(unit.id)) continue;

		turret.inRange.add(unit.id);
		turret.targets.push(unit);
	}
}

type Aim = { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number };

/** The muzzle of a turret and the way from there to its target. */
function aimAt(turret: Turret, target: Unit): Aim {
	const { muzzle } = manifest.turrets[turret.key];
	const x = turret.x + directionOf(turret.side) * muzzle[0];
	const y = turret.y + muzzle[1];

	return { x, y, dx: target.x - x, dy: GROUND_Y + target.spec.collider.offsetY - y };
}

function fire(game: Game, turret: Turret, { x, y, dx, dy }: Aim): void {
	const spec = manifest.turrets[turret.key];
	const distance = Math.hypot(dx, dy) || 1;

	game.projectiles.push({
		kind: "shell",
		side: turret.side,
		x,
		y,
		vx: (dx / distance) * spec.projectileSpeed,
		vy: (dy / distance) * spec.projectileSpeed,
		damage: game.rules.turrets[turret.key].damage,
		image: spec.projectileImage,
		rotation: turret.rotation,
		spin: spec.spinsProjectile ? randomBetween(game, -100, 100) : 0,
		shrapnelImage: spec.releasesShrapnel ? spec.shrapnelImage : null,
		explodes: spec.explodes,
		timeLeft: 3,
		width: 16,
		height: 16,
		gone: false,
	});
}

/** A frame lasts several ticks, so the sound plays only on the first one. */
function playShotSound(game: Game, turret: Turret): void {
	const { sound, repeatsSound } = manifest.turrets[turret.key];
	const playedLastTick = turret.lastSoundTick === game.tick - 1;

	if (!playedLastTick && sound) game.events.push({ type: "sound", path: sound, x: turret.x });
	if (!playedLastTick || repeatsSound) turret.lastSoundTick = game.tick;
}

function engage(game: Game, turret: Turret, target: Unit): void {
	const { aims, fireFrames, soundFrames } = manifest.turrets[turret.key];
	const aim = aimAt(turret, target);

	if (turret.anim.name === "idle") turret.anim = startAnimation("attack");
	if (aims) turret.rotation = Math.atan2(aim.dy, aim.dx * directionOf(turret.side));

	const { frame } = turret.anim;
	if (fireFrames.includes(frame)) fire(game, turret, aim);
	else if (soundFrames.includes(frame)) playShotSound(game, turret);
}

export function tickTurret(game: Game, turret: Turret): void {
	updateTargets(game, turret);

	const [target] = turret.targets;
	if (!target) {
		if (turret.anim.name !== "idle") turret.anim = startAnimation("idle");
	} else if (target.dying || target.gone) {
		turret.targets.shift();
	} else {
		engage(game, turret, target);
	}

	const { anims } = manifest.turrets[turret.key];
	advanceAnimation(turret.anim, turret.anim.name === "attack" ? anims.attack : anims.idle);
}
