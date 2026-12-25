import { advanceAnimation } from "./animation.ts";
import { FLOOR_Y, GROUND_Y, TICK_SECONDS } from "./constants.ts";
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

type Falling = Shell | Shrapnel | Bomb | Meteor | Arrow;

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
			unit.health -= 600 * game.rules.specialDamage[4];
		}
	}
	game.events.push({ type: "laser", x, side: lasers.side });
}

function moveFalling(projectile: Falling): void {
	switch (projectile.kind) {
		case "shrapnel":
			projectile.x += projectile.dx * 10 * TICK_SECONDS;
			projectile.y += projectile.dy * 10 * TICK_SECONDS;
			projectile.dy += GRAVITY * TICK_SECONDS;
			return;
		case "bomb":
			projectile.y += projectile.dy * 10 * TICK_SECONDS;
			projectile.dy += GRAVITY * TICK_SECONDS;
			projectile.rotation += spinPerTick(projectile.spin);
			return;
		case "shell":
			projectile.x += projectile.vx * TICK_SECONDS;
			projectile.y += projectile.vy * TICK_SECONDS;
			if (projectile.spin) projectile.rotation += spinPerTick(projectile.spin);
			return;
		case "meteor":
		case "arrow":
			projectile.x += projectile.vx * TICK_SECONDS;
			projectile.y += projectile.vy * TICK_SECONDS;
			advanceAnimation(projectile.anim, manifest.effects[projectile.kind === "meteor" ? "caveSp" : "arrowSp"]);
			return;
		default:
			projectile satisfies never;
	}
}

function impactShell(game: Game, shell: Shell, unit: Unit | null): void {
	const { x, y } = shell;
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
	if (unit) unit.health -= shrapnel.damage;
	if (!shrapnel.explodes) return;
	if (unit) {
		game.events.push({ type: "explosion", x, y: y - 32, scale: 0.125, quiet: true });
		return;
	}
	game.events.push({ type: "explosion", x, y: y - 48 + randomInt(game, 0, 32), scale: 0.125, quiet: true });
	game.events.push({ type: "fire", x, y: y - 32 + randomInt(game, 0, 32), scale: 0.06 });
}

function impact(game: Game, projectile: Falling, unit: Unit | null): void {
	const { specialDamage } = game.rules;
	switch (projectile.kind) {
		case "meteor":
			// Spent meteors linger so their smoke trail can fade.
			if (unit) unit.health -= projectile.damage * specialDamage[0];
			projectile.spent = true;
			projectile.timeLeft = 3;
			return;
		case "arrow":
			if (unit) unit.health -= projectile.damage * specialDamage[1];
			break;
		case "bomb":
			if (unit) unit.health -= projectile.damage * specialDamage[3];
			game.events.push({ type: "explosion", x: projectile.x, y: projectile.y - 64, scale: 0.5, quiet: false });
			break;
		case "shrapnel":
			impactShrapnel(game, projectile, unit);
			break;
		case "shell":
			impactShell(game, projectile, unit);
			break;
		default:
			projectile satisfies never;
	}
	projectile.gone = true;
}

function tickFalling(game: Game, projectile: Falling): void {
	projectile.timeLeft -= TICK_SECONDS;
	if (projectile.timeLeft <= 0) {
		projectile.gone = true;
		return;
	}
	if (projectile.kind === "meteor" && projectile.spent) return;
	moveFalling(projectile);
	if (projectile.kind === "shrapnel" && projectile.dy <= 0) return;
	const centerY = projectile.kind === "arrow" ? projectile.y - 10 : projectile.y;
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
	else tickFalling(game, projectile);
}
