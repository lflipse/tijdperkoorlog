import { advanceAnimation } from "./animation.ts";
import { Age, FLOOR_Y, opponentOf, TICK_SECONDS, type TurretKey } from "./constants.ts";
import { type Box, baseBox, mirrorX, unitBox } from "./field.ts";
import { manifest } from "./manifest.ts";
import { randomBetween, randomInt } from "./random.ts";
import { BOMB_INTERVAL, tickVolley } from "./specials.ts";
import type {
	Arrow,
	Bomb,
	Game,
	Meteor,
	Plane,
	Projectile,
	Shell,
	Shrapnel,
	Unit,
} from "./state.ts";
import { damageBase } from "./units.ts";

const SHRAPNEL_PIECES = 3;
/** The Explosives Cannon throws one more when it misses. */
const EXTRA_PIECE_ON_GROUND: TurretKey = "medival_3";
const SHRAPNEL_SPEED = 628;
const BOMB_DAMAGE = 400;
/** A plane drops its bombs until here and disappears later, seen from its own side. */
const LAST_BOMB_X = 1523;
const PLANE_END_X = 2400;

/** Downward acceleration of everything that is not shot from a turret, in pixels per second squared. */
const GRAVITY = { shrapnel: 718, bomb: 600, strike: 180 } as const;
/** The part of its forward speed that a bomb keeps after a second. */
const BOMB_DRAG = 0.45;

/** Spin is in degrees per second; rotation is in radians. */
function spinPerTick(spin: number): number {
	return (spin * TICK_SECONDS * Math.PI) / 180;
}

function moveFalling(
	body: { x: number; y: number; vx: number; vy: number },
	gravity: number,
): void {
	body.x += body.vx * TICK_SECONDS;
	body.y += body.vy * TICK_SECONDS;
	body.vy += gravity * TICK_SECONDS;
}

type FallingByKind = { shell: Shell; shrapnel: Shrapnel; bomb: Bomb; meteor: Meteor; arrow: Arrow };

type Behavior<P> = {
	readonly move: (projectile: P) => void;
	/** Hits a unit, or the ground or a base when `unit` is null. */
	readonly impact: (game: Game, projectile: P, unit: Unit | null) => void;
	/** Whether it can hit something now; always when absent. */
	readonly canHit?: (projectile: P) => boolean;
};

function dropBomb(game: Game, plane: Plane): void {
	game.projectiles.push({
		kind: "bomb",
		side: plane.side,
		x: plane.x,
		y: plane.y + 16,
		vx: plane.vx,
		vy: 80,
		damage: BOMB_DAMAGE,
		timeLeft: 5,
		width: 2,
		height: 2,
		rotation: 0,
		spin: randomBetween(game, -100, 100),
		gone: false,
	});
}

function tickPlane(game: Game, plane: Plane): void {
	plane.x += plane.vx * TICK_SECONDS;
	advanceAnimation(plane.anim, manifest.effects.plane);

	const progress = mirrorX(plane.side, plane.x);
	plane.gone = progress > PLANE_END_X;
	if (progress > LAST_BOMB_X) return;

	plane.nextBomb -= TICK_SECONDS;
	if (plane.nextBomb > 0) return;

	plane.nextBomb += BOMB_INTERVAL;
	dropBomb(game, plane);
}

function isOnGround({ y, height }: Pick<Shell, "y" | "height">): boolean {
	return y + height / 2 >= FLOOR_Y;
}

/** Pieces fly up and only hit on their way down. */
function releaseShrapnel(game: Game, shell: Shell, damage: number, pieces: number): void {
	const image = manifest.turrets[shell.key].shrapnelImage;
	for (let i = 0; i < pieces; i++) {
		const angle = (randomBetween(game, -120, -60) * Math.PI) / 180;
		game.projectiles.push({
			kind: "shrapnel",
			side: shell.side,
			x: shell.x,
			y: shell.y,
			vx: Math.cos(angle) * SHRAPNEL_SPEED,
			vy: Math.sin(angle) * SHRAPNEL_SPEED,
			damage,
			timeLeft: 5,
			width: 8,
			height: 8,
			image,
			rotation: 0,
			gone: false,
		});
	}
}

type Blast = { readonly explosion: number; readonly fire: number; readonly quiet: boolean };

const SHELL_BLAST: Blast = { explosion: 0.25, fire: 0.125, quiet: false };
const SHRAPNEL_BLAST: Blast = { explosion: 0.125, fire: 0.06, quiet: true };

/** On the ground a blast is spread a little and leaves a fire. */
function explode(game: Game, { x, y }: Shell | Shrapnel, blast: Blast, isOnUnit: boolean): void {
	const { explosion, fire, quiet } = blast;
	if (isOnUnit) {
		game.events.push({ type: "explosion", x, y: y - 32, scale: explosion, quiet });
		return;
	}

	const explosionY = y - 48 + randomInt(game, 0, 32);
	const fireY = y - 32 + randomInt(game, 0, 32);
	game.events.push({ type: "explosion", x, y: explosionY, scale: explosion, quiet });
	game.events.push({ type: "fire", x, y: fireY, scale: fire });
}

function impactShell(game: Game, shell: Shell, unit: Unit | null): void {
	const { shrapnelDamage, explodes } = manifest.turrets[shell.key];
	if (shrapnelDamage !== null) {
		const hasExtraPiece = shell.key === EXTRA_PIECE_ON_GROUND && !unit && isOnGround(shell);
		const pieces = hasExtraPiece ? SHRAPNEL_PIECES + 1 : SHRAPNEL_PIECES;
		releaseShrapnel(game, shell, shrapnelDamage, pieces);
	}

	if (unit) unit.health -= shell.damage;
	if (explodes) explode(game, shell, SHELL_BLAST, unit !== null);
	shell.gone = true;
}

function impactShrapnel(game: Game, shrapnel: Shrapnel, unit: Unit | null): void {
	if (unit) unit.health -= shrapnel.damage;
	explode(game, shrapnel, SHRAPNEL_BLAST, unit !== null);
	shrapnel.gone = true;
}

const BEHAVIORS: { readonly [K in keyof FallingByKind]: Behavior<FallingByKind[K]> } = {
	shell: {
		move(shell) {
			const { gravity, growth } = manifest.turrets[shell.key].projectile;
			moveFalling(shell, gravity);
			shell.vx *= growth;
			shell.vy *= growth;
			if (shell.spin) shell.rotation += spinPerTick(shell.spin);
		},
		impact: impactShell,
	},
	shrapnel: {
		move(shrapnel) {
			moveFalling(shrapnel, GRAVITY.shrapnel);
		},
		canHit: (shrapnel) => shrapnel.vy > 0,
		impact: impactShrapnel,
	},
	bomb: {
		move(bomb) {
			moveFalling(bomb, GRAVITY.bomb);
			bomb.vx *= BOMB_DRAG ** TICK_SECONDS;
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
			moveFalling(meteor, GRAVITY.strike);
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
			moveFalling(arrow, GRAVITY.strike);
			advanceAnimation(arrow.anim, manifest.effects.arrowSp);
		},
		impact(game, arrow, unit) {
			if (unit) unit.health -= arrow.damage * game.rules.specialDamage[Age.Knight];
			arrow.gone = true;
		},
	},
};

function touches({ x, y, width, height }: FallingByKind[keyof FallingByKind], box: Box): boolean {
	const isBeside = x + width / 2 <= box.left || x - width / 2 >= box.right;
	const isAboveOrBelow = y + height / 2 <= box.top || y - height / 2 >= box.bottom;
	return !isBeside && !isAboveOrBelow;
}

/** `kind` is separate so TypeScript can tie the projectile to the behavior of its own kind. */
function tickFalling<K extends keyof FallingByKind>(
	game: Game,
	kind: K,
	projectile: FallingByKind[K],
): void {
	const { move, impact, canHit } = BEHAVIORS[kind];

	projectile.timeLeft -= TICK_SECONDS;

	if (projectile.timeLeft <= 0) {
		projectile.gone = true;
		return;
	}

	move(projectile);
	if (canHit && !canHit(projectile)) return;

	for (const unit of game.units) {
		if (unit.side === projectile.side || unit.dying) continue;

		if (touches(projectile, unitBox(unit))) {
			impact(game, projectile, unit);
			return;
		}
	}

	const enemySide = opponentOf(projectile.side);
	const hitsBase = kind === "shell" && touches(projectile, baseBox(enemySide));
	if (hitsBase) damageBase(game, enemySide, projectile.damage);

	if (hitsBase || isOnGround(projectile)) impact(game, projectile, null);
}

export function tickProjectile(game: Game, projectile: Projectile): void {
	if (projectile.kind === "plane") tickPlane(game, projectile);
	else if (projectile.kind === "volley") tickVolley(game, projectile);
	else tickFalling(game, projectile.kind, projectile);
}
