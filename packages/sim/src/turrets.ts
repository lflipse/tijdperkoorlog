import { advanceAnimation, ROUNDING_SECONDS, startAnimation } from "./animation.ts";
import {
	BASE_X,
	BASE_Y,
	GROUND_Y,
	type Side,
	SLOT_OFFSETS,
	TICK_SECONDS,
	type TurretKey,
} from "./constants.ts";
import { directionOf } from "./field.ts";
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
		reload: 0,
		target: null,
		nextLook: 0,
	};

	base.slots[slot] = 1;
}

/** Aims high at a unit, because most projectiles fall a little on their way. */
const AIM_HEIGHT = 1 / 1.3;
/** Seconds between two searches for a target, as in the Flash game. It also saves time. */
const LOOK_INTERVAL = 0.25;

function nearestEnemy(game: Game, turret: Turret): Unit | null {
	let nearest: Unit | null = null;
	let nearestDistance = manifest.turrets[turret.key].range;

	for (const unit of game.units) {
		if (unit.side === turret.side || unit.origin === "barbarian" || unit.dying) continue;

		const distance = Math.hypot(unit.x - turret.x, GROUND_Y - turret.y);
		if (distance >= nearestDistance) continue;

		nearestDistance = distance;
		nearest = unit;
	}

	return nearest;
}

function look(game: Game, turret: Turret): void {
	turret.nextLook -= TICK_SECONDS;
	if (turret.nextLook > 0) return;

	turret.nextLook += LOOK_INTERVAL;
	turret.target = nearestEnemy(game, turret);
}

type Aim = { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number };

/** The muzzle of a turret and the direction of its shots. */
function aimAt(turret: Turret, target: Unit): Aim {
	const { muzzle, pours } = manifest.turrets[turret.key];
	const x = turret.x + directionOf(turret.side) * muzzle[0];
	const y = turret.y + muzzle[1];
	if (pours) return { x, y, dx: 0, dy: 1 };

	const targetY = GROUND_Y - target.spec.collider.height * AIM_HEIGHT;
	const distance = Math.hypot(target.x - x, targetY - y) || 1;
	return { x, y, dx: (target.x - x) / distance, dy: (targetY - y) / distance };
}

function fire(game: Game, turret: Turret, { x, y, dx, dy }: Aim): void {
	const { projectile, projectileImage, spinsProjectile } = manifest.turrets[turret.key];

	game.projectiles.push({
		kind: "shell",
		key: turret.key,
		side: turret.side,
		x,
		y,
		vx: dx * projectile.speed,
		vy: dy * projectile.speed,
		damage: game.rules.turrets[turret.key].damage,
		image: projectileImage,
		rotation: turret.rotation,
		spin: spinsProjectile ? randomBetween(game, -100, 100) : 0,
		timeLeft: 3,
		width: 16,
		height: 16,
		gone: false,
	});
}

/** Counts down to the next attack, which is skipped while the previous one still plays. */
function reload(turret: Turret): void {
	turret.reload += TICK_SECONDS;
	if (turret.reload + ROUNDING_SECONDS < manifest.turrets[turret.key].reloadSeconds) return;

	turret.reload = 0;
	if (turret.anim.name === "idle") turret.anim = startAnimation("attack");
}

function engage(game: Game, turret: Turret, target: Unit): void {
	const { aims, fireFrames, soundFrames, sound } = manifest.turrets[turret.key];
	const aim = aimAt(turret, target);
	if (aims) turret.rotation = Math.atan2(aim.dy, aim.dx * directionOf(turret.side));

	reload(turret);

	const { name, frame, isNewFrame } = turret.anim;
	if (name !== "attack" || !isNewFrame) return;

	if (fireFrames.includes(frame)) fire(game, turret, aim);
	if (sound && soundFrames.includes(frame)) {
		game.events.push({ type: "sound", path: sound, x: turret.x });
	}
}

function animate(turret: Turret): void {
	if (turret.anim.name === "idle") return;

	advanceAnimation(turret.anim, manifest.turrets[turret.key].anims.attack, {
		onLoop() {
			turret.anim = startAnimation("idle");
		},
	});
}

export function tickTurret(game: Game, turret: Turret): void {
	animate(turret);

	look(game, turret);
	if (turret.target) engage(game, turret, turret.target);
}
