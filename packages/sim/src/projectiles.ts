import { advanceAnimation } from "./animation.ts";
import { Age, FLOOR_Y, GROUND_Y, TICK_SECONDS } from "./constants.ts";
import { mirrorX, unitBox } from "./field.ts";
import { manifest } from "./manifest.ts";
import { randomBetween, randomInt } from "./random.ts";
import type { Arrow, Bomb, Game, Lasers, Meteor, Plane, Projectile, Shell, Shrapnel, Unit } from "./state.ts";

const GRAVITY = 20;
const LASER_BEAMS = 20;

/** Spin is in degrees per second; rotation is in radians. */
function spinPerTick(spin: number): number {
	return (spin * TICK_SECONDS * Math.PI) / 180;
}

type FallingByKind = { shell: Shell; shrapnel: Shrapnel; bomb: Bomb; meteor: Meteor; arrow: Arrow };

type Behavior<P> = {
	readonly move: (projectile: P) => void;
	/** Hits a unit, or the ground when `unit` is null. */
	readonly impact: (game: Game, projectile: P, unit: Unit | null) => void;
	/** Whether it can hit something now; always when absent. */
	readonly canHit?: (projectile: P) => boolean;
	readonly hitboxOffsetY?: number;
};

function tickPlane(game: Game, plane: Plane): void {
	plane.x += plane.vx * TICK_SECONDS;
	advanceAnimation(plane.anim, manifest.effects.plane);
	const progress = mirrorX(plane.side, plane.x);
	if (progress > 2400) {
		plane.gone = true;
		return;
	}
	if (progress > 1500) plane.nextBomb = "done";
	else if (progress > 200 && plane.nextBomb === null) plane.nextBomb = 0.5;
	if (typeof plane.nextBomb !== "number") return;
	plane.nextBomb -= TICK_SECONDS;
	if (plane.nextBomb > 0) return;
	plane.nextBomb = 0.5;
	game.projectiles.push({
		kind: "bomb",
		side: plane.side,
		x: plane.x,
		y: plane.y + 16,
		dy: 1,
		damage: 500,
		timeLeft: 5,
		width: 60,
		height: 20,
		rotation: 0,
		spin: randomBetween(game, -100, 100),
		gone: false,
	});
}

function tickLasers(game: Game, lasers: Lasers): void {
	lasers.nextBeam -= TICK_SECONDS;
	if (lasers.nextBeam > 0) return;
	lasers.nextBeam = 0.1;
	if (lasers.fired === LASER_BEAMS) {
		lasers.gone = true;
		return;
	}
	lasers.fired++;
	const x = mirrorX(lasers.side, 250 + 64 * lasers.fired);
	for (const unit of game.units) {
		if (unit.side === lasers.side || unit.dying) continue;
		const { left, right, top, bottom } = unitBox(unit);
		if (right > x - 24 && left < x + 24 && bottom > GROUND_Y - 88 && top < GROUND_Y) {
			unit.health -= 600 * game.rules.specialDamage[Age.Future];
		}
	}
	game.events.push({ type: "laser", x, side: lasers.side });
}

function impactShell(game: Game, shell: Shell, unit: Unit | null): void {
	const { x, y } = shell;
	shell.gone = true;
	if (shell.shrapnelImage) {
		for (let i = 0; i < 3; i++) {
			game.projectiles.push({
				kind: "shrapnel",
				side: shell.side,
				x,
				y,
				dx: randomBetween(game, -10, 10),
				dy: randomBetween(game, -30, -20),
				damage: 10,
				timeLeft: 5,
				width: 8,
				height: 8,
				image: shell.shrapnelImage,
				explodes: shell.explodes,
				rotation: 0,
				gone: false,
			});
		}
	}
	if (unit) unit.health -= shell.damage;
	if (!shell.explodes) return;
	if (unit) {
		game.events.push({ type: "explosion", x, y: y - 32, scale: 0.25, quiet: false });
		return;
	}
	game.events.push({ type: "explosion", x, y: y - 48 + randomInt(game, 0, 32), scale: 0.25, quiet: false });
	game.events.push({ type: "fire", x, y: y - 32 + randomInt(game, 0, 32), scale: 0.125 });
}

function impactShrapnel(game: Game, shrapnel: Shrapnel, unit: Unit | null): void {
	const { x, y } = shrapnel;
	shrapnel.gone = true;
	if (unit) unit.health -= shrapnel.damage;
	if (!shrapnel.explodes) return;
	if (unit) {
		game.events.push({ type: "explosion", x, y: y - 32, scale: 0.125, quiet: true });
		return;
	}
	game.events.push({ type: "explosion", x, y: y - 48 + randomInt(game, 0, 32), scale: 0.125, quiet: true });
	game.events.push({ type: "fire", x, y: y - 32 + randomInt(game, 0, 32), scale: 0.06 });
}

const BEHAVIORS: { readonly [K in keyof FallingByKind]: Behavior<FallingByKind[K]> } = {
	shell: {
		move(shell) {
			shell.x += shell.vx * TICK_SECONDS;
			shell.y += shell.vy * TICK_SECONDS;
			if (shell.spin) shell.rotation += spinPerTick(shell.spin);
		},
		impact: impactShell,
	},
	shrapnel: {
		move(shrapnel) {
			shrapnel.x += shrapnel.dx * 10 * TICK_SECONDS;
			shrapnel.y += shrapnel.dy * 10 * TICK_SECONDS;
			shrapnel.dy += GRAVITY * TICK_SECONDS;
		},
		canHit: (shrapnel) => shrapnel.dy > 0,
		impact: impactShrapnel,
	},
	bomb: {
		move(bomb) {
			bomb.y += bomb.dy * 10 * TICK_SECONDS;
			bomb.dy += GRAVITY * TICK_SECONDS;
			bomb.rotation += spinPerTick(bomb.spin);
		},
		impact(game, bomb, unit) {
			if (unit) unit.health -= bomb.damage * game.rules.specialDamage[Age.Military];
			game.events.push({ type: "explosion", x: bomb.x, y: bomb.y - 64, scale: 0.5, quiet: false });
			bomb.gone = true;
		},
	},
	meteor: {
		move(meteor) {
			if (meteor.spent) return;
			meteor.x += meteor.vx * TICK_SECONDS;
			meteor.y += meteor.vy * TICK_SECONDS;
			advanceAnimation(meteor.anim, manifest.effects.caveSp);
		},
		canHit: (meteor) => !meteor.spent,
		impact(game, meteor, unit) {
			if (unit) unit.health -= meteor.damage * game.rules.specialDamage[Age.Cave];
			// Spent meteors linger so their smoke trail can fade.
			meteor.spent = true;
			meteor.timeLeft = 3;
		},
	},
	arrow: {
		move(arrow) {
			arrow.x += arrow.vx * TICK_SECONDS;
			arrow.y += arrow.vy * TICK_SECONDS;
			advanceAnimation(arrow.anim, manifest.effects.arrowSp);
		},
		hitboxOffsetY: -10,
		impact(game, arrow, unit) {
			if (unit) unit.health -= arrow.damage * game.rules.specialDamage[Age.Knight];
			arrow.gone = true;
		},
	},
};

/** `kind` is separate so TypeScript can tie the projectile to the behavior of its own kind. */
function tickFalling<K extends keyof FallingByKind>(game: Game, kind: K, projectile: FallingByKind[K]): void {
	const { move, impact, canHit, hitboxOffsetY = 0 } = BEHAVIORS[kind];
	projectile.timeLeft -= TICK_SECONDS;
	if (projectile.timeLeft <= 0) {
		projectile.gone = true;
		return;
	}
	move(projectile);
	if (canHit && !canHit(projectile)) return;
	const centerY = projectile.y + hitboxOffsetY;
	const left = projectile.x - projectile.width / 2;
	const right = projectile.x + projectile.width / 2;
	const top = centerY - projectile.height / 2;
	const bottom = centerY + projectile.height / 2;
	for (const unit of game.units) {
		if (unit.side === projectile.side || unit.dying) continue;
		const box = unitBox(unit);
		if (right > box.left && left < box.right && bottom > box.top && top < box.bottom) {
			impact(game, projectile, unit);
			return;
		}
	}
	if (bottom >= FLOOR_Y) impact(game, projectile, null);
}

export function tickProjectile(game: Game, projectile: Projectile): void {
	if (projectile.kind === "plane") tickPlane(game, projectile);
	else if (projectile.kind === "lasers") tickLasers(game, projectile);
	else tickFalling(game, projectile.kind, projectile);
}
