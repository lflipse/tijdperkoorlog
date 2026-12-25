import { z } from "zod";
import { TURRET_KEYS, UNIT_KEYS, UNIT_STATES } from "./constants.ts";
import rawManifest from "./manifest.json" with { type: "json" };

const vector = z.tuple([z.number(), z.number()]).readonly();

const animationSchema = z.object({
	fps: z.number(),
	loop: z.boolean(),
	frames: z.number().int().positive(),
	frameDurations: z.array(z.number()).optional(),
});
export type AnimationSpec = z.infer<typeof animationSchema>;

const reachSchema = z.object({ offsetY: z.number(), length: z.number() });
export type Reach = z.infer<typeof reachSchema>;

const frameEventSchema = z.discriminatedUnion("kind", [
	z.object({
		kind: z.literal("damage"),
		frame: z.number(),
		anim: z.string().optional(),
		target: z.enum(["melee", "ranged"]),
	}),
	z.object({ kind: z.literal("sound"), frame: z.number(), anim: z.string().optional(), sound: z.string() }),
]);

const unitBase = z.object({
	health: z.number(),
	damage: z.number(),
	speed: z.number(),
	reward: z.number(),
	collider: z.object({ width: z.number(), height: z.number(), offsetY: z.number() }),
	meleeReach: reachSchema,
	hasAttackVariants: z.boolean(),
	frameEvents: z.partialRecord(z.enum(UNIT_STATES), z.array(frameEventSchema)),
	deathSound: z.string().optional(),
	sprite: z.object({
		scale: vector,
		shadowScale: vector,
		offsets: z.partialRecord(z.enum(UNIT_STATES), vector),
	}),
	anims: z.record(z.string(), animationSchema),
});
const unitSchema = z.discriminatedUnion("kind", [
	unitBase.extend({ kind: z.literal("melee") }),
	unitBase.extend({ kind: z.literal("ranged"), rangedReach: reachSchema }),
]);
export type UnitSpec = z.infer<typeof unitSchema>;

const turretSchema = z.object({
	damage: z.number(),
	projectileSpeed: z.number(),
	fireFrames: z.array(z.number()),
	soundFrames: z.array(z.number()),
	repeatsSound: z.boolean(),
	sound: z.string().nullable(),
	muzzle: vector,
	aims: z.boolean(),
	spinsProjectile: z.boolean(),
	releasesShrapnel: z.boolean(),
	explodes: z.boolean(),
	projectileImage: z.string(),
	shrapnelImage: z.string(),
	range: z.discriminatedUnion("kind", [
		z.object({ kind: z.literal("circle"), radius: z.number() }),
		z.object({ kind: z.literal("rect"), x: z.number(), y: z.number(), width: z.number(), height: z.number() }),
	]),
	sprite: z.object({ scale: vector, offset: vector }),
	anims: z.record(z.enum(["idle", "attack"]), animationSchema),
});
export type TurretSpec = z.infer<typeof turretSchema>;

export const EFFECTS = ["explosion", "fire", "caveSp", "arrowSp", "plane", "laser"] as const;
export type EffectKey = (typeof EFFECTS)[number];

const manifestSchema = z.object({
	units: z.record(z.enum(UNIT_KEYS), unitSchema),
	turrets: z.record(z.enum(TURRET_KEYS), turretSchema),
	effects: z.record(z.enum(EFFECTS), animationSchema),
	images: z.array(z.string()),
	audio: z.array(z.string()),
});

/** Original stats, hitboxes and animation timing, extracted from the Godot remake. */
export const manifest = manifestSchema.parse(rawManifest);
