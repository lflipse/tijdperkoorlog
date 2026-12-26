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

const frameEventSchema = z.discriminatedUnion("kind", [
	z.object({
		kind: z.literal("damage"),
		frame: z.number(),
		anim: z.string().optional(),
		attack: z.enum(["melee", "ranged"]),
	}),
	z.object({
		kind: z.literal("sound"),
		frame: z.number(),
		anim: z.string().optional(),
		sound: z.string(),
	}),
]);

const unitBase = z.object({
	health: z.number(),
	/** Of the main attack: shots of a ranged unit, blows of any other. */
	damage: z.number(),
	speed: z.number(),
	reward: z.number(),
	collider: z.object({ width: z.number(), height: z.number(), offsetY: z.number() }),
	/** Reach is measured from the middle of the unit to the edge of its enemy. */
	meleeReach: z.number(),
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
	unitBase.extend({
		kind: z.literal("ranged"),
		/** Damage of a blow against an enemy within `meleeReach`. */
		closeDamage: z.number(),
		rangedReach: z.number(),
	}),
]);
export type UnitSpec = z.infer<typeof unitSchema>;

const turretSchema = z.object({
	damage: z.number(),
	/** Time with an enemy in range between two attacks; one that is still going on delays the next. */
	reloadSeconds: z.number(),
	range: z.number(),
	/** `growth` multiplies the speed on every tick. */
	projectile: z.object({ speed: z.number(), gravity: z.number(), growth: z.number() }),
	/** Drops its projectiles straight down instead of shooting at an enemy. */
	pours: z.boolean(),
	/** Damage of each piece that flies off on impact; null when nothing does. */
	shrapnelDamage: z.number().nullable(),
	fireFrames: z.array(z.number()),
	soundFrames: z.array(z.number()),
	sound: z.string().nullable(),
	muzzle: vector,
	aims: z.boolean(),
	spinsProjectile: z.boolean(),
	explodes: z.boolean(),
	projectileImage: z.string(),
	shrapnelImage: z.string(),
	sprite: z.object({ scale: vector, offset: vector }),
	anims: z.record(z.enum(["idle", "attack"]), animationSchema),
});

const EFFECTS = ["explosion", "fire", "caveSp", "arrowSp", "plane", "laser"] as const;
export type EffectKey = (typeof EFFECTS)[number];

const manifestSchema = z.object({
	units: z.record(z.enum(UNIT_KEYS), unitSchema),
	turrets: z.record(z.enum(TURRET_KEYS), turretSchema),
	effects: z.record(z.enum(EFFECTS), animationSchema),
	images: z.array(z.string()),
	audio: z.array(z.string()),
});

/**
 * Numbers of the original Flash game, with distances scaled to this wider field. The artwork and the
 * animations it belongs to come from the Godot remake.
 */
export const manifest = manifestSchema.parse(rawManifest);
