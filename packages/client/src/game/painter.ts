import type { SpriteKey, Sprites, Tint } from "./sprites.ts";

export type Rect = {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
};

export type Point = { readonly x: number; readonly y: number };

export function contains({ x, y, width, height }: Rect, point: Point): boolean {
	return point.x >= x && point.x < x + width && point.y >= y && point.y < y + height;
}

type TextOptions = {
	readonly size: number;
	readonly color: string;
	readonly align?: CanvasTextAlign;
	readonly shadow?: boolean;
};
type SpriteOptions = {
	readonly frame?: number;
	readonly flip?: boolean;
	readonly offset?: Point;
	readonly tint?: Tint | null;
};

const ORIGIN: Point = { x: 0, y: 0 };

/** Drawing helpers on top of a 2D canvas. */
export class Painter {
	readonly context: CanvasRenderingContext2D;
	readonly #sprites: Sprites;

	constructor(context: CanvasRenderingContext2D, sprites: Sprites) {
		this.context = context;
		this.#sprites = sprites;
	}

	/** Runs a drawing function and undoes its transforms and styles. */
	isolated(draw: (context: CanvasRenderingContext2D) => void): void {
		this.context.save();
		draw(this.context);
		this.context.restore();
	}

	rect({ x, y, width, height }: Rect, color: string): void {
		this.context.fillStyle = color;
		this.context.fillRect(x, y, width, height);
	}

	outline({ x, y, width, height }: Rect, color: string, lineWidth = 2): void {
		this.context.strokeStyle = color;
		this.context.lineWidth = lineWidth;
		this.context.strokeRect(x, y, width, height);
	}

	circle({ x, y }: Point, radius: number, color: string): void {
		this.context.fillStyle = color;
		this.context.beginPath();
		this.context.arc(x, y, radius, 0, Math.PI * 2);
		this.context.fill();
	}

	text(
		text: string,
		{ x, y }: Point,
		{ size, color, align = "left", shadow = true }: TextOptions,
	): void {
		const { context } = this;
		context.font = `700 ${size}px Lora, Georgia, serif`;
		context.textAlign = align;
		context.textBaseline = "top";

		if (shadow) {
			context.fillStyle = "#000";
			context.fillText(text, x + 1, y + 1);
		}

		context.fillStyle = color;
		context.fillText(text, x, y);
	}

	/** Draws a frame centered on the origin. Returns false while the sheet is still loading. */
	sprite(
		key: SpriteKey,
		{ frame = 0, flip = false, offset = ORIGIN, tint = null }: SpriteOptions = {},
	): boolean {
		const sheet = this.#sprites.get(key);
		const cut = sheet?.frames[Math.max(0, Math.min(frame, sheet.frames.length - 1))];
		if (!sheet || !cut) return false;

		const [sourceX, sourceY, width, height, trimX, trimY, fullWidth, fullHeight] = cut;
		const scale = 1 / sheet.scale;
		const left = offset.x - (fullWidth * scale) / 2;
		const top = offset.y - (fullHeight * scale) / 2;

		this.isolated((context) => {
			if (flip) {
				context.translate(2 * left + fullWidth * scale, 0);
				context.scale(-1, 1);
			}
			context.drawImage(
				this.#sprites.image(sheet, tint),
				sourceX,
				sourceY,
				width,
				height,
				left + trimX * scale,
				top + trimY * scale,
				width * scale,
				height * scale,
			);
		});

		return true;
	}

	/** Stretches an image over a rectangle. */
	image(name: string, { x, y, width, height }: Rect): boolean {
		const sheet = this.#sprites.get(`i:${name}`);
		const cut = sheet?.frames[0];
		if (!sheet || !cut) return false;

		this.context.drawImage(sheet.image, cut[0], cut[1], cut[2], cut[3], x, y, width, height);

		return true;
	}

	/** Draws a part of an untrimmed image. */
	imagePart(name: string, part: Rect, { x, y, width, height }: Rect): void {
		const sheet = this.#sprites.get(`i:${name}`);
		if (!sheet) return;

		this.context.drawImage(
			sheet.image,
			part.x,
			part.y,
			part.width,
			part.height,
			x,
			y,
			width,
			height,
		);
	}

	/** The gold frame with red corners of the menu buttons, stretched around any rectangle. */
	goldFrame({ x, y, width, height }: Rect): void {
		// In the artwork corners are 12 pixels and edges 8; they are drawn a little smaller.
		const corner = 9;
		const edge = 6;
		const right = x + width;
		const bottom = y + height;
		const innerWidth = width - 2 * corner;
		const innerHeight = height - 2 * corner;

		this.rect({ x, y, width, height }, "#7b7b7b");

		const drawRow = (sourceY: number, top: number) => {
			const source = { x: 12, y: sourceY, width: 44, height: 8 };
			this.imagePart("ui_root", source, { x: x + corner, y: top, width: innerWidth, height: edge });
		};
		drawRow(0, y);
		drawRow(60, bottom - edge);

		const drawColumn = (sourceX: number, left: number) => {
			const source = { x: sourceX, y: 12, width: 8, height: 44 };
			const target = { x: left, y: y + corner, width: edge, height: innerHeight };
			this.imagePart("ui_root", source, target);
		};
		drawColumn(0, x);
		drawColumn(60, right - edge);

		const drawCorner = (source: Point, target: Point) => {
			const part = { ...source, width: 12, height: 12 };
			this.imagePart("ui_root", part, { ...target, width: corner, height: corner });
		};
		drawCorner({ x: 0, y: 0 }, { x, y });
		drawCorner({ x: 0, y: 56 }, { x, y: bottom - corner });
		drawCorner({ x: 56, y: 0 }, { x: right - corner, y });
		drawCorner({ x: 56, y: 56 }, { x: right - corner, y: bottom - corner });
	}

	/** Fits an image inside a rectangle and keeps its proportions. */
	imageFit(name: string, { x, y, width, height }: Rect): void {
		const cut = this.#sprites.get(`i:${name}`)?.frames[0];
		if (!cut) return;

		const scale = Math.min(width / cut[6], height / cut[7]);
		const fitted = { width: cut[6] * scale, height: cut[7] * scale };
		const left = x + (width - fitted.width) / 2;
		const top = y + (height - fitted.height) / 2;
		this.image(name, { x: left, y: top, ...fitted });
	}

	imageCentered(name: string, { x, y }: Point, scale: number): boolean {
		const sheet = this.#sprites.get(`i:${name}`);
		const cut = sheet?.frames[0];
		if (!sheet || !cut) return false;

		const width = (cut[6] / sheet.scale) * scale;
		const height = (cut[7] / sheet.scale) * scale;

		return this.image(name, { x: x - width / 2, y: y - height / 2, width, height });
	}
}
