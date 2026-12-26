import { startAnimation } from "./animation.ts";
import { Age, type AgeIndex, type Side } from "./constants.ts";
import { directionOf, mirrorX } from "./field.ts";
import { randomBetween, randomInt } from "./random.ts";
import type { Game } from "./state.ts";

type Special = { readonly launch: (game: Game, side: Side) => void; readonly shakes: boolean };

const METEORS = 25;
const ARROWS = 35;

/** Random downward direction, slightly sideways. */
function fallDirection(game: Game, side: Side): { dx: number; dy: number } {
	const x = randomBetween(game, -0.5, 0.5);
	const y = randomBetween(game, 2, 4);
	const length = Math.hypot(x, y);
	return { dx: directionOf(side) * (x / length), dy: y / length };
}

function meteorShower(game: Game, side: Side): void {
	for (let i = 0; i < METEORS; i++) {
		const { dx, dy } = fallDirection(game, side);
		game.projectiles.push({
			kind: "meteor",
			side,
			x: mirrorX(side, randomBetween(game, 300, 1500)),
			y: randomBetween(game, -1000, -200),
			vx: dx * randomInt(game, 250, 350),
			vy: dy * randomInt(game, 250, 350),
			damage: 80,
			timeLeft: 8,
			width: 32,
			height: 32,
			rotation: Math.atan2(dy, dx),
			anim: startAnimation("default"),
			spent: false,
			gone: false,
		});
	}
}

function arrowRain(game: Game, side: Side): void {
	for (let i = 0; i < ARROWS; i++) {
		const { dx, dy } = fallDirection(game, side);
		game.projectiles.push({
			kind: "arrow",
			side,
			x: mirrorX(side, randomBetween(game, 300, 1500)),
			y: randomBetween(game, -2000, -200),
			vx: dx * 400,
			vy: dy * 400,
			damage: 150,
			timeLeft: 12,
			width: 8,
			height: 20,
			rotation: Math.atan2(dy, dx),
			anim: startAnimation("default"),
			gone: false,
		});
	}
}

function healArmy(game: Game, side: Side): void {
	game.players[side].healing = true;
	game.players[side].healSeconds = 10;
}

function bombingRun(game: Game, side: Side): void {
	game.projectiles.push({
		kind: "plane",
		side,
		x: mirrorX(side, -100),
		y: 150,
		vx: directionOf(side) * 200,
		nextBomb: null,
		anim: startAnimation("default"),
		gone: false,
	});
	game.events.push({ type: "sound", path: "audio/sfx/miltary_special_attack.mp3", x: null });
}

function laserVolley(game: Game, side: Side): void {
	game.projectiles.push({ kind: "lasers", side, x: 0, y: 0, fired: 0, nextBeam: 0.1, gone: false });
}

const SPECIALS: Readonly<Record<AgeIndex, Special>> = {
	[Age.Cave]: { launch: meteorShower, shakes: true },
	[Age.Knight]: { launch: arrowRain, shakes: true },
	[Age.Medieval]: { launch: healArmy, shakes: false },
	[Age.Military]: { launch: bombingRun, shakes: true },
	[Age.Future]: { launch: laserVolley, shakes: true },
};

export function launchSpecial(game: Game, side: Side, age: AgeIndex): void {
	const { launch, shakes } = SPECIALS[age];
	launch(game, side);
	if (shakes) game.events.push({ type: "shake", side });
}
