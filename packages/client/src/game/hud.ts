import { type Rules, turretKeyOf, unitKeyOf } from "@tijdperk/sim/balance";
import { type Command, nextSlotPrice, type Rejection, researchPrice, schoolSalePrice } from "@tijdperk/sim/commands";
import {
	BASE_QUEUE_SIZE,
	type ClassIndex,
	EVOLVE_XP,
	LAST_AGE,
	SCHOOL,
	type Side,
	SPECIAL_COOLDOWN_SECONDS,
	SUPER_SOLDIER,
	type TurretTier,
} from "@tijdperk/sim/constants";
import { queueSize, schoolPrice, unitPrice, workshopPrice } from "@tijdperk/sim/economy";
import { idleLimit } from "@tijdperk/sim/school";
import { t } from "../i18n/language.ts";
import type { MatchView, PlayerView } from "../match/match-view.ts";
import { contains, type Painter, type Point, type Rect } from "./painter.ts";
import type { Placement } from "./world-renderer.ts";

type Mode = "root" | "units" | "turrets" | "research" | "placing";

type HudButton = {
	readonly rect: Rect;
	readonly hint: string;
	readonly isDisabled?: boolean;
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
const SIZE = 68;
const TOP = 40;
const COLUMNS = [733, 813, 893, 973, 1053] as const;
const BACK_X = 1075;
const CANCEL: Rect = { x: 750, y: 11, width: 380, height: 90 };
const SPECIAL: Rect = { x: 1027, y: 145, width: 113, height: 50 };
const SCHOOL_BUTTON: Rect = { x: 1027, y: 222, width: 113, height: 46 };
const MENU_BUTTON: Rect = { x: 1102, y: 598, width: 42, height: 42 };
const CLASSES = [0, 1, 2] as const satisfies readonly ClassIndex[];
const TIERS = [1, 2, 3] as const satisfies readonly TurretTier[];
const MESSAGE_MS = 2500;

const square = (x: number): Rect => ({ x, y: TOP, width: SIZE, height: SIZE });
const column = (index: number): Rect => square(COLUMNS[index] ?? BACK_X);
const formatNumber = (value: number) => String(Math.floor(value));

/** The in-game menu at the top of the screen, laid out like the original. */
export class Hud {
	readonly #options: HudOptions;
	#mode: Mode = "root";
	#placement: Placement | null = null;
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

	/** True when the pointer is over the menu, so the camera should not scroll. */
	covers(point: Point, view: MatchView): boolean {
		return view.rules.hasSchool && point.x > 895 && point.y < 285;
	}

	/** Returns false when the click was not on the menu. */
	click(point: Point, view: MatchView, side: Side): boolean {
		const button = this.#buttons(view, side).find(({ rect }) => contains(rect, point));
		if (!button) return false;
		if (!button.isDisabled) button.onClick();
		return true;
	}

	draw(view: MatchView, side: Side, pointer: Point | null): boolean {
		const { painter } = this.#options;
		const player = view.players[side];
		const buttons = this.#buttons(view, side);
		const hovered = pointer ? buttons.find(({ rect }) => contains(rect, pointer)) : undefined;

		painter.image("ui_grad", { x: 0, y: 0, width: 1152, height: 178 });
		painter.imageFit("ui_left", { x: -125, y: -25, width: 273, height: 178 });
		if (view.rules.hasSchool) this.#panel(134, t("hud.school"));
		this.#panel(59, t("hud.special"));
		painter.imageFit("ui_right", { x: 690, y: -10, width: 490, height: 153 });
		this.#menuBackground(player);
		for (const button of buttons) this.#button(button, button === hovered);
		this.#resources(player);
		this.#queue(player);
		if (view.rules.hasSchool) this.#idleClock(view.rules, player);
		const now = performance.now();
		const text = this.#message && this.#message.until > now ? this.#message.text : hovered?.hint;
		if (text) painter.text(text, { x: 163, y: 56 }, { size: 20, color: YELLOW });
		return hovered !== undefined;
	}

	#panel(top: number, label: string): void {
		const { painter } = this.#options;
		painter.imageFit("ui_right", { x: 898, y: top, width: 490, height: 153 });
		painter.rect({ x: 900, y: top + 44, width: 306, height: 40 }, "rgba(0,0,0,.31)");
		painter.text(label, { x: 942, y: top + 95 }, { size: 20, color: WHITE });
	}

	#menuBackground(player: PlayerView): void {
		const { painter } = this.#options;
		const title = (text: string) => painter.text(text, { x: 733, y: 3 }, { size: 22, color: WHITE });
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
			case "research": {
				background(`ui_units_${player.age}`, 938);
				const limit = player.school + SCHOOL.extraResearch;
				title(t("hud.researchTitle", { used: player.researchPerAge[player.age], limit }));
				return;
			}
			case "placing":
				if (painter.imageCentered("cancel", { x: 940, y: 56 }, 0.466495)) return;
				painter.rect(CANCEL, WOOD);
				painter.text(t("hud.cancel"), { x: 940, y: 45 }, { size: 22, color: WHITE, align: "center" });
				return;
			default:
				this.#mode satisfies never;
		}
	}

	#button({ rect, isDisabled, draw }: HudButton, isHovered: boolean): void {
		if (draw) {
			draw(isHovered);
			return;
		}
		const { painter } = this.#options;
		if (isDisabled) painter.rect(rect, "rgba(0,0,0,.45)");
		else if (isHovered) painter.rect(rect, "rgba(255,255,255,.18)");
	}

	#buttons(view: MatchView, side: Side): HudButton[] {
		const player = view.players[side];
		const always = [this.#menuButton(), this.#specialButton(view.rules, player)];
		if (view.rules.hasSchool) always.push(this.#schoolButton(player));
		return [...always, ...this.#modeButtons(view.rules, player)];
	}

	#modeButtons(rules: Rules, player: PlayerView): HudButton[] {
		switch (this.#mode) {
			case "root":
				return this.#rootButtons(player);
			case "units":
				return [...this.#unitButtons(rules, player), this.#backButton()];
			case "turrets":
				return [...this.#turretButtons(rules, player), this.#backButton()];
			case "research":
				return [...this.#researchButtons(player), this.#backButton()];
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

	#rootButtons({ age, base }: PlayerView): HudButton[] {
		const slotPrice = nextSlotPrice(base.slots);
		const isLastAge = age === LAST_AGE;
		return [
			{ rect: column(0), hint: t("hud.trainUnits"), onClick: this.#open("units") },
			{ rect: column(1), hint: t("hud.buildTurrets"), onClick: this.#open("turrets") },
			{ rect: column(2), hint: t("hud.sellTurret"), onClick: () => this.#place({ action: "sell" }) },
			{
				rect: column(3),
				hint: Number.isFinite(slotPrice) ? t("hud.addSlot", { gold: slotPrice }) : t("hud.noMoreSlots"),
				onClick: this.#order({ type: "buySlot" }),
			},
			{
				rect: column(4),
				hint: isLastAge ? t("hud.lastAge") : t("hud.evolve", { xp: EVOLVE_XP[age] }),
				isDisabled: isLastAge,
				onClick: this.#order({ type: "evolve" }),
			},
		];
	}

	#unitButtons(rules: Rules, player: PlayerView): HudButton[] {
		const superHint = { name: t(`unit.${SUPER_SOLDIER}`), gold: rules.units[SUPER_SOLDIER].cost };
		return [
			...CLASSES.map((unit) => {
				const name = t(`unit.${unitKeyOf(player.age, unit)}`);
				return {
					rect: column(unit),
					hint: t("hud.price", { name, gold: unitPrice(rules, player, unit) }),
					onClick: this.#order({ type: "train", unit }),
				};
			}),
			{
				rect: column(3),
				hint: player.age === LAST_AGE ? t("hud.price", superHint) : "",
				isDisabled: player.age !== LAST_AGE,
				onClick: this.#order({ type: "train", unit: "super_soldier" }),
			},
		];
	}

	#turretButtons(rules: Rules, player: PlayerView): HudButton[] {
		return TIERS.map((tier) => {
			const key = turretKeyOf(player.age, tier);
			const { cost } = rules.turrets[key];
			return {
				rect: column(tier - 1),
				hint: t("hud.price", { name: t(`turret.${key}`), gold: cost }),
				onClick: () => {
					if (player.gold < cost) this.showRejection("notEnoughGold");
					else this.#place({ action: "build", key });
				},
			};
		});
	}

	#researchButtons(player: PlayerView): HudButton[] {
		const x = COLUMNS[3];
		const { school, workshop } = player;
		const nextWorkshop = {
			level: workshop + 1,
			gold: workshopPrice(player),
			speed: SCHOOL.workshopSpeed * 100,
			queue: SCHOOL.workshopQueue,
		};
		const workshopHint = () => {
			if (workshop >= SCHOOL.workshopMax) return t("hud.workshopMax");
			if (school < SCHOOL.workshopSchoolLevel) {
				return t("hud.workshopNeedsSchool", { level: SCHOOL.workshopSchoolLevel });
			}
			return t("hud.workshopBuy", nextWorkshop);
		};
		const schoolHint = () => {
			if (school >= SCHOOL.maxLevel) return t("hud.schoolMax");
			const gold = schoolPrice(player.age, school);
			return t("hud.schoolUpgrade", { level: school + 1, gold, count: school + 1 + SCHOOL.extraResearch });
		};
		const small = [
			{
				label: t("hud.schoolButton"),
				hint: schoolHint(),
				isDim: school >= SCHOOL.maxLevel,
				onClick: this.#order({ type: "school" }),
			},
			{
				label: t("hud.workshopButton"),
				hint: workshopHint(),
				isDim: workshop >= SCHOOL.workshopMax || school < SCHOOL.workshopSchoolLevel,
				onClick: this.#order({ type: "workshop" }),
			},
			{
				label: t("hud.sellButton"),
				hint: school ? t("hud.schoolSell", { gold: schoolSalePrice(player) }) : "",
				isDim: !school,
				onClick: () => {
					this.#options.send({ type: "sellSchool" });
					this.#mode = "root";
				},
			},
		];
		return [
			...CLASSES.flatMap((unit) => [
				this.#researchButton(player, { type: "research", unit, kind: "attack" }),
				this.#researchButton(player, { type: "research", unit, kind: "defense" }),
			]),
			...small.map(({ label, hint, isDim, onClick }, row): HudButton => {
				const rect = { x: x + 3, y: 42 + row * 22, width: 62, height: 20 };
				return { rect, hint, onClick, draw: (isHovered) => this.#smallButton(rect, label, { isDim, isHovered }) };
			}),
		];
	}

	#smallButton(rect: Rect, label: string, { isDim, isHovered }: { isDim: boolean; isHovered: boolean }): void {
		const { painter } = this.#options;
		painter.rect(rect, isHovered && !isDim ? "#8a5a2b" : "#5b3a1c");
		painter.outline(rect, GOLD_BORDER, 1.5);
		const at = { x: rect.x + rect.width / 2, y: rect.y + 4 };
		painter.text(label, at, { size: 11, color: isDim ? "#999" : WHITE, align: "center" });
	}

	#researchButton(player: PlayerView, command: Command & { type: "research" }): HudButton {
		const { painter } = this.#options;
		const { unit, kind } = command;
		const isDefense = kind === "defense";
		const level = (isDefense ? player.defenseResearch : player.attackResearch)[unit];
		const limit = player.school + SCHOOL.extraResearch;
		const isFull = level >= SCHOOL.researchMax;
		const isLimited = player.researchPerAge[player.age] >= limit;
		const name = `${t(`class.${unit}`)} ${t(`hud.${kind}`)}`;
		const hint = () => {
			if (isFull) return t("hud.researchMax", { name });
			if (isLimited) return t("hud.researchLimit", { count: limit });
			return t("hud.research", {
				name,
				bonus: Math.round(SCHOOL.researchBonus[unit] * 100),
				xp: researchPrice(player.age, level),
				increase: Math.round(SCHOOL.researchPriceIncrease * 100),
			});
		};
		const rect = { x: COLUMNS[unit], y: TOP + (isDefense ? 34 : 0), width: SIZE, height: 34 };
		const draw = (isHovered: boolean) => {
			const isDim = isFull || isLimited;
			const { x, y } = rect;
			const shade = isDim ? "rgba(0,0,0,.35)" : isHovered ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.12)";
			painter.rect({ x: x + 4, y: y + 2, width: 60, height: 30 }, shade);
			painter.rect({ x: x + 4, y: y + (isDefense ? 20 : 2), width: 60, height: 12 }, "rgba(0,0,0,.55)");
			const at = { x: x + 34, y: y + (isDefense ? 19 : 1) };
			painter.text(t(`hud.${kind}`), at, { size: 10, color: WHITE, align: "center" });
			for (let pip = 0; pip < SCHOOL.researchMax; pip++) {
				const color = isDefense ? "#5aa0e6" : "#f0c419";
				const dot = { x: x + 20 + pip * 9, y: y + (isDefense ? 12 : 16), width: 7, height: 6 };
				painter.rect(dot, pip < level ? color : "rgba(0,0,0,.35)");
			}
		};
		return { rect, hint: hint(), onClick: this.#order(command), draw };
	}

	#specialButton(rules: Rules, { age, specialCooldown }: PlayerView): HudButton {
		const { painter } = this.#options;
		const isDisabled = specialCooldown > 0;
		const draw = (isHovered: boolean) => {
			if (!painter.image(`ui_sp_${age}`, SPECIAL)) painter.rect(SPECIAL, "#7a3a10");
			if (!isDisabled) {
				if (isHovered) painter.rect(SPECIAL, "rgba(255,255,255,.15)");
				return;
			}
			const progress = 1 - specialCooldown / (SPECIAL_COOLDOWN_SECONDS * rules.knobs.specialCooldown);
			painter.rect(SPECIAL, "rgba(20,20,20,.75)");
			painter.rect({ x: 1029, y: 147, width: 109 * progress, height: 46 }, "rgba(84,150,220,.85)");
			const at = { x: 1083, y: 160 };
			painter.text(`${Math.round(progress * 100)}%`, at, { size: 16, color: WHITE, align: "center" });
		};
		return { rect: SPECIAL, hint: "", isDisabled, onClick: this.#order({ type: "special" }), draw };
	}

	#schoolButton(player: PlayerView): HudButton {
		const { painter } = this.#options;
		const { school, schoolBuildLeft, age, gold } = player;
		const isBuilding = schoolBuildLeft > 0;
		const price = schoolPrice(age, school);
		const hint = () => {
			if (isBuilding) return t("hud.schoolBuilding");
			return school ? t("hud.schoolOpen") : t("hud.schoolBuild", { gold: price, seconds: SCHOOL.buildSeconds });
		};
		const status = () => {
			if (isBuilding) return t("hud.building");
			return school ? t("hud.level", { level: school }) : t("hud.build");
		};
		const draw = (isHovered: boolean) => {
			const { x, y, width, height } = SCHOOL_BUTTON;
			painter.rect(SCHOOL_BUTTON, isHovered ? "#8a5a2b" : WOOD);
			painter.outline({ x: x + 1, y: y + 1, width: width - 2, height: height - 2 }, GOLD_BORDER);
			this.#schoolIcon({ x: x + 26, y: y + 20 });
			painter.text(status(), { x: x + 76, y: y + 7 }, { size: 14, color: WHITE, align: "center" });
			const isMax = school >= SCHOOL.maxLevel;
			const color = !isBuilding && !isMax && gold < price ? "#ff8a7a" : "#ffd84a";
			const detail = isBuilding ? `${Math.ceil(schoolBuildLeft)}s` : isMax ? t("hud.max") : String(price);
			painter.text(detail, { x: x + 76, y: y + 25 }, { size: 13, color, align: "center" });
		};
		const onClick = school ? this.#open("research") : this.#order({ type: "school" });
		return { rect: SCHOOL_BUTTON, hint: hint(), onClick, draw };
	}

	#schoolIcon({ x, y }: Point): void {
		const { painter } = this.#options;
		painter.isolated((context) => {
			context.translate(x, y);
			context.scale(0.8, 0.8);
			context.fillStyle = "#f2ead2";
			context.beginPath();
			context.moveTo(-20, 0);
			context.lineTo(0, -14);
			context.lineTo(20, 0);
			context.closePath();
			context.fill();
			painter.rect({ x: -15, y: 0, width: 30, height: 16 }, "#f2ead2");
			for (const pillar of [-9, 0, 9]) painter.rect({ x: pillar - 2, y: 4, width: 4, height: 12 }, "#6b6b6b");
		});
	}

	#menuButton(): HudButton {
		const { painter, openMenu } = this.#options;
		const draw = (isHovered: boolean) => {
			painter.isolated((context) => {
				const { x, y, width, height } = MENU_BUTTON;
				context.fillStyle = isHovered ? "rgba(60,40,20,.95)" : "rgba(40,25,10,.8)";
				context.strokeStyle = GOLD_BORDER;
				context.lineWidth = 2;
				context.beginPath();
				context.roundRect(x, y, width, height, 8);
				context.fill();
				context.stroke();
				for (let line = 0; line < 3; line++)
					painter.rect({ x: x + 11, y: y + 10 + line * 9, width: 20, height: 4 }, "#f2e6c9");
			});
		};
		return { rect: MENU_BUTTON, hint: "", onClick: openMenu, draw };
	}

	#resources({ gold, xp }: PlayerView): void {
		const { painter } = this.#options;
		if (!painter.image("coin", { x: 7, y: 16, width: 20, height: 20 })) painter.circle({ x: 17, y: 26 }, 9, "#ffd700");
		painter.text(formatNumber(gold), { x: 32, y: 14 }, { size: 18, color: YELLOW });
		painter.text(t("hud.exp"), { x: 6, y: 45 }, { size: 18, color: "#000", shadow: false });
		painter.text(formatNumber(xp), { x: 44, y: 45 }, { size: 18, color: "#f00" });
	}

	#queue(player: PlayerView): void {
		const { painter } = this.#options;
		const { queue, training, waitingForSpace, trainElapsed, trainDuration } = player;
		const size = Math.max(BASE_QUEUE_SIZE, queueSize(player));
		// A longer queue gets smaller boxes, so it stays left of the menu.
		const pitch = Math.min(20, 130 / size);
		for (let index = 0; index < size; index++) {
			const box = { x: 590 + index * pitch, y: 14, width: pitch - 4, height: 16 };
			if (index < queue.length) painter.rect(box, "rgba(255,255,255,.588)");
			painter.outline(box, "#000");
		}
		const bar = { x: 152, y: 14, width: 432, height: 16 };
		const progress = training && trainDuration ? Math.min(1, trainElapsed / trainDuration) : 0;
		painter.rect({ ...bar, width: bar.width * progress }, "#ff0001");
		painter.outline(bar, "#000");
		const [next] = queue;
		if (!training || !next) return;
		const label = waitingForSpace ? t("hud.waitingForSpace") : t("hud.training", { name: t(`unit.${next.key}`) });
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
