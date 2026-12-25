import type { Rules } from "@tijdperk/sim/balance";
import type { Side } from "@tijdperk/sim/constants";
import type { GameMode, Player, Projectile, Turret, Unit } from "@tijdperk/sim/state";

/** What the screen needs to know about a match. A local `Game` fits this shape as it is. */
export type AnimationView = { readonly name: string; readonly frame: number };

export type UnitView = Readonly<
	Pick<Unit, "id" | "side" | "key" | "origin" | "x" | "health" | "maxHealth" | "state" | "dying">
> & { readonly anim: AnimationView };

export type TurretView = Readonly<Pick<Turret, "key" | "side" | "x" | "y" | "rotation">> & {
	readonly anim: AnimationView;
};

export type ProjectileView = {
	readonly kind: Projectile["kind"];
	readonly side: Side;
	readonly x: number;
	readonly y: number;
	readonly rotation?: number;
	readonly image?: string;
	readonly anim?: AnimationView;
	readonly spent?: boolean;
};

export type PlayerView = Readonly<
	Pick<
		Player,
		| "gold"
		| "xp"
		| "age"
		| "training"
		| "waitingForSpace"
		| "trainElapsed"
		| "trainDuration"
		| "specialCooldown"
		| "healing"
		| "school"
		| "schoolBuildLeft"
		| "attackResearch"
		| "defenseResearch"
		| "researchPerAge"
		| "workshop"
		| "idleSeconds"
		| "idleOutcome"
	>
> & {
	readonly base: Readonly<Pick<Player["base"], "health" | "maxHealth" | "slots">> & {
		readonly turrets: readonly (TurretView | null)[];
	};
	readonly queue: readonly Pick<Player["queue"][number], "key">[];
};

export type MatchView = {
	readonly mode: GameMode;
	readonly rules: Rules;
	readonly players: readonly [PlayerView, PlayerView];
	readonly units: readonly UnitView[];
	readonly projectiles: readonly ProjectileView[];
};
