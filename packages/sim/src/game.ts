import { createAi, tickAi } from "./ai.ts";
import { type BalanceConfig, resolveRules } from "./balance.ts";
import {
	AGE_GOLD_SCALE,
	Age,
	BASE_MAX_HEALTH,
	type Difficulty,
	opponentOf,
	SIDES,
	type Side,
	TICK_SECONDS,
} from "./constants.ts";
import { tickQueue } from "./economy.ts";
import { livingUnits } from "./field.ts";
import { tickProjectile } from "./projectiles.ts";
import { createRandom } from "./random.ts";
import { tickSchool } from "./school.ts";
import type { Game, GameEvent, GameMode, Player } from "./state.ts";
import { sampleStats } from "./summary.ts";
import { tickTurret } from "./turrets.ts";
import { tickUnit } from "./units.ts";

function createPlayer(gold: number): Player {
	return {
		gold,
		xp: 0,
		age: Age.Cave,
		base: {
			health: BASE_MAX_HEALTH[Age.Cave],
			maxHealth: BASE_MAX_HEALTH[Age.Cave],
			slots: [0, -1, -1, -1],
			turrets: [null, null, null, null],
		},
		queue: [],
		training: false,
		waitingForSpace: false,
		trainElapsed: 0,
		trainDuration: 0,
		specialCooldown: 0,
		healing: false,
		healSeconds: 0,
		school: 0,
		schoolBuildLeft: 0,
		attackResearch: [0, 0, 0],
		defenseResearch: [0, 0, 0],
		researchPerAge: [0, 0, 0, 0, 0],
		workshop: 0,
		idleSeconds: 0,
		idleOutcome: "barbarian",
		stats: { kills: 0, goldEarned: 0, army: [], wealth: [] },
	};
}

type GameOptions = {
	readonly balance: BalanceConfig;
	readonly mode: GameMode;
	readonly seed: number;
	readonly difficulty?: Difficulty;
};

export function createGame({ balance, mode, seed, difficulty = 0 }: GameOptions): Game {
	const rules = resolveRules(balance);
	const random = createRandom(seed);
	const { startGold } = rules.knobs;
	return {
		rules,
		mode,
		difficulty,
		random,
		ai: mode === "computer" ? createAi(rules, random) : null,
		tick: 0,
		time: 0,
		winner: null,
		nextUnitId: 1,
		units: [],
		projectiles: [],
		players: [createPlayer(startGold), createPlayer(startGold)],
		events: [],
	};
}

const HEALING_PER_SECOND = 40;

/** The healing special restores the whole army, up to its normal health. */
function tickHealing(game: Game, side: Side): void {
	const player = game.players[side];
	if (!player.healing) return;

	player.healSeconds -= TICK_SECONDS;
	for (const unit of livingUnits(game, side)) {
		if (unit.health <= 0) continue;
		unit.health = Math.min(unit.maxHealth, unit.health + HEALING_PER_SECOND * TICK_SECONDS);
	}

	if (player.healSeconds <= 0) player.healing = false;
}

function tickPlayer(game: Game, side: Side): void {
	const player = game.players[side];

	tickQueue(game, side);
	player.specialCooldown = Math.max(0, player.specialCooldown - TICK_SECONDS);
	if (game.rules.hasSchool) tickSchool(game, side);

	const passiveGold = game.rules.knobs.passiveGold * AGE_GOLD_SCALE[player.age] * TICK_SECONDS;
	player.gold += passiveGold;
	player.stats.goldEarned += passiveGold;

	tickHealing(game, side);
}

/** Advances the match by one tick. Does nothing once there is a winner. */
export function step(game: Game): void {
	if (game.winner !== null) return;

	sampleStats(game);
	game.tick++;
	game.time += TICK_SECONDS;

	for (const side of SIDES) tickPlayer(game, side);

	for (const side of SIDES) {
		for (const turret of game.players[side].base.turrets) if (turret) tickTurret(game, turret);
	}

	for (const side of SIDES) {
		for (const unit of game.units.filter((unit) => unit.side === side)) tickUnit(game, unit);
	}

	tickAi(game);

	// Copied, because impacts add projectiles that must not move this tick.
	for (const projectile of [...game.projectiles]) tickProjectile(game, projectile);

	game.projectiles = game.projectiles.filter((projectile) => !projectile.gone);
	game.units = game.units.filter((unit) => !unit.gone);
}

/** Ends the match early, for example when a player does not come back. */
export function forfeit(game: Game, loser: Side): void {
	if (game.winner !== null) return;
	game.winner = opponentOf(loser);
	game.events.push({ type: "end", winner: game.winner });
}

/** Returns the events since the last call. */
export function takeEvents(game: Game): GameEvent[] {
	const { events } = game;
	game.events = [];
	return events;
}
