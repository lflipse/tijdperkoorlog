import { type Side, WORLD_WIDTH } from "@tijdperk/sim/constants";
import type { Point } from "./painter.ts";

/** Virtual screen size; the canvas scales it to the window. */
export const SCREEN = { width: 1152, height: 648 } as const;
const WORLD_TOP = 44;
const CAMERA = { start: 576, min: 550, max: 1625, speed: 800 } as const;
/** Moving the pointer into this many pixels at the edge scrolls the camera. */
const EDGE = 200;
const EDGE_TOP = 208;

/** Translates between the screen and the world. Side 1 sees the world mirrored. */
export class Viewport {
	side: Side = 0;
	#cameraX: number = CAMERA.start;

	/** Horizontal shift of the world on the screen. */
	get offsetX(): number {
		return this.#cameraX - SCREEN.width / 2;
	}

	get offsetY(): number {
		return WORLD_TOP;
	}

	/** World x coordinate in the middle of the screen. */
	get centerX(): number {
		return this.side === 1 ? WORLD_WIDTH - this.#cameraX : this.#cameraX;
	}

	reset(side: Side): void {
		this.side = side;
		this.#cameraX = CAMERA.start;
	}

	scroll(distance: number): void {
		this.#cameraX = Math.max(CAMERA.min, Math.min(CAMERA.max, this.#cameraX + distance));
	}

	/** -1 to 1, depending on how close the pointer is to the left or right edge. */
	pan(direction: number, seconds: number): void {
		this.scroll(Math.trunc(direction * seconds * CAMERA.speed));
	}

	edgeDirection({ x, y }: Point): number {
		if (y < EDGE_TOP) return 0;
		if (x > SCREEN.width - EDGE) return Math.min(1, (x - (SCREEN.width - EDGE)) / EDGE);
		return x < EDGE ? -Math.min(1, 1 - x / EDGE) : 0;
	}

	toWorld({ x, y }: Point): Point {
		const worldX = x + this.offsetX;
		return { x: this.side === 1 ? WORLD_WIDTH - worldX : worldX, y: y - WORLD_TOP };
	}
}
