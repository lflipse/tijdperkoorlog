import {
	AGES,
	BASE_X,
	BASE_Y,
	CLASS_INDEXES,
	ENTRANCE_X,
	FLOOR_Y,
	GROUND_Y,
	SIDES,
	type Side,
	SLOT_COUNT,
	type TurretKey,
	WORLD_WIDTH,
} from "@tijdperk/sim/constants";
import { mirrorX } from "@tijdperk/sim/field";
import { ageOf } from "@tijdperk/sim/keys";
import { manifest } from "@tijdperk/sim/manifest";
import { t } from "../i18n/language.ts";
import type {
	MatchView,
	PlayerView,
	ProjectileView,
	TurretView,
	UnitView,
} from "../match/match-view.ts";
import type { Effect, Effects } from "./effects.ts";
import type { Painter, Point, Rect } from "./painter.ts";
import type { Viewport } from "./viewport.ts";

/** Source images grow with every age; this evens them out on screen. */
const AGE_SCALE = { cave: 1, knight: 1, medival: 0.75, miltary: 0.85, future: 0.76 } as const;
const BACKGROUNDS: readonly Point[] = [
	{ x: -1397, y: 168 },
	{ x: 1574, y: 169 },
];
const SLOT_BUTTON_SIZE = 32;
const SLOT_BUTTONS: readonly Point[] = [
	{ x: 44, y: -190 },
	{ x: 44, y: -260 },
	{ x: 44, y: -350 },
	{ x: 44, y: -443 },
];

/** Units that nobody trained look different. */
const ORIGIN_TINTS = { barbarian: "grey", militia: "sepia" } as const;

const DAMAGE_COLORS = {
	dealt: { normal: "#fff", counter: "#8dff7a" },
	taken: { normal: "#ffb3a7", counter: "#ff5a45" },
} as const;

/** What the pointer carries while building or selling turrets. */
export type Placement =
	{ readonly action: "build"; readonly key: TurretKey } | { readonly action: "sell" };

type Overlay = {
	readonly placement: Placement | null;
	readonly pointer: Point | null;
	readonly hoveredSlot: number | null;
	readonly hoveredUnit: UnitView["id"] | null;
};

/** The artwork of the oil is a plain black square, which shows now that it falls in many drops. */
const OIL_IMAGE = manifest.turrets.knight_3.projectileImage;

function drawOilDrop(context: CanvasRenderingContext2D): void {
	context.fillStyle = "#1d150c";
	context.beginPath();
	context.ellipse(0, 0, 4, 9, 0, 0, 2 * Math.PI);
	context.fill();
}

export function slotButton(side: Side, slot: number): Rect {
	const { x, y } = SLOT_BUTTONS[slot] ?? { x: 0, y: 0 };
	const left = side === 1 ? BASE_X[1] - x - SLOT_BUTTON_SIZE : BASE_X[0] + x;
	return { x: left, y: BASE_Y + y, width: SLOT_BUTTON_SIZE, height: SLOT_BUTTON_SIZE };
}

export function isSlotUsable(
	player: PlayerView,
	slot: number,
	action: Placement["action"],
): boolean {
	return player.base.slots[slot] === (action === "build" ? 0 : 1);
}

export class WorldRenderer {
	readonly #painter: Painter;
	readonly #viewport: Viewport;

	constructor(painter: Painter, viewport: Viewport) {
		this.#painter = painter;
		this.#viewport = viewport;
	}

	/** Slowly moving scenery behind the menus. */
	drawBackdrop(now: number): void {
		this.#painter.isolated((context) => {
			context.translate(-(Math.sin(now / 9000) * 300 + 500), this.#viewport.offsetY);
			this.#background();
		});
	}

	draw(view: MatchView, effects: Effects, overlay: Overlay): void {
		const { offsetX, offsetY, side } = this.#viewport;
		const shake = effects.cameraOffset;

		this.#painter.isolated((context) => {
			context.translate(shake.x - offsetX, shake.y + offsetY);
			if (side === 1) {
				context.translate(WORLD_WIDTH, 0);
				context.scale(-1, 1);
			}

			this.#background();
			this.#corpses(view);
			for (const base of SIDES) this.#base(view, base);
			this.#army(view, 1, overlay.hoveredUnit);
			this.#army(view, 0, overlay.hoveredUnit);
			this.#turrets(view);

			for (const base of SIDES) this.#spawnGlow(view, base, effects.spawnGlow[base]);
			for (const projectile of view.projectiles) this.#projectile(projectile);
			for (const effect of effects.list) this.#effect(effect);

			this.#slotButtons(view.players[side], overlay);
			this.#ghost(overlay);
		});
	}

	#corpses(view: MatchView): void {
		for (const unit of view.units) {
			if (unit.dying) this.#unit(unit, view, false);
		}
	}

	#army(view: MatchView, side: Side, hoveredUnit: Overlay["hoveredUnit"]): void {
		for (const unit of view.units) {
			if (unit.side === side && !unit.dying) this.#unit(unit, view, unit.id === hoveredUnit);
		}
	}

	#turrets(view: MatchView): void {
		for (const { base } of view.players) {
			for (const turret of base.turrets) if (turret) this.#turret(turret);
		}
	}

	/** Text stays readable when the world is mirrored. */
	#label(text: string, at: Point, options: Parameters<Painter["text"]>[2]): void {
		this.#painter.isolated((context) => {
			context.translate(at.x, at.y);
			if (this.#viewport.side === 1) context.scale(-1, 1);
			this.#painter.text(text, { x: 0, y: 0 }, options);
		});
	}

	#background(): void {
		for (const { x, y } of BACKGROUNDS) {
			this.#painter.isolated((context) => {
				context.translate(x, y);
				context.scale(0.5, 0.5);
				if (this.#painter.sprite("i:bg")) return;
				this.#painter.rect({ x: -2973, y: -400, width: 6200, height: 1140 }, "#9ccfe8");
			});
		}
	}

	#base(view: MatchView, side: Side): void {
		const player = view.players[side];
		const { base } = player;
		const age = AGES[player.age];

		const parts = [
			{ image: "base", x: 0, y: -123, isBuilt: true },
			{ image: "tb", x: 52, y: -261, isBuilt: base.slots[1] !== -1 },
			{ image: "tp", x: 64, y: -350, isBuilt: base.slots[2] !== -1 },
			{ image: "tt", x: 62, y: -458, isBuilt: base.slots[3] !== -1 },
		];

		this.#painter.isolated((context) => {
			context.translate(BASE_X[side], BASE_Y);
			if (side === 1) context.scale(-1, 1);

			for (const { image, x, y, isBuilt } of parts) {
				if (!isBuilt) continue;
				this.#painter.isolated(() => {
					context.translate(x, y);
					context.scale(0.5, 0.5);
					if (this.#painter.sprite(`i:${image}_${age}`) || image !== "base") return;
					this.#painter.rect({ x: -300, y: -110, width: 600, height: 360 }, "#8a7a68");
				});
			}
		});

		this.#baseHealth(player, side);
		if (view.rules.hasSchool) this.#researchLabels(player, side);
	}

	/** Lies on the ground below the base, where no tower, menu or panel covers it. */
	#baseHealth({ base }: PlayerView, side: Side): void {
		const health = Math.max(0, base.health);
		const bar = { x: BASE_X[side] - 100, y: FLOOR_Y + 1, width: 200, height: 18 };
		const filled = (bar.width * health) / base.maxHealth;
		// Both bars empty toward the edge of the field.
		const x = side === 1 ? bar.x + bar.width - filled : bar.x;

		this.#painter.rect(bar, "rgba(0,0,0,.5)");
		this.#painter.rect({ ...bar, x, width: filled }, "#d10000");
		this.#painter.outline(bar, "#000");

		const text = `${Math.round(health)} / ${base.maxHealth}`;
		this.#label(
			text,
			{ x: BASE_X[side], y: bar.y + 2 },
			{ size: 14, color: "#fff", align: "center" },
		);
	}

	/** Next to the tower; on the right they sit lower, below the menu. */
	#researchLabels(player: PlayerView, side: Side): void {
		const isMirrored = this.#viewport.side === 1;
		const screenX = isMirrored ? WORLD_WIDTH - BASE_X[side] : BASE_X[side];
		const isLeft = screenX < WORLD_WIDTH / 2;
		const labelX = isLeft ? screenX - 112 : screenX + 112;
		const x = isMirrored ? WORLD_WIDTH - labelX : labelX;
		const y = isLeft ? BASE_Y - 405 : BASE_Y - 272;
		const align = isLeft ? "left" : "right";

		for (const [index, line] of researchLines(player).entries()) {
			this.#label(line, { x, y: y + index * 17 }, { size: 14, color: "#fff", align });
		}
	}

	#unit(unit: UnitView, view: MatchView, isHovered: boolean): void {
		this.#painter.isolated((context) => {
			context.translate(unit.x, GROUND_Y);
			if (!unit.dying) this.#unitShadow(unit);
			this.#unitSprite(unit);
			if (unit.dying) return;

			if (view.players[unit.side].healing) this.#healingGlow();
			if (isHovered || unit.health < unit.maxHealth) this.#unitHealth(unit);
		});
	}

	/* These draw one part of a unit, with the origin at its feet. */

	#unitShadow({ key, side }: UnitView): void {
		const [scaleX, scaleY] = manifest.units[key].sprite.shadowScale;
		this.#painter.isolated((context) => {
			context.scale(side === 1 ? -scaleX : scaleX, scaleY);
			this.#painter.sprite("i:shadow");
		});
	}

	#unitSprite({ key, side, state, origin, anim }: UnitView): void {
		const { sprite, collider } = manifest.units[key];
		const isRight = side === 1;
		const ageScale = AGE_SCALE[AGES[ageOf(key)]];
		const [offsetX, offsetY] = sprite.offsets[state] ?? [0, 0];
		const { name, frame } = anim;
		const tint = origin && ORIGIN_TINTS[origin];

		this.#painter.isolated((context) => {
			context.scale(ageScale, ageScale);
			context.translate(isRight ? -offsetX : offsetX, offsetY);
			context.scale(sprite.scale[0], sprite.scale[1]);
			if (this.#painter.sprite(`u:${key}:${name}`, { frame, flip: isRight, tint })) return;

			const { width, height } = collider;
			const box = { x: -width, y: -height, width: width * 2, height: height * 2 };
			this.#painter.rect(box, isRight ? "#c0392b" : "#2c6fbf");
		});
	}

	#healingGlow(): void {
		this.#painter.isolated((context) => {
			context.translate(0, -74);
			context.scale(0.4, 0.4);
			this.#painter.sprite("i:heal");
		});
	}

	#unitHealth({ health, maxHealth }: UnitView): void {
		// Narrower than the space between two fighters, so their bars stay apart.
		const bar = { x: -19, y: -97, width: 38, height: 5 };
		const filled = (bar.width * Math.max(0, health)) / maxHealth;

		this.#painter.rect(bar, "rgba(150,150,150,.588)");
		this.#painter.rect({ ...bar, width: filled }, "#f00");
		this.#painter.outline(bar, "#000", 1);
	}

	#turret({ key, side, x, y, rotation, anim }: TurretView): void {
		const { scale, offset } = manifest.turrets[key].sprite;
		this.#painter.isolated((context) => {
			context.translate(x, y);
			if (side === 1) context.scale(-1, 1);
			context.rotate(rotation);
			context.scale(scale[0], scale[1]);

			const at = { x: offset[0], y: offset[1] };
			if (this.#painter.sprite(`t:${key}:${anim.name}`, { frame: anim.frame, offset: at })) return;

			this.#painter.rect({ x: -20, y: -20, width: 80, height: 40 }, "#444");
		});
	}

	#spawnGlow(view: MatchView, side: Side, strength: number): void {
		if (strength <= 0.01) return;

		const x = mirrorX(side, ENTRANCE_X[view.players[side].age]);
		this.#painter.isolated((context) => {
			context.translate(x, BASE_Y - 43);
			context.globalAlpha = strength;
			context.scale(0.5, 0.5);
			this.#painter.sprite("i:heal");
		});
	}

	#projectile({ kind, side, x, y, rotation = 0, image = "", anim, spent }: ProjectileView): void {
		if (spent || kind === "volley") return;

		const frame = anim?.frame ?? 0;
		this.#painter.isolated((context) => {
			context.translate(x, y);

			const flip = side === 1 ? -1 : 1;
			switch (kind) {
				case "shell":
					if (image === OIL_IMAGE) {
						drawOilDrop(context);
						return;
					}

					context.scale(flip, 1);
					context.rotate(rotation);
					context.scale(0.5, 0.5);
					this.#painter.sprite(`i:${image}`);
					return;
				case "shrapnel":
					context.scale(0.25, 0.25);
					this.#painter.sprite(`i:${image}`);
					return;
				case "bomb":
					context.rotate(rotation);
					context.translate(-1.574, 0.5);
					context.scale(0.7037, 0.7037);
					this.#painter.sprite("i:bomb");
					return;
				case "meteor":
					context.rotate(rotation);
					context.scale(0.5, 0.5);
					this.#painter.sprite("f:caveSp", { frame, offset: { x: -42.225, y: 0 } });
					return;
				case "arrow":
					context.translate(0, -17);
					context.rotate(rotation);
					context.scale(0.5, 0.5);
					this.#painter.sprite("f:arrowSp", { frame });
					return;
				case "plane":
					context.scale(0.5 * flip, 0.5);
					this.#painter.sprite("f:plane", { frame });
					return;
				default:
					kind satisfies never;
			}
		});
	}

	#effect(effect: Effect): void {
		this.#painter.isolated((context) => {
			switch (effect.kind) {
				case "gold":
					context.globalAlpha = effect.age < 1 ? 1 : Math.max(0, 2 - effect.age);
					this.#label(`+${effect.amount}`, effect, { size: 16, color: "#ffd700" });
					return;
				case "damage":
					this.#damageNumber(effect);
					return;
				case "blood":
					context.fillStyle = effect.color;
					context.beginPath();
					context.arc(effect.x, effect.y, effect.radius, 0, 2 * Math.PI);
					context.fill();
					return;
				case "smoke":
					context.translate(effect.x, effect.y);
					context.globalAlpha = Math.max(0, 1 - effect.age / 0.6) * 0.8;
					context.scale(0.25, 0.25);
					this.#painter.sprite("i:fireTrail");
					return;
				default:
					context.translate(effect.x, effect.y);
					if (effect.kind === "laser") context.translate(3, -636);
					context.scale(effect.scale, effect.scale);
					this.#painter.sprite(`f:${effect.kind}`, { frame: effect.anim.frame });
			}
		});
	}

	#damageNumber(damage: Effect & { kind: "damage" }): void {
		const { side, amount, isCounter } = damage;
		const colors = side === this.#viewport.side ? DAMAGE_COLORS.taken : DAMAGE_COLORS.dealt;
		const text = `-${Math.max(1, Math.round(amount))}`;

		this.#label(text, damage, {
			size: isCounter ? 20 : 14,
			color: isCounter ? colors.counter : colors.normal,
			align: "center",
		});
	}

	#slotButtons(player: PlayerView, { placement, hoveredSlot }: Overlay): void {
		if (!placement) return;
		for (let slot = 0; slot < SLOT_COUNT; slot++) {
			const isUsable = isSlotUsable(player, slot, placement.action);
			const button = slotButton(this.#viewport.side, slot);
			const usableColor = hoveredSlot === slot ? "#5a5a5a" : "#3b3b3b";
			this.#painter.rect(button, isUsable ? usableColor : "rgba(30,30,30,.45)");
			this.#painter.outline(button, isUsable ? "#bbb" : "#555", 1.5);
		}
	}

	#ghost({ placement, pointer }: Overlay): void {
		if (!placement || !pointer) return;
		this.#painter.isolated((context) => {
			context.translate(pointer.x, pointer.y);
			context.globalAlpha = 0.5;
			if (this.#viewport.side === 1) context.scale(-1, 1);

			if (placement.action === "sell") {
				this.#painter.sprite("i:sell");
				return;
			}

			context.scale(0.5, 0.5);
			this.#painter.sprite(`t:${placement.key}:attack`);
		});
	}
}

function researchLines({
	school,
	workshop,
	attackResearch,
	defenseResearch,
}: PlayerView): string[] {
	const lines: string[] = [];
	if (school) lines.push(t("hud.baseSchool", { level: school }));
	if (workshop) lines.push(t("hud.baseWorkshop", { level: workshop }));

	for (const unit of CLASS_INDEXES) {
		const parts: string[] = [];
		if (attackResearch[unit]) parts.push(`${t("hud.attack")} ${attackResearch[unit]}`);
		if (defenseResearch[unit]) parts.push(`${t("hud.defense")} ${defenseResearch[unit]}`);
		if (parts.length > 0) lines.push(`${t(`class.${unit}`)}: ${parts.join(", ")}`);
	}

	return lines;
}
