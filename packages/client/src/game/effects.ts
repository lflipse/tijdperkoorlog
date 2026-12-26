import { advanceAnimation, startAnimation } from "@tijdperk/sim/animation";
import {
	BASE_HALF_WIDTH,
	BASE_X,
	GROUND_Y,
	SIDES,
	type Side,
	type UnitKey,
} from "@tijdperk/sim/constants";
import { manifest } from "@tijdperk/sim/manifest";
import type { Animation, GameEvent } from "@tijdperk/sim/state";
import type { MatchView } from "../match/match-view.ts";
import type { GameAudio } from "./audio.ts";
import { type Damage, DamageMeter, unitTarget } from "./damage-meter.ts";

const EXPLOSION_SOUND = "audio/sfx/explosion_01.mp3";
const FIRE_SOUND = "audio/sfx/fire_01.mp3";
const LASER_SOUND = "audio/sfx/future_tank_attack.mp3";
const TRAIL_SECONDS = 0.6;
/** Puffs behind each meteor per second of game time. */
const TRAIL_RATE = 48;
const GOLD_SECONDS = 4;
const DAMAGE_SECONDS = 0.8;
/** One hit lasts a few steps and can arrive in two updates from the server; this adds it up to one number. */
const SAME_HIT_SECONDS = 0.16;
/* Damage rises from just above the health bar and stops below the gold, so the two never overlap. */
const DAMAGE_Y = GROUND_Y - 118;
const DAMAGE_RISE = 15;
const GOLD_LIFT = 53;
const GOLD_RISE = 20;
/* Blood sprays from the chest and falls to the ground, with the speeds of the Flash game. */
const BLOOD_DROPS = 5;
const FATAL_BLOOD_DROPS = 14;
const BLOOD_GRAVITY = 718;
/** The part of its sideways speed that a drop keeps after a second. */
const BLOOD_DRAG = 0.02;
const BLOOD_COLORS = ["#900", "#900", "#f40202", "#4b0101"] as const;
/** Made of steel. */
const BLOODLESS: UnitKey = "miltary_tank";
const BASE_DAMAGE_X = [BASE_X[0] + BASE_HALF_WIDTH - 30, BASE_X[1] - BASE_HALF_WIDTH + 30] as const;

export type Effect =
	| { readonly kind: "gold"; readonly x: number; y: number; readonly amount: number; age: number }
	| {
			readonly kind: "damage";
			readonly target: string;
			readonly side: Side;
			readonly x: number;
			y: number;
			amount: number;
			/** Hit by the class that beats this unit. */
			isCounter: boolean;
			age: number;
	  }
	| {
			readonly kind: "blood";
			x: number;
			y: number;
			vx: number;
			vy: number;
			readonly radius: number;
			readonly color: string;
	  }
	| { readonly kind: "smoke"; readonly x: number; readonly y: number; age: number }
	| {
			readonly kind: "explosion" | "fire" | "laser";
			readonly x: number;
			readonly y: number;
			readonly scale: number;
			readonly anim: Animation;
			timeLeft: number;
	  };

const between = (min: number, max: number) => min + Math.random() * (max - min);

function isOver(effect: Effect): boolean {
	switch (effect.kind) {
		case "gold":
			return effect.age > GOLD_SECONDS;
		case "damage":
			return effect.age > DAMAGE_SECONDS;
		case "blood":
			return effect.y > GROUND_Y;
		case "smoke":
			return effect.age > TRAIL_SECONDS;
		default:
			return effect.timeLeft <= 0 || (effect.kind === "explosion" && !effect.anim.playing);
	}
}

function advance(effect: Effect, seconds: number): void {
	switch (effect.kind) {
		case "gold":
			effect.age += seconds;
			effect.y -= GOLD_RISE * seconds;
			return;
		case "damage":
			effect.age += seconds;
			effect.y -= DAMAGE_RISE * seconds;
			return;
		case "blood":
			effect.x += effect.vx * seconds;
			effect.y += effect.vy * seconds;
			effect.vx *= BLOOD_DRAG ** seconds;
			effect.vy += BLOOD_GRAVITY * seconds;
			return;
		case "smoke":
			effect.age += seconds;
			return;
		default:
			effect.timeLeft -= seconds;
			advanceAnimation(effect.anim, manifest.effects[effect.kind], {}, seconds);
	}
}

/** Short-lived visuals and sounds that follow from game events. */
export class Effects {
	list: Effect[] = [];
	/** Glow at each spawn point, 0 to 1. */
	readonly spawnGlow: [number, number] = [0, 0];
	#shake = 0;
	#damageMeter = new DamageMeter();
	/** Targets whose next damage is a counter. */
	readonly #countered = new Set<string>();
	readonly #audio: GameAudio;

	constructor(audio: GameAudio) {
		this.#audio = audio;
	}

	get cameraOffset(): { x: number; y: number } {
		return { x: between(-this.#shake, this.#shake), y: between(-this.#shake, this.#shake) };
	}

	reset(): void {
		this.list = [];
		this.#shake = 0;
		this.#damageMeter = new DamageMeter();
		this.#countered.clear();
	}

	apply(event: GameEvent, side: Side): void {
		switch (event.type) {
			case "sound":
				this.#audio.play(event.path, { x: event.x });
				return;
			case "spawn":
				this.spawnGlow[event.side] = 1;
				return;
			case "gold":
				if (event.side !== side) return;
				this.list.push({
					kind: "gold",
					x: event.x,
					y: event.y - GOLD_LIFT,
					amount: event.amount,
					age: 0,
				});
				return;
			case "counter":
				this.#countered.add(unitTarget(event.unit));
				return;
			case "explosion":
				this.#add("explosion", event, EXPLOSION_SOUND);
				this.#audio.play(EXPLOSION_SOUND, {
					x: event.x,
					pitch: between(0.9, 1.1),
					volume: event.quiet ? 0.316 : 1,
				});
				return;
			case "fire":
				this.#add("fire", event, FIRE_SOUND);
				this.#audio.play(FIRE_SOUND, { x: event.x, pitch: between(0.9, 1.1) });
				return;
			case "laser":
				this.#add("laser", { x: event.x, y: GROUND_Y, scale: 0.5 }, LASER_SOUND);
				this.#audio.play(LASER_SOUND, { x: event.x });
				return;
			case "shake":
				if (event.side === side) this.#shake = 10;
				return;
			case "evolve":
			case "end":
				return;
			default:
				event satisfies never;
		}
	}

	update(seconds: number, view: MatchView): void {
		this.#emitSmoke(seconds, view);
		for (const effect of this.list) advance(effect, seconds);
		this.list = this.list.filter((effect) => !isOver(effect));
		for (const damage of this.#damageMeter.measure(view, BASE_DAMAGE_X)) {
			this.#showDamage(damage);
			this.#bleed(damage);
		}

		for (const side of SIDES) this.spawnGlow[side] *= 1 - Math.min(1, 8 * seconds);
		this.#shake *= 1 - Math.min(1, seconds);
		if (this.#shake < 0.05) this.#shake = 0;
	}

	/** Leaves a trail behind every falling meteor. */
	#emitSmoke(seconds: number, view: MatchView): void {
		for (const { kind, x, y, spent } of view.projectiles) {
			if (kind !== "meteor" || spent) continue;

			// By time and not by frame, so the trail looks the same at every game speed and on every screen.
			const puffs = Math.floor(TRAIL_RATE * seconds + Math.random());
			for (let i = 0; i < puffs; i++) {
				const at = { x: x + between(-6, 6), y: y - 24 + between(-6, 6) };
				this.list.push({ kind: "smoke", ...at, age: 0 });
			}
		}
	}

	#bleed({ unit, x, isFatal }: Damage): void {
		if (!unit || unit === BLOODLESS) return;

		const chestY = GROUND_Y - manifest.units[unit].collider.height / 2;
		const drops = isFatal ? FATAL_BLOOD_DROPS : BLOOD_DROPS;
		for (let i = 0; i < drops; i++) {
			this.list.push({
				kind: "blood",
				x: x + between(-7, 7),
				y: chestY + between(-7, 7),
				vx: between(-90, 90),
				vy: between(-90, 45),
				radius: between(2.5, 5),
				color: BLOOD_COLORS[Math.floor(Math.random() * BLOOD_COLORS.length)] ?? BLOOD_COLORS[0],
			});
		}
	}

	/** A target shows one number at a time: a new hit replaces the previous one. */
	#showDamage({ target, side, x, amount }: Damage): void {
		const isCounter = this.#countered.delete(target);
		const shown = this.list.find((effect) => effect.kind === "damage" && effect.target === target);
		if (shown?.kind === "damage" && shown.age <= SAME_HIT_SECONDS) {
			shown.amount += amount;
			shown.isCounter ||= isCounter;
			return;
		}

		this.list = this.list.filter((effect) => effect !== shown);
		this.list.push({ kind: "damage", target, side, x, y: DAMAGE_Y, amount, isCounter, age: 0 });
	}

	#add(
		kind: "explosion" | "fire" | "laser",
		at: { x: number; y: number; scale: number },
		sound: string,
	): void {
		const { x, y, scale } = at;
		const timeLeft = this.#audio.duration(sound);
		this.list.push({ kind, x, y, scale, anim: startAnimation("default"), timeLeft });
	}
}
