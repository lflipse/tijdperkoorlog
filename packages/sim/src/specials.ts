import { startAnimation } from "./animation.ts";
import { Age, type AgeIndex, type Side, TICK_SECONDS } from "./constants.ts";
import { directionOf, mirrorX, unitBox } from "./field.ts";
import { randomBetween } from "./random.ts";
import type { Game, Volley, VolleyKind } from "./state.ts";

/** Meteors and arrows fall in this part of the field, seen from the attacker. */
const STRIKE_ZONE = [401, 1523] as const;
const FALL_FROM_Y = -480;
const FALL_SPEED = 850;
/** They only hit what they touch with their tip. */
const TIP_SIZE = 2;

/** Everything that meteors and arrows have in common: they fall almost straight down. */
function fallingStrike(game: Game, side: Side) {
	const angle = (randomBetween(game, 80, 100) * Math.PI) / 180;
	return {
		side,
		x: mirrorX(side, randomBetween(game, ...STRIKE_ZONE)),
		y: FALL_FROM_Y,
		vx: Math.cos(angle) * FALL_SPEED,
		vy: Math.sin(angle) * FALL_SPEED,
		damage: 200,
		timeLeft: 5,
		width: TIP_SIZE,
		height: TIP_SIZE,
		rotation: angle,
		anim: startAnimation("default"),
		gone: false,
	};
}

function dropMeteor(game: Game, { side }: Volley): void {
	game.projectiles.push({ ...fallingStrike(game, side), kind: "meteor", spent: false });
}

function dropArrow(game: Game, { side }: Volley): void {
	game.projectiles.push({ ...fallingStrike(game, side), kind: "arrow" });
}

const LASER_DAMAGE = 1000;
const FIRST_LASER_X = 365;
const LASER_SPACING = 112;

/** Each laser strikes further from the attacker, and hits everything at that point. */
function fireLaser(game: Game, { side, released }: Volley): void {
	const x = mirrorX(side, FIRST_LASER_X + LASER_SPACING * released);
	for (const unit of game.units) {
		if (unit.side === side || unit.dying) continue;

		const { left, right } = unitBox(unit);
		if (x > left && x < right) {
			unit.health -= LASER_DAMAGE * game.rules.specialDamage[Age.Future];
		}
	}

	game.events.push({ type: "laser", x, side });
}

type VolleySpec = {
	readonly count: number;
	/** Seconds between two releases. */
	readonly interval: number;
	readonly release: (game: Game, volley: Volley) => void;
};

const VOLLEYS: Readonly<Record<VolleyKind, VolleySpec>> = {
	meteors: { count: 22, interval: 0.225, release: dropMeteor },
	arrows: { count: 40, interval: 0.125, release: dropArrow },
	lasers: { count: 11, interval: 0.125, release: fireLaser },
};

export function tickVolley(game: Game, volley: Volley): void {
	const { count, interval, release } = VOLLEYS[volley.special];

	volley.nextRelease -= TICK_SECONDS;
	if (volley.nextRelease > 0) return;

	release(game, volley);
	volley.nextRelease += interval;
	volley.released++;
	volley.gone = volley.released === count;
}

function launchVolley(game: Game, side: Side, special: VolleyKind): void {
	const nextRelease = VOLLEYS[special].interval;
	game.projectiles.push({
		kind: "volley",
		special,
		side,
		x: 0,
		y: 0,
		released: 0,
		nextRelease,
		gone: false,
	});
}

const HEAL_SECONDS = 7.5;

function healArmy(game: Game, side: Side): void {
	game.players[side].healing = true;
	game.players[side].healSeconds = HEAL_SECONDS;
}

/** Seconds between two bombs of a plane. */
export const BOMB_INTERVAL = 0.375;
const PLANE_SPEED = 359;

function bombingRun(game: Game, side: Side): void {
	game.projectiles.push({
		kind: "plane",
		side,
		x: mirrorX(side, -272),
		y: 150,
		vx: directionOf(side) * PLANE_SPEED,
		nextBomb: BOMB_INTERVAL,
		anim: startAnimation("default"),
		gone: false,
	});
	game.events.push({ type: "sound", path: "audio/sfx/miltary_special_attack.mp3", x: null });
}

type Special = { readonly launch: (game: Game, side: Side) => void; readonly shakes: boolean };

const SPECIALS: Readonly<Record<AgeIndex, Special>> = {
	[Age.Cave]: { launch: (game, side) => launchVolley(game, side, "meteors"), shakes: true },
	[Age.Knight]: { launch: (game, side) => launchVolley(game, side, "arrows"), shakes: true },
	[Age.Medieval]: { launch: healArmy, shakes: false },
	[Age.Military]: { launch: bombingRun, shakes: true },
	[Age.Future]: { launch: (game, side) => launchVolley(game, side, "lasers"), shakes: true },
};

export function launchSpecial(game: Game, side: Side, age: AgeIndex): void {
	const { launch, shakes } = SPECIALS[age];
	launch(game, side);
	if (shakes) game.events.push({ type: "shake", side });
}
