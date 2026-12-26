import type { Rules } from "@tijdperk/sim/balance";
import { type Command, nextSlotPrice, type Rejection } from "@tijdperk/sim/commands";
import {
	BASE_QUEUE_SIZE,
	CLASS_INDEXES,
	EVOLVE_XP,
	LAST_AGE,
	SCHOOL,
	type Side,
	SPECIAL_COOLDOWN_SECONDS,
	SUPER_SOLDIER,
	TURRET_TIERS,
} from "@tijdperk/sim/constants";
import { queueSize, unitPrice } from "@tijdperk/sim/economy";
import { turretKeyOf, unitKeyOf } from "@tijdperk/sim/keys";
import { idleLimit } from "@tijdperk/sim/school";
import { t } from "../i18n/language.ts";
import type { MatchView, PlayerView } from "../match/match-view.ts";
import { contains, type Painter, type Point, type Rect } from "./painter.ts";
import {
	ACTIVE_PLATE,
	drawPortrait,
	drawProgress,
	drawSchoolIcon,
	drawSchoolPanel,
	schoolPanelButtons,
	schoolPanelRect,
	TOO_EXPENSIVE,
} from "./school-panel.ts";
import type { Placement } from "./world-renderer.ts";

type Mode = "root" | "units" | "turrets" | "placing";

export type HudButton = {
	readonly rect: Rect;
	readonly hint: string;
	readonly isDisabled?: boolean;
	readonly hotkey?: string;
	/** Draws attention with a pulsing border. */
	readonly isHighlighted?: boolean;
	readonly price?: { readonly gold: number; readonly isAffordable: boolean };
	/** Buttons without an image of their own draw themselves. */
	readonly draw?: (isHovered: boolean) => void;
	readonly onClick: () => void;
};

type HudOptions = {
	readonly painter: Painter;
	readonly send: (command: Command) => void;
	readonly openMenu: () => void;
};

const WHITE = "#fff";
const YELLOW = "#ff0";
const GOLD_BORDER = "#e8c27a";
const WOOD = "#6b4423";
/** Color of XP that is enough for the next age. */
const EVOLVE_READY = "#8dff7a";
const BADGE = "rgba(0,0,0,.4)";
const SIZE = 68;
const TOP = 40;
const COLUMNS = [733, 813, 893, 973, 1053] as const;
const BACK_X = 1075;
const CANCEL: Rect = { x: 750, y: 11, width: 380, height: 90 };
const SPECIAL: Rect = { x: 1027, y: 145, width: 113, height: 50 };
const SCHOOL_BUTTON: Rect = { x: 822, y: 145, width: 113, height: 50 };
const MENU_BUTTON: Rect = { x: 1102, y: 598, width: 42, height: 42 };
const MESSAGE_MS = 2500;

const square = (x: number): Rect => ({ x, y: TOP, width: SIZE, height: SIZE });
const column = (index: number): Rect => square(COLUMNS[index] ?? BACK_X);
const priceFor = (player: PlayerView, gold: number) => ({
	gold,
	isAffordable: player.gold >= gold,
});
const formatNumber = (value: number) => String(Math.floor(value));

/** The in-game menu at the top of the screen, laid out like the original. */
export class Hud {
	readonly #options: HudOptions;
	#mode: Mode = "root";
	#placement: Placement | null = null;
	#isSchoolOpen = false;
	#message: { readonly text: string; readonly until: number } | null = null;

	constructor(options: HudOptions) {
		this.#options = options;
	}

	get placement(): Placement | null {
		return this.#placement;
	}

	reset(): void {
		this.#mode = "root";
		this.#placement = null;
		this.#isSchoolOpen = false;
		this.#message = null;
	}

	showRejection(reason: Rejection): void {
		this.#message = { text: t(`reject.${reason}`), until: performance.now() + MESSAGE_MS };
	}

	/** Goes back after a turret was placed or sold. */
	finishPlacement(): void {
		this.#mode = this.#placement?.action === "build" ? "turrets" : "root";
		this.#placement = null;
	}

	/** Is the point on the open school panel? */
	#isOnSchoolPanel(point: Point | null, player: PlayerView): boolean {
		return this.#isSchoolOpen && point !== null && contains(schoolPanelRect(player), point);
	}

	/** Returns false when the click was not on the menu. */
	click(point: Point, view: MatchView, side: Side): boolean {
		const button = this.#buttons(view, side).find(({ rect }) => contains(rect, point));
		if (!button) return this.#isOnSchoolPanel(point, view.players[side]);
		if (!button.isDisabled) button.onClick();
		return true;
	}

	/** Returns true when the pointer is over the menu, so the camera should not scroll. */
	draw(view: MatchView, side: Side, pointer: Point | null): boolean {
		const { painter } = this.#options;
		const { rules } = view;
		const player = view.players[side];
		const buttons = this.#buttons(view, side);
		const hovered = pointer ? buttons.find(({ rect }) => contains(rect, pointer)) : undefined;
		const isOnSchoolPanel = this.#isOnSchoolPanel(pointer, player);
		const text = this.#activeMessage() ?? hovered?.hint;

		painter.image("ui_grad", { x: 0, y: 0, width: 1152, height: 178 });
		painter.imageFit("ui_left", { x: -125, y: -25, width: 273, height: 178 });
		// Drawn first, because it hangs below the strip with the special.
		if (this.#isSchoolOpen) drawSchoolPanel(painter, player, isOnSchoolPanel ? text : undefined);
		this.#specialPanel(rules.hasSchool ? 125 : 0);
		painter.imageFit("ui_right", { x: 690, y: -10, width: 490, height: 153 });

		this.#menuBackground(player);
		for (const button of buttons) this.#button(button, button === hovered);

		this.#resources(player);
		this.#queue(player);
		if (rules.hasSchool) this.#idleClock(rules, player);

		if (text && !isOnSchoolPanel) {
			painter.text(text, { x: 163, y: 56 }, { size: 20, color: YELLOW });
		}

		return hovered !== undefined || isOnSchoolPanel;
	}

	#activeMessage(): string | undefined {
		const message = this.#message;
		return message && message.until > performance.now() ? message.text : undefined;
	}

	/** The strip below the menu; extra width makes room for the school button. */
	#specialPanel(extraWidth: number): void {
		const { painter } = this.#options;
		painter.imageFit("ui_right", { x: 898 - extraWidth, y: 59, width: 490, height: 153 });

		painter.rect(
			{ x: 900 - extraWidth, y: 103, width: 306 + extraWidth, height: 40 },
			"rgba(0,0,0,.31)",
		);

		painter.text(t("hud.special"), { x: 942, y: 154 }, { size: 20, color: WHITE });
	}

	#menuBackground(player: PlayerView): void {
		const { painter } = this.#options;
		const title = (text: string) =>
			painter.text(text, { x: 733, y: 3 }, { size: 22, color: WHITE });

		const background = (image: string, x: number) => {
			if (painter.imageCentered(image, { x, y: 74 }, 0.5)) return;
			painter.rect({ x: 733, y: TOP, width: 410, height: SIZE }, WOOD);
		};

		switch (this.#mode) {
			case "root":
				background("ui_root", 927);
				title(t("hud.menu"));
				return;
			case "units":
				background(`ui_units_${player.age}`, 938);
				title(t("hud.units"));
				return;
			case "turrets":
				background(`ui_tur_${player.age}`, 937);
				title(t("hud.turrets"));
				return;
			case "placing":
				if (painter.imageCentered("cancel", { x: 940, y: 56 }, 0.466495)) return;
				painter.rect(CANCEL, WOOD);
				painter.text(
					t("hud.cancel"),
					{ x: 940, y: 45 },
					{ size: 22, color: WHITE, align: "center" },
				);
				return;
			default:
				this.#mode satisfies never;
		}
	}

	#button(
		{ rect, isDisabled, draw, hotkey, price, isHighlighted }: HudButton,
		isHovered: boolean,
	): void {
		const { painter } = this.#options;
		if (draw) draw(isHovered);
		else if (isDisabled) painter.rect(rect, "rgba(0,0,0,.45)");
		else if (isHovered) painter.rect(rect, "rgba(255,255,255,.18)");

		if (isHighlighted) this.#highlight(rect);
		if (hotkey) this.#hotkeyBadge(rect, hotkey);
		if (price) this.#priceBadge(rect, price);
	}

	#highlight(rect: Rect): void {
		this.#options.painter.isolated((context) => {
			context.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 200);
			this.#options.painter.outline(rect, EVOLVE_READY, 5);
		});
	}

	#hotkeyBadge({ x, y }: Rect, hotkey: string): void {
		const { painter } = this.#options;
		const badge = { x: x + 3, y: y + 3, width: 9 + hotkey.length * 7, height: 16 };
		painter.rect(badge, BADGE);

		const at = { x: badge.x + badge.width / 2, y: badge.y + 2 };
		painter.text(hotkey, at, { size: 12, color: WHITE, align: "center" });
	}

	#priceBadge(
		{ x, y, width, height }: Rect,
		{ gold, isAffordable }: NonNullable<HudButton["price"]>,
	): void {
		const { painter } = this.#options;
		painter.rect({ x: x + 6, y: y + height - 21, width: width - 12, height: 16 }, BADGE);

		const at = { x: x + width / 2, y: y + height - 20 };
		painter.text(String(gold), at, {
			size: 13,
			color: isAffordable ? YELLOW : TOO_EXPENSIVE,
			align: "center",
		});
	}

	#buttons(view: MatchView, side: Side): HudButton[] {
		const player = view.players[side];
		const buttons = [this.#menuButton(), this.#specialButton(view.rules, player)];

		if (view.rules.hasSchool) buttons.push(this.#schoolButton(player));
		if (this.#isSchoolOpen) buttons.push(...this.#schoolPanelButtons(player));

		return [...buttons, ...this.#modeButtons(view.rules, player)];
	}

	#schoolPanelButtons(player: PlayerView): HudButton[] {
		const { painter, send } = this.#options;
		const close = () => {
			this.#isSchoolOpen = false;
		};

		return schoolPanelButtons({ painter, player, send, close });
	}

	#modeButtons(rules: Rules, player: PlayerView): HudButton[] {
		switch (this.#mode) {
			case "root":
				return this.#rootButtons(player);
			case "units":
				return [...this.#unitButtons(rules, player), this.#backButton()];
			case "turrets":
				return [...this.#turretButtons(rules, player), this.#backButton()];
			case "placing":
				return [{ rect: CANCEL, hint: "", onClick: () => this.finishPlacement() }];
			default:
				return this.#mode satisfies never;
		}
	}

	#open(mode: Mode): () => void {
		return () => {
			this.#mode = mode;
		};
	}

	#order(command: Command): () => void {
		return () => this.#options.send(command);
	}

	#place(placement: Placement): void {
		this.#placement = placement;
		this.#mode = "placing";
	}

	#backButton(): HudButton {
		return { rect: square(BACK_X), hint: t("hud.back"), onClick: this.#open("root") };
	}

	#rootButtons({ age, base, xp }: PlayerView): HudButton[] {
		const slotPrice = nextSlotPrice(base.slots);
		const isLastAge = age === LAST_AGE;
		return [
			{
				rect: column(0),
				hint: t("hud.trainUnits"),
				onClick: this.#open("units"),
			},
			{ rect: column(1), hint: t("hud.buildTurrets"), onClick: this.#open("turrets") },
			{
				rect: column(2),
				hint: t("hud.sellTurret"),
				onClick: () => this.#place({ action: "sell" }),
			},
			{
				rect: column(3),
				hint: Number.isFinite(slotPrice)
					? t("hud.addSlot", { gold: slotPrice })
					: t("hud.noMoreSlots"),
				onClick: this.#order({ type: "buySlot" }),
			},
			{
				rect: column(4),
				hint: isLastAge ? t("hud.lastAge") : t("hud.evolve", { xp: EVOLVE_XP[age] }),
				isDisabled: isLastAge,
				...(!isLastAge && { hotkey: "E" }),
				isHighlighted: xp >= EVOLVE_XP[age],
				onClick: this.#order({ type: "evolve" }),
			},
		];
	}

	#unitButtons(rules: Rules, player: PlayerView): HudButton[] {
		const superCost = rules.units[SUPER_SOLDIER].cost;
		const superHint = { name: t(`unit.${SUPER_SOLDIER}`), gold: superCost };
		return [
			...CLASS_INDEXES.map((unit) => {
				const name = t(`unit.${unitKeyOf(player.age, unit)}`);
				const gold = unitPrice(rules, player, unit);
				return {
					rect: column(unit),
					hint: t("hud.price", { name, gold }),
					hotkey: String(unit + 1),
					price: priceFor(player, gold),
					onClick: this.#order({ type: "train", unit }),
				};
			}),
			{
				rect: column(3),
				hint: player.age === LAST_AGE ? t("hud.price", superHint) : "",
				isDisabled: player.age !== LAST_AGE,
				...(player.age === LAST_AGE && { hotkey: "4", price: priceFor(player, superCost) }),
				onClick: this.#order({ type: "train", unit: "super_soldier" }),
			},
		];
	}

	#turretButtons(rules: Rules, player: PlayerView): HudButton[] {
		return TURRET_TIERS.map((tier) => {
			const key = turretKeyOf(player.age, tier);
			const { cost } = rules.turrets[key];
			return {
				rect: column(tier - 1),
				hint: t("hud.price", { name: t(`turret.${key}`), gold: cost }),
				price: priceFor(player, cost),
				onClick: () => {
					if (player.gold < cost) this.showRejection("notEnoughGold");
					else this.#place({ action: "build", key });
				},
			};
		});
	}

	#specialButton(rules: Rules, player: PlayerView): HudButton {
		return {
			rect: SPECIAL,
			hint: "",
			hotkey: "Q",
			isDisabled: player.specialCooldown > 0,
			onClick: this.#order({ type: "special" }),
			draw: (isHovered) => this.#drawSpecial(rules, player, isHovered),
		};
	}

	#drawSpecial(rules: Rules, { age, specialCooldown }: PlayerView, isHovered: boolean): void {
		const { painter } = this.#options;
		if (!painter.image(`ui_sp_${age}`, SPECIAL)) painter.rect(SPECIAL, "#7a3a10");

		if (specialCooldown <= 0) {
			if (isHovered) painter.rect(SPECIAL, "rgba(255,255,255,.15)");
			return;
		}

		const cooldown = SPECIAL_COOLDOWN_SECONDS * rules.knobs.specialCooldown;
		const progress = 1 - specialCooldown / cooldown;
		const percentage = `${Math.round(progress * 100)}%`;
		painter.rect(SPECIAL, "rgba(20,20,20,.75)");
		painter.rect({ x: 1029, y: 147, width: 109 * progress, height: 46 }, "rgba(84,150,220,.85)");
		painter.text(percentage, { x: 1083, y: 160 }, { size: 16, color: WHITE, align: "center" });
	}

	#schoolButton(player: PlayerView): HudButton {
		const onClick = () => {
			this.#isSchoolOpen = !this.#isSchoolOpen;
		};
		const draw = (isHovered: boolean) => this.#drawSchoolButton(player, isHovered);

		return { rect: SCHOOL_BUTTON, hint: "", onClick, draw };
	}

	#drawSchoolButton({ school, schoolBuildLeft }: PlayerView, isHovered: boolean): void {
		const { painter } = this.#options;
		const { x, y, height } = SCHOOL_BUTTON;
		const textX = x + 76;

		painter.goldFrame(SCHOOL_BUTTON);
		painter.isolated((context) => {
			context.translate(x + 26, y + height / 2);
			context.scale(0.75, 0.75);
			drawSchoolIcon(painter);
		});

		painter.rect({ x: x + 46, y: y + 6, width: 61, height: height - 12 }, ACTIVE_PLATE);
		const title = { size: 14, color: WHITE, align: "center" } as const;
		painter.text(t("hud.school"), { x: textX, y: y + 9 }, title);

		if (schoolBuildLeft > 0) {
			const progress = 1 - schoolBuildLeft / SCHOOL.buildSeconds;
			drawProgress(painter, { x: x + 51, y: y + 29, width: 51, height: 10 }, progress);
		} else {
			const status = school ? t("hud.level", { level: school }) : t("hud.build");
			const style = { size: 13, color: YELLOW, align: "center" } as const;
			painter.text(status, { x: textX, y: y + 26 }, style);
		}

		if (isHovered || this.#isSchoolOpen) painter.rect(SCHOOL_BUTTON, "rgba(255,255,255,.18)");
	}

	#menuButton(): HudButton {
		const draw = (isHovered: boolean) => this.#drawMenuButton(isHovered);
		return { rect: MENU_BUTTON, hint: "", onClick: this.#options.openMenu, draw };
	}

	#drawMenuButton(isHovered: boolean): void {
		const { painter } = this.#options;
		const { x, y, width, height } = MENU_BUTTON;

		painter.isolated((context) => {
			context.fillStyle = isHovered ? "rgba(60,40,20,.95)" : "rgba(40,25,10,.8)";
			context.strokeStyle = GOLD_BORDER;
			context.lineWidth = 2;
			context.beginPath();
			context.roundRect(x, y, width, height, 8);
			context.fill();
			context.stroke();

			for (let line = 0; line < 3; line++) {
				painter.rect({ x: x + 11, y: y + 10 + line * 9, width: 20, height: 4 }, "#f2e6c9");
			}
		});
	}

	/** The XP and the evolve button light up as soon as the next age is affordable. */
	#resources({ gold, xp, age }: PlayerView): void {
		const { painter } = this.#options;
		if (!painter.image("coin", { x: 7, y: 16, width: 20, height: 20 })) {
			painter.circle({ x: 17, y: 26 }, 9, "#ffd700");
		}

		painter.text(formatNumber(gold), { x: 32, y: 14 }, { size: 18, color: YELLOW });
		painter.text(t("hud.exp"), { x: 6, y: 45 }, { size: 18, color: "#000", shadow: false });

		painter.text(
			formatNumber(xp),
			{ x: 44, y: 45 },
			{ size: 18, color: xp >= EVOLVE_XP[age] ? EVOLVE_READY : "#f00" },
		);
	}

	#queue(player: PlayerView): void {
		const size = Math.max(BASE_QUEUE_SIZE, queueSize(player));
		// A longer queue gets smaller boxes, so the training bar keeps its room.
		const pitch = Math.min(32, 208 / size);
		const left = 690 - size * pitch;

		for (let index = 0; index < size; index++) {
			const box = { x: left + index * pitch, y: 14, width: pitch - 4, height: pitch - 4 };
			this.#queueBox(box, player.queue[index]);
		}

		this.#trainingBar(player, { x: 152, y: 14, width: left - 158, height: 16 });
	}

	#queueBox(box: Rect, unit: PlayerView["queue"][number] | undefined): void {
		const { painter } = this.#options;
		if (unit) {
			painter.rect(box, "rgba(255,255,255,.588)");
			drawPortrait(painter, unit.key, box);
		}
		painter.outline(box, "#000");
	}

	#trainingBar(player: PlayerView, bar: Rect): void {
		const { painter } = this.#options;
		const { queue, training, waitingForSpace, trainElapsed, trainDuration } = player;
		const progress = training && trainDuration ? Math.min(1, trainElapsed / trainDuration) : 0;
		drawProgress(painter, bar, progress);

		const [next] = queue;
		if (!training || !next) return;

		const label = waitingForSpace
			? t("hud.waitingForSpace")
			: t("hud.training", { name: t(`unit.${next.key}`) });
		painter.text(label, { x: 163, y: 33 }, { size: 16, color: "#f00" });
	}

	/** Counts down to barbarians or militia while the player has nothing on the field. */
	#idleClock(rules: Rules, { idleSeconds, idleOutcome }: PlayerView): void {
		if (idleSeconds <= 0) return;

		const { painter } = this.#options;
		const limit = idleLimit(rules, idleOutcome);
		const left = Math.max(0, limit - idleSeconds);
		const isMilitia = idleOutcome === "militia";
		const width = 180;
		const color = isMilitia ? "#3f8f4a" : left < 5 ? "#b08a4a" : "#8a8a8a";

		painter.rect({ x: 163, y: 84, width: width + 4, height: 20 }, "rgba(0,0,0,.35)");
		painter.rect({ x: 165, y: 86, width: (width * left) / limit, height: 16 }, color);

		const text = t(isMilitia ? "hud.militiaIn" : "hud.barbariansIn", { seconds: Math.ceil(left) });
		painter.text(text, { x: 167 + width / 2, y: 88 }, { size: 12, color: WHITE, align: "center" });
	}
}
