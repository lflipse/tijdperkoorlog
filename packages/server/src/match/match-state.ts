import { type SchemaType, schema, t } from "@colyseus/schema";
import type { TurretKey, UnitState as UnitActivity, UnitKey } from "@tijdperk/sim/constants";
import type { Projectile, UnitOrigin } from "@tijdperk/sim/state";

export type MatchPhase = "waiting" | "playing" | "paused" | "ended";

/** Animations are sent as a start tick; clients work out the current frame themselves. */
export const TurretState = schema(
	{ key: t.string<TurretKey>(), anim: t.string(), animStart: t.uint32(), rotation: t.float32() },
	"Turret",
);
export type TurretState = SchemaType<typeof TurretState>;

export const UnitState = schema(
	{
		side: t.uint8(),
		key: t.string<UnitKey>(),
		/** Empty for normally trained units. */
		origin: t.string<UnitOrigin | "">(),
		x: t.float32(),
		health: t.float32(),
		maxHealth: t.float32(),
		state: t.string<UnitActivity>(),
		anim: t.string(),
		animStart: t.uint32(),
		dying: t.boolean(),
	},
	"Unit",
);
export type UnitState = SchemaType<typeof UnitState>;

export const ProjectileState = schema(
	{
		kind: t.string<Projectile["kind"]>(),
		side: t.uint8(),
		x: t.float32(),
		y: t.float32(),
		rotation: t.float32(),
		image: t.string(),
	},
	"Projectile",
);
export type ProjectileState = SchemaType<typeof ProjectileState>;

export const PlayerState = schema(
	{
		sessionId: t.string(),
		connected: t.boolean().default(false),
		/** Wants the first round, or a rematch, to start. */
		ready: t.boolean().default(false),
		gold: t.uint32().default(0),
		xp: t.uint32().default(0),
		age: t.uint8().default(0),
		baseHealth: t.float32().default(0),
		baseMaxHealth: t.float32().default(0),
		slots: t.array("int8"),
		/** Keyed by slot number. */
		turrets: t.map(TurretState),
		/** Unit keys. */
		queue: t.array("string"),
		training: t.boolean().default(false),
		waitingForSpace: t.boolean().default(false),
		/** 0 to 100. */
		trainProgress: t.uint8().default(0),
		/** Tenths of a second. */
		specialCooldown: t.uint16().default(0),
		healing: t.boolean().default(false),
		school: t.uint8().default(0),
		schoolBuildLeft: t.uint8().default(0),
		attackResearch: t.array("uint8"),
		defenseResearch: t.array("uint8"),
		researchPerAge: t.array("uint8"),
		workshop: t.uint8().default(0),
		/** Tenths of a second. */
		idleSeconds: t.uint16().default(0),
		idleOutcome: t.string<UnitOrigin>().default("barbarian"),
	},
	"Player",
);
export type PlayerState = SchemaType<typeof PlayerState>;

export const MatchState = schema(
	{
		phase: t.string<MatchPhase>().default("waiting"),
		/** -1 while there is no winner. */
		winner: t.int8().default(-1),
		tick: t.uint32().default(0),
		/** Goes up with every rematch. */
		round: t.uint16().default(0),
		presetName: t.string().default(""),
		/** BalanceConfig as JSON; it never changes during a room's life. */
		balance: t.string().default(""),
		/** MatchSummary as JSON; empty until the round ends. */
		summary: t.string().default(""),
		players: t.array(PlayerState),
		units: t.map(UnitState),
		projectiles: t.map(ProjectileState),
	},
	"Match",
);
export type MatchState = SchemaType<typeof MatchState>;
