import type { AiState } from "./ai.ts";
import type { Rules } from "./balance.ts";
import type {
	AgeIndex,
	ClassIndex,
	Difficulty,
	PerAge,
	PerClass,
	Side,
	TurretKey,
	UnitKey,
	UnitState,
} from "./constants.ts";
import type { UnitSpec } from "./manifest.ts";

export type Animation = {
	name: string;
	frame: number;
	time: number;
	playing: boolean;
	/** A frame lasts several ticks; this marks the first, so a hit or shot happens once. */
	isNewFrame: boolean;
};

/** What a unit saw when it last looked ahead. */
export type Front = {
	/** Space up to the nearest unit or enemy base ahead; negative when they overlap. */
	gap: number;
	/** The nearest enemy unit, or null when that is the base. */
	readonly enemy: Unit | null;
	/** From the middle of the unit to the edge of the enemy. */
	enemyDistance: number;
	/** Whether it stands in a unit of its own side, which happens at the door of its base. */
	readonly isPiled: boolean;
};

export type UnitOrigin = "barbarian" | "militia";

export type Unit = {
	readonly id: number;
	readonly side: Side;
	readonly key: UnitKey;
	readonly classIndex: ClassIndex;
	readonly spec: UnitSpec;
	readonly origin: UnitOrigin | null;
	x: number;
	health: number;
	maxHealth: number;
	state: UnitState;
	anim: Animation;
	/** Null until it looks for the first time. */
	front: Front | null;
	/** Seconds until it looks again. */
	nextLook: number;
	dying: boolean;
	/** Seconds until a dead unit disappears. */
	corpseTime: number;
	gone: boolean;
};

export type Turret = {
	readonly key: TurretKey;
	readonly side: Side;
	readonly x: number;
	readonly y: number;
	anim: Animation;
	rotation: number;
	/** Seconds with an enemy in range since the last attack. */
	reload: number;
	target: Unit | null;
	/** Seconds until it looks for the nearest enemy again. */
	nextLook: number;
};

/** -1: not bought, 0: empty, 1: occupied. */
export type SlotState = -1 | 0 | 1;

type QueuedUnit = { readonly key: UnitKey; readonly seconds: number };

/** Totals for the summary at the end of a match. */
type PlayerStats = { kills: number; goldEarned: number; army: number[]; wealth: number[] };

export type Player = {
	gold: number;
	xp: number;
	age: AgeIndex;
	base: { health: number; maxHealth: number; slots: SlotState[]; turrets: (Turret | null)[] };
	queue: QueuedUnit[];
	training: boolean;
	waitingForSpace: boolean;
	trainElapsed: number;
	trainDuration: number;
	specialCooldown: number;
	healing: boolean;
	healSeconds: number;
	school: number;
	schoolBuildLeft: number;
	attackResearch: PerClass;
	defenseResearch: PerClass;
	researchPerAge: PerAge;
	workshop: number;
	/** Seconds without any unit on the field. */
	idleSeconds: number;
	/** What appears when the idle clock runs out; fixed when the clock starts. */
	idleOutcome: UnitOrigin;
	stats: PlayerStats;
};

type ProjectileBase = { readonly side: Side; x: number; y: number; gone: boolean };
type Hitbox = {
	readonly width: number;
	readonly height: number;
	readonly damage: number;
	timeLeft: number;
};

export type Shell = ProjectileBase &
	Hitbox & {
		readonly kind: "shell";
		readonly key: TurretKey;
		vx: number;
		vy: number;
		readonly image: string;
		readonly spin: number;
		rotation: number;
	};
export type Shrapnel = ProjectileBase &
	Hitbox & {
		readonly kind: "shrapnel";
		readonly vx: number;
		vy: number;
		readonly image: string;
		rotation: number;
	};
export type Bomb = ProjectileBase &
	Hitbox & {
		readonly kind: "bomb";
		vx: number;
		vy: number;
		readonly spin: number;
		rotation: number;
	};
export type Meteor = ProjectileBase &
	Hitbox & {
		readonly kind: "meteor";
		readonly vx: number;
		vy: number;
		rotation: number;
		anim: Animation;
		spent: boolean;
	};
export type Arrow = ProjectileBase &
	Hitbox & {
		readonly kind: "arrow";
		readonly vx: number;
		vy: number;
		rotation: number;
		anim: Animation;
	};
export type Plane = ProjectileBase & {
	readonly kind: "plane";
	readonly vx: number;
	/** Seconds to the next bomb. */
	nextBomb: number;
	anim: Animation;
};
export type VolleyKind = "meteors" | "arrows" | "lasers";
/** Releases the parts of a special attack one by one; it cannot be seen itself. */
export type Volley = ProjectileBase & {
	readonly kind: "volley";
	readonly special: VolleyKind;
	released: number;
	nextRelease: number;
};
export type Projectile = Shell | Shrapnel | Bomb | Meteor | Arrow | Plane | Volley;

/** Things that happen once: sounds and visual effects. Drained by the caller after each step. */
export type GameEvent =
	| { type: "sound"; path: string; x: number | null }
	| { type: "spawn"; side: Side }
	| { type: "gold"; side: Side; x: number; y: number; amount: number }
	/** This unit was hit by the class that beats it. */
	| { type: "counter"; unit: Unit["id"] }
	| { type: "explosion"; x: number; y: number; scale: number; quiet: boolean }
	| { type: "fire"; x: number; y: number; scale: number }
	| { type: "laser"; x: number; side: Side }
	| { type: "shake"; side: Side }
	| { type: "evolve"; side: Side; age: AgeIndex }
	| { type: "end"; winner: Side };

export type GameMode = "computer" | "online";

export type Game = {
	readonly rules: Rules;
	readonly mode: GameMode;
	readonly difficulty: Difficulty;
	readonly random: () => number;
	readonly ai: AiState | null;
	tick: number;
	time: number;
	winner: Side | null;
	nextUnitId: number;
	units: Unit[];
	projectiles: Projectile[];
	players: [Player, Player];
	events: GameEvent[];
};
