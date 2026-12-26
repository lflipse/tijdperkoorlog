import type { ArraySchema } from "@colyseus/schema";
import { elapsedSeconds } from "@tijdperk/sim/animation";
import { TICK_SECONDS } from "@tijdperk/sim/constants";
import { type AnimationSpec, manifest } from "@tijdperk/sim/manifest";
import type { Animation, Game, Player, Projectile, Turret, Unit } from "@tijdperk/sim/state";
import {
	type MatchState,
	type PlayerState,
	ProjectileState,
	TurretState,
	UnitState,
} from "./match-state.ts";

type Animated = { anim: string; animStart: number };

/** Keeps a rounding error from adding a whole tick. */
const ROUNDING_TICKS = 1e-4;

/** The tick at which the current loop of an animation began. */
function animationStart(tick: number, anim: Animation, spec: AnimationSpec | undefined): number {
	// A frame can begin halfway a tick. Rounded up, so clients are never a frame behind.
	const elapsedTicks = Math.ceil(elapsedSeconds(anim, spec) / TICK_SECONDS - ROUNDING_TICKS);
	return Math.max(0, tick - elapsedTicks);
}

function syncAnimation(
	target: Animated,
	tick: number,
	anim: Animation,
	spec: AnimationSpec | undefined,
): void {
	// A finished animation keeps its last start, otherwise it would seem to restart.
	if (!anim.playing && target.anim === anim.name) return;
	target.anim = anim.name;
	target.animStart = animationStart(tick, anim, spec);
}

function syncArray<T>(target: ArraySchema<T>, source: readonly T[]): void {
	while (target.length > source.length) target.pop();
	for (const [index, value] of source.entries()) if (target[index] !== value) target[index] = value;
}

function syncTurrets(
	target: PlayerState["turrets"],
	source: readonly (Turret | null)[],
	tick: number,
): void {
	for (const [slot, turret] of source.entries()) {
		const key = String(slot);
		if (!turret) {
			target.delete(key);
			continue;
		}

		let state = target.get(key);
		if (state?.key !== turret.key) {
			state = new TurretState({ key: turret.key, anim: "idle", animStart: tick, rotation: 0 });
			target.set(key, state);
		}

		const { anims } = manifest.turrets[turret.key];
		syncAnimation(
			state,
			tick,
			turret.anim,
			turret.anim.name === "attack" ? anims.attack : anims.idle,
		);

		state.rotation = turret.rotation;
	}
}

function syncPlayer(target: PlayerState, source: Player, tick: number): void {
	target.gold = Math.floor(source.gold);
	target.xp = Math.floor(source.xp);
	target.age = source.age;
	target.baseHealth = source.base.health;
	target.baseMaxHealth = source.base.maxHealth;
	syncArray(target.slots, source.base.slots);
	syncTurrets(target.turrets, source.base.turrets, tick);

	syncArray(
		target.queue,
		source.queue.map((unit) => unit.key),
	);

	target.training = source.training;
	target.waitingForSpace = source.waitingForSpace;

	target.trainProgress = source.trainDuration
		? Math.round((source.trainElapsed / source.trainDuration) * 100)
		: 0;

	target.specialCooldown = Math.ceil(source.specialCooldown * 10);
	target.healing = source.healing;
	target.school = source.school;
	target.schoolBuildLeft = Math.ceil(source.schoolBuildLeft);
	syncArray(target.attackResearch, source.attackResearch);
	syncArray(target.defenseResearch, source.defenseResearch);
	syncArray(target.researchPerAge, source.researchPerAge);
	target.workshop = source.workshop;
	target.idleSeconds = Math.floor(source.idleSeconds * 10);
	target.idleOutcome = source.idleOutcome;
}

function syncUnit(target: UnitState, source: Unit, tick: number): void {
	target.x = source.x;
	target.health = Math.max(0, source.health);
	target.maxHealth = source.maxHealth;
	target.state = source.state;
	target.dying = source.dying;
	syncAnimation(target, tick, source.anim, source.spec.anims[source.anim.name]);
}

type Visible = Exclude<Projectile, { kind: "volley" }>;

/** Volleys and spent meteors have nothing to draw. */
function isVisible(projectile: Projectile): projectile is Visible {
	return projectile.kind !== "volley" && !(projectile.kind === "meteor" && projectile.spent);
}

/** Copies the plain simulation into the synchronized state of one match. */
export class StateSync {
	readonly #projectileIds = new WeakMap<Projectile, string>();
	#nextProjectileId = 1;

	sync(game: Game, state: MatchState): void {
		state.tick = game.tick;
		state.winner = game.winner ?? -1;

		for (const [side, player] of state.players.entries()) {
			const source = game.players[side];
			if (source) syncPlayer(player, source, game.tick);
		}

		this.#syncUnits(game, state);
		this.#syncProjectiles(game, state);
	}

	#syncUnits(game: Game, state: MatchState): void {
		const alive = new Set<string>();
		for (const unit of game.units) {
			const id = String(unit.id);
			alive.add(id);

			let target = state.units.get(id);
			if (!target) {
				target = new UnitState({
					side: unit.side,
					key: unit.key,
					origin: unit.origin ?? "",
					x: unit.x,
					health: unit.health,
					maxHealth: unit.maxHealth,
					state: unit.state,
					anim: "",
					animStart: game.tick,
					dying: false,
				});
				state.units.set(id, target);
			}

			syncUnit(target, unit, game.tick);
		}

		for (const id of [...state.units.keys()]) if (!alive.has(id)) state.units.delete(id);
	}

	#syncProjectiles(game: Game, state: MatchState): void {
		const alive = new Set<string>();
		for (const projectile of game.projectiles) {
			if (!isVisible(projectile)) continue;

			const id = this.#idOf(projectile);
			alive.add(id);

			const { kind, side, x, y } = projectile;
			const rotation = "rotation" in projectile ? projectile.rotation : 0;
			const target = state.projectiles.get(id);
			if (target) {
				Object.assign(target, { x, y, rotation });
				continue;
			}

			const image = "image" in projectile ? projectile.image : "";
			state.projectiles.set(id, new ProjectileState({ kind, side, x, y, rotation, image }));
		}

		for (const id of [...state.projectiles.keys()]) {
			if (!alive.has(id)) state.projectiles.delete(id);
		}
	}

	#idOf(projectile: Projectile): string {
		const known = this.#projectileIds.get(projectile);
		if (known) return known;

		const id = String(this.#nextProjectileId++);
		this.#projectileIds.set(projectile, id);

		return id;
	}
}
