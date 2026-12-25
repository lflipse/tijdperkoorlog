import { type Command, researchPrice, schoolSalePrice } from "@tijdperk/sim/commands";
import {
	CLASS_INDEXES,
	type ClassIndex,
	SCHOOL,
	UNIT_CLASSES,
	UNIT_KEYS,
	type UnitKey,
} from "@tijdperk/sim/constants";
import { schoolPrice, workshopPrice } from "@tijdperk/sim/economy";
import { ageOf, unitKeyOf } from "@tijdperk/sim/keys";
import {
	researchBlocker,
	researchLevels,
	researchLimit,
	schoolBlocker,
	workshopBlocker,
} from "@tijdperk/sim/school";
import { t } from "../i18n/language.ts";
import type { PlayerView } from "../match/match-view.ts";
import type { HudButton } from "./hud.ts";
import type { Painter, Point, Rect } from "./painter.ts";

type Icon =
	| "school"
	| "workshop"
	| "sell"
	| { readonly unit: ClassIndex; readonly kind: "attack" | "defense" };

type Card = {
	readonly rect: Rect;
	readonly icon: Icon;
	readonly title: string;
	readonly detail: string;
	/** A price in gold or XP (negative when you get it back), or a text when there is nothing to buy. */
	readonly price: { readonly currency: "gold" | "xp"; readonly amount: number } | string;
	/** Bought and maximum levels, drawn as dots. */
	readonly levels?: readonly [bought: number, max: number];
	/** 0 to 1 while something is under construction. */
	readonly progress?: number;
	readonly isLocked: boolean;
	readonly hint: string;
	readonly command: Command;
};

const CARD = { width: 144, height: 62, gap: 4 } as const;
/** Thickness of the wooden frame. */
const FRAME = 10;
const HEADER = FRAME + 30;
const FOOTER = FRAME + 24;
/** Lines up with the menu above it and runs off the right side of the screen, like the other panels. */
const PANEL = { x: 692, y: 206, width: 460 } as const;
const GOLD = "#f3dc29";
/** Behind the text of a button that works; grey means locked. */
export const ACTIVE_PLATE = "#74431a";
/** Color of a price that the player cannot pay yet. */
export const TOO_EXPENSIVE = "#ff8a7a";
const SILHOUETTE = "#2f2f2f";
const OUTLINE = "#24180f";

function cardRect(column: number, row: number, columns = 1): Rect {
	return {
		x: PANEL.x + FRAME + 5 + column * (CARD.width + CARD.gap),
		y: PANEL.y + HEADER + row * (CARD.height + CARD.gap),
		width: columns * (CARD.width + CARD.gap) - CARD.gap,
		height: CARD.height,
	};
}

/** Without a school there is only one thing to do: build it. */
export function schoolPanelRect({ school }: PlayerView): Rect {
	const rows = school ? 3 : 1;
	return { ...PANEL, height: HEADER + rows * (CARD.height + CARD.gap) + FOOTER };
}

type ResearchKind = "attack" | "defense";

function researchHint(player: PlayerView, unit: ClassIndex, kind: ResearchKind): string {
	const name = `${t(`class.${unit}`)} ${t(`hud.${kind}`)}`;
	const blocker = researchBlocker(player, { unit, kind });
	if (blocker === "maxReached") return t("hud.researchMax", { name });
	if (blocker === "researchLimit") {
		return t("hud.researchLimit", { count: researchLimit(player.school) });
	}

	return t("hud.research", {
		name,
		bonus: researchBonus(unit),
		xp: researchPrice(player.age, researchLevels(player, kind)[unit]),
		increase: Math.round(SCHOOL.researchPriceIncrease * 100),
	});
}

/** In percent per level. */
function researchBonus(unit: ClassIndex): number {
	return Math.round(SCHOOL.researchBonus[unit] * 100);
}

function researchCard(player: PlayerView, unit: ClassIndex, kind: ResearchKind): Card {
	const isDefense = kind === "defense";
	const level = researchLevels(player, kind)[unit];
	const blocker = researchBlocker(player, { unit, kind });
	const price = { currency: "xp", amount: researchPrice(player.age, level) } as const;

	return {
		rect: cardRect(unit, isDefense ? 1 : 0),
		icon: { unit, kind },
		title: t(isDefense ? "stat.health" : "stat.damage"),
		detail: `+${researchBonus(unit)}%`,
		levels: [level, SCHOOL.researchMax],
		price: blocker === "maxReached" ? t("hud.max") : price,
		isLocked: blocker !== null,
		hint: researchHint(player, unit, kind),
		command: { type: "research", unit, kind },
	};
}

function schoolHint(player: PlayerView): string {
	const { age, school } = player;
	const blocker = schoolBlocker(player);
	if (blocker === "alreadyBuilding") return t("hud.schoolBuilding");
	if (blocker === "maxReached") return t("hud.schoolMax");

	const gold = schoolPrice(age, school);
	const level = school + 1;
	return school
		? t("hud.schoolUpgrade", { level, gold, count: researchLimit(level) })
		: t("hud.schoolBuild", { gold, seconds: SCHOOL.buildSeconds });
}

/** While the school is under construction its price makes way for the time left. */
function schoolCardPrice(player: PlayerView): Card["price"] {
	const { age, school, schoolBuildLeft } = player;
	const blocker = schoolBlocker(player);
	if (blocker === "alreadyBuilding") return `${Math.ceil(schoolBuildLeft)}s`;
	if (blocker === "maxReached") return t("hud.max");

	return { currency: "gold", amount: schoolPrice(age, school) };
}

function schoolCard(player: PlayerView): Card {
	const { school, schoolBuildLeft } = player;
	const blocker = schoolBlocker(player);
	const isBuilding = blocker === "alreadyBuilding";
	const nextLevel = Math.min(school + 1, SCHOOL.maxLevel);

	return {
		rect: school ? cardRect(0, 2) : cardRect(0, 0, 3),
		icon: "school",
		title: school ? t("hud.baseSchool", { level: nextLevel }) : t("school.build"),
		detail: t(school ? "school.moreResearch" : "school.about"),
		price: schoolCardPrice(player),
		...(isBuilding && { progress: 1 - schoolBuildLeft / SCHOOL.buildSeconds }),
		isLocked: blocker !== null,
		hint: schoolHint(player),
		command: { type: "school" },
	};
}

const WORKSHOP_SPEED = SCHOOL.workshopSpeed * 100;
const WORKSHOP_NEEDS = { level: SCHOOL.workshopSchoolLevel };

function workshopHint(player: PlayerView): string {
	const blocker = workshopBlocker(player);
	if (blocker === "maxReached") return t("hud.workshopMax");
	if (blocker === "needsSchool") return t("hud.workshopNeedsSchool", WORKSHOP_NEEDS);

	return t("hud.workshopBuy", {
		level: player.workshop + 1,
		gold: workshopPrice(player),
		speed: WORKSHOP_SPEED,
		queue: SCHOOL.workshopQueue,
	});
}

function workshopCardPrice(player: PlayerView): Card["price"] {
	const blocker = workshopBlocker(player);
	if (blocker === "maxReached") return t("hud.max");
	if (blocker === "needsSchool") return t("school.needs", WORKSHOP_NEEDS);

	return { currency: "gold", amount: workshopPrice(player) };
}

function workshopCard(player: PlayerView): Card {
	const nextLevel = Math.min(player.workshop + 1, SCHOOL.workshopMax);

	return {
		rect: cardRect(1, 2),
		icon: "workshop",
		title: t("hud.baseWorkshop", { level: nextLevel }),
		detail: t("school.faster", { speed: WORKSHOP_SPEED }),
		price: workshopCardPrice(player),
		isLocked: workshopBlocker(player) !== null,
		hint: workshopHint(player),
		command: { type: "workshop" },
	};
}

function sellCard(player: PlayerView): Card {
	const gold = schoolSalePrice(player);
	return {
		rect: cardRect(2, 2),
		icon: "sell",
		title: t("school.sell"),
		detail: t("school.oneLevel"),
		price: { currency: "gold", amount: -gold },
		isLocked: false,
		hint: t("hud.schoolSell", { gold }),
		command: { type: "sellSchool" },
	};
}

function schoolCards(player: PlayerView): Card[] {
	if (!player.school) return [schoolCard(player)];

	const research = (kind: ResearchKind) =>
		CLASS_INDEXES.map((unit) => researchCard(player, unit, kind));

	return [
		...research("attack"),
		...research("defense"),
		schoolCard(player),
		workshopCard(player),
		sellCard(player),
	];
}

function isAffordable(price: Card["price"], { gold, xp }: PlayerView): boolean {
	return typeof price === "object" && (price.currency === "gold" ? gold : xp) >= price.amount;
}

type SchoolPanelOptions = {
	readonly painter: Painter;
	readonly player: PlayerView;
	readonly send: (command: Command) => void;
	readonly close: () => void;
};

export function schoolPanelButtons({
	painter,
	player,
	send,
	close,
}: SchoolPanelOptions): HudButton[] {
	const closeRect = { x: 1116, y: PANEL.y + FRAME + 2, width: 28, height: 26 };

	const buy = ({ command, price }: Card) => {
		// During the first construction there is nothing else to do here. Sending already spends the gold.
		if (!player.school && isAffordable(price, player)) close();
		send(command);
	};

	return [
		{
			rect: closeRect,
			hint: "",
			onClick: close,
			draw: (isHovered) => {
				const color = isHovered ? "#f00" : "#c00";
				painter.text(
					"✕",
					{ x: closeRect.x + 14, y: closeRect.y + 2 },
					{ size: 22, color, align: "center" },
				);
			},
		},
		...schoolCards(player).map((card) => ({
			rect: card.rect,
			hint: card.hint,
			onClick: () => buy(card),
			draw: (isHovered: boolean) => drawCard(painter, card, { player, isHovered }),
		})),
	];
}

/** Planks and frame of the menu panels, in any height. */
function drawWood(painter: Painter, { x, y, width, height }: Rect): void {
	// Only the part above the ornament in the corner of the artwork.
	const tile = { x: 14, y: 4, width: width - FRAME, height: 84 };
	for (let top = 0; top < height; top += tile.height) {
		const part = { ...tile, height: Math.min(tile.height, height - top) };
		painter.imagePart("ui_right", part, { ...part, x: x + FRAME, y: y + top });
	}

	const bars = [
		{ x, y, width, height: FRAME },
		{ x, y: y + height - FRAME, width, height: FRAME },
		{ x, y, width: FRAME, height },
	];
	for (const bar of bars) {
		painter.rect(bar, "#82664b");
		painter.outline(bar, OUTLINE, 1.5);
	}

	const drawGem = (sourceY: number, gemY: number) => {
		const gem = { x: 0, y: sourceY, width: 12, height: 12 };
		painter.imagePart("ui_root", gem, { x: x - 2, y: gemY, width: 14, height: 14 });
	};
	drawGem(0, y);
	drawGem(56, y + height - 14);
}

export function drawSchoolPanel(
	painter: Painter,
	player: PlayerView,
	footer: string | undefined,
): void {
	const panel = schoolPanelRect(player);
	const { school, researchPerAge, age } = player;

	drawWood(painter, panel);

	const left = { x: panel.x + FRAME + 8, y: panel.y + FRAME + 4 };
	painter.text(t(school ? "hud.baseSchool" : "hud.school", { level: school }), left, {
		size: 20,
		color: "#fff",
	});

	if (school) {
		const used = { used: researchPerAge[age], limit: researchLimit(school) };
		const right = { x: 1104, y: panel.y + FRAME + 7 };
		painter.text(t("hud.researchTitle", used), right, { size: 16, color: "#fff", align: "right" });
	}

	if (!footer) return;

	const bottom = { x: panel.x + panel.width / 2, y: panel.y + panel.height - FOOTER + 3 };
	painter.text(footer, bottom, { size: 13, color: "#ff0", align: "center" });
}

type CardState = { readonly player: PlayerView; readonly isHovered: boolean };

function drawCard(painter: Painter, card: Card, { player, isHovered }: CardState): void {
	const { rect, icon, title, detail, price, levels, progress, isLocked } = card;
	const { x, y, width, height } = rect;
	const textX = x + 58;
	const plate = { x: x + 54, y: y + 6, width: width - 60, height: height - 12 };

	painter.goldFrame(rect);
	painter.rect(plate, isLocked ? "rgba(0,0,0,.5)" : ACTIVE_PLATE);
	drawIcon(painter, icon, { at: { x: x + 30, y: y + height / 2 }, age: player.age });
	painter.text(title, { x: textX, y: y + 8 }, { size: 13, color: "#fff" });
	painter.text(detail, { x: textX, y: y + 24 }, { size: 12, color: "#fff" });
	if (levels) drawLevels(painter, levels, { x: x + 98, y: y + 27 });

	if (progress !== undefined) {
		drawProgress(painter, { x: textX, y: y + 41, width: width - 70, height: 12 }, progress);
		return;
	}

	drawPrice(painter, price, { at: { x: textX, y: y + 39 }, player });
	if (isLocked) painter.rect(rect, "rgba(0,0,0,.45)");
	else if (isHovered) painter.rect(rect, "rgba(255,255,255,.18)");
}

function drawLevels(
	painter: Painter,
	[bought, max]: NonNullable<Card["levels"]>,
	{ x, y }: Point,
): void {
	for (let level = 0; level < max; level++) {
		const dot = { x: x + level * 13, y, width: 9, height: 9 };
		painter.rect(dot, level < bought ? GOLD : "rgba(255,255,255,.2)");
		painter.outline(dot, "#000", 1.5);
	}
}

/** Same look as the training bar. */
export function drawProgress(painter: Painter, bar: Rect, progress: number): void {
	painter.rect({ ...bar, width: bar.width * progress }, "#ff0001");
	painter.outline(bar, "#000");
}

type PriceOptions = { readonly at: Point; readonly player: PlayerView };

function drawPrice(
	painter: Painter,
	price: Card["price"],
	{ at: { x, y }, player }: PriceOptions,
): void {
	if (typeof price === "string") {
		painter.text(price, { x, y: y + 1 }, { size: 12, color: "#fff" });
		return;
	}

	const { currency, amount } = price;
	if (currency === "gold") {
		painter.image("coin", { x, y, width: 16, height: 16 });
	} else {
		painter.rect({ x, y: y + 1, width: 22, height: 14 }, "#c00");
		painter.text(
			"XP",
			{ x: x + 11, y: y + 2 },
			{ size: 11, color: "#fff", align: "center", shadow: false },
		);
	}

	const color = isAffordable(price, player) ? "#ff0" : TOO_EXPENSIVE;
	const label = amount < 0 ? `+${-amount}` : String(amount);

	painter.text(label, { x: x + (currency === "gold" ? 20 : 27), y }, { size: 14, color });
}

/** Cuts the face of a unit out of the unit menu of its age. */
export function drawPortrait(painter: Painter, key: UnitKey, target: Rect): void {
	const age = ageOf(key);
	// Not the class, because the Super Soldier has a fourth portrait.
	const column = UNIT_KEYS.indexOf(key) - age * UNIT_CLASSES.length;
	// The menu is one image with a portrait every 80 pixels; this leaves out its frame.
	painter.imagePart(`ui_units_${age}`, { x: column * 80 + 9, y: 9, width: 50, height: 50 }, target);
}

type IconOptions = { readonly at: Point; readonly age: PlayerView["age"] };

function drawIcon(painter: Painter, icon: Icon, { at, age }: IconOptions): void {
	painter.isolated((context) => {
		context.translate(at.x, at.y);

		if (typeof icon === "object") {
			drawPortrait(painter, unitKeyOf(age, icon.unit), { x: -24, y: -25, width: 48, height: 50 });
			context.translate(14, 14);
			if (icon.kind === "attack") drawSword(context);
			else drawHeart(context);

			return;
		}

		if (icon === "school") drawSchoolIcon(painter);
		else if (icon === "workshop") drawHammer(painter);
		else painter.text("$", { x: 0, y: -20 }, { size: 38, color: "#0f0", align: "center" });
	});
}

/** Fills the current path with a black outline, so it stands out on a portrait. */
function fillOutlined(context: CanvasRenderingContext2D, color: string): void {
	context.closePath();
	context.strokeStyle = "#000";
	context.lineWidth = 3;
	context.lineJoin = "round";
	context.stroke();
	context.fillStyle = color;
	context.fill();
}

function drawSword(context: CanvasRenderingContext2D): void {
	context.rotate(Math.PI / 4);
	context.beginPath();

	const outline = [
		[0, -13],
		[2.5, -9],
		[2.5, 3],
		[6, 3],
		[6, 6],
		[1.5, 6],
		[1.5, 11],
	] as const;

	for (const [x, y] of outline) context.lineTo(x, y);
	for (const [x, y] of outline.toReversed()) context.lineTo(-x, y);
	fillOutlined(context, GOLD);
}

function drawHeart(context: CanvasRenderingContext2D): void {
	context.beginPath();
	context.moveTo(0, 9);
	context.bezierCurveTo(-16, -2, -7, -13, 0, -4);
	context.bezierCurveTo(7, -13, 16, -2, 0, 9);
	fillOutlined(context, "#f00");
}

function drawHammer(painter: Painter): void {
	painter.context.rotate(Math.PI / 5);
	painter.rect({ x: -3, y: -8, width: 6, height: 28 }, SILHOUETTE);
	painter.rect({ x: -14, y: -19, width: 28, height: 12 }, SILHOUETTE);
}

/** A dark silhouette like the other menu icons, centered on the origin. */
export function drawSchoolIcon(painter: Painter): void {
	const { context } = painter;
	context.fillStyle = SILHOUETTE;
	context.beginPath();
	context.moveTo(-22, -4);
	context.lineTo(0, -19);
	context.lineTo(22, -4);
	context.fill();
	painter.rect({ x: -20, y: 13, width: 40, height: 5 }, SILHOUETTE);

	for (const pillar of [-15, -5, 5, 15]) {
		painter.rect({ x: pillar - 2.5, y: -2, width: 5, height: 15 }, SILHOUETTE);
	}
}
