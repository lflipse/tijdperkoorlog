import { type AgeIndex, GROUND_Y, SLOT_COUNT } from "@tijdperk/sim/constants";
import { tierOf } from "@tijdperk/sim/keys";
import { manifest } from "@tijdperk/sim/manifest";
import type { MatchSession, SessionPhase } from "../match/match-session.ts";
import type { MatchView, UnitView } from "../match/match-view.ts";
import type { GameAudio } from "./audio.ts";
import { cameraMode } from "./camera-mode.ts";
import { Effects } from "./effects.ts";
import { Hud } from "./hud.ts";
import { contains, Painter, type Point } from "./painter.ts";
import { Sprites } from "./sprites.ts";
import { SCREEN, Viewport } from "./viewport.ts";
import { isSlotUsable, slotButton, WorldRenderer } from "./world-renderer.ts";

const MAX_FRAME_SECONDS = 0.1;

type GameViewOptions = {
	readonly canvas: HTMLCanvasElement;
	readonly audio: GameAudio;
	readonly onPhaseChange: (phase: SessionPhase) => void;
	readonly onMenu: () => void;
};

/** Owns the canvas: runs the frame loop, draws the match and handles the pointer and keyboard. */
export class GameView {
	readonly #options: GameViewOptions;
	readonly #context: CanvasRenderingContext2D;
	readonly #sprites = new Sprites();
	readonly #viewport = new Viewport();
	readonly #world: WorldRenderer;
	readonly #effects: Effects;
	readonly #hud: Hud;
	readonly #keys = new Set<string>();
	readonly #cleanup = new AbortController();
	readonly #loadedAges = new Set<AgeIndex>();
	#session: MatchSession | null = null;
	#phase: SessionPhase | null = null;
	#pointer: Point | null = null;
	/** Screen position of the pointer that drags the camera. */
	#drag: { readonly pointerId: number; readonly x: number } | null = null;
	#scale = 1;
	#lastFrame = performance.now();
	#frameRequest = 0;

	constructor(options: GameViewOptions) {
		this.#options = options;

		const context = options.canvas.getContext("2d");
		if (!context) throw new Error("This browser cannot draw on a canvas");

		this.#context = context;

		const painter = new Painter(context, this.#sprites);
		this.#world = new WorldRenderer(painter, this.#viewport);
		this.#effects = new Effects(options.audio);

		this.#hud = new Hud({
			painter,
			send: (command) => this.#session?.send(command),
			openMenu: options.onMenu,
		});

		this.#listen();
		this.#resize();
		this.#frameRequest = requestAnimationFrame((now) => this.#frame(now));
	}

	setSession(session: MatchSession | null): void {
		this.#session = session;
		this.#phase = null;
		if (session) this.#sprites.preloadCommon();
	}

	dispose(): void {
		cancelAnimationFrame(this.#frameRequest);
		this.#cleanup.abort();
	}

	#listen(): void {
		const { canvas } = this.#options;
		const { signal } = this.#cleanup;

		addEventListener("resize", () => this.#resize(), { signal });
		addEventListener("keydown", ({ key }) => this.#keys.add(key.toLowerCase()), { signal });
		addEventListener("keyup", ({ key }) => this.#keys.delete(key.toLowerCase()), { signal });
		addEventListener("blur", () => this.#keys.clear(), { signal });
		canvas.addEventListener("pointermove", (event) => this.#dragCamera(event), { signal });
		canvas.addEventListener("pointerleave", () => this.#movePointer(null), { signal });
		canvas.addEventListener("pointerdown", (event) => this.#click(event), { signal });
		canvas.addEventListener("lostpointercapture", () => this.#endDrag(), { signal });

		canvas.addEventListener(
			"wheel",
			(event) => {
				this.#viewport.scroll(event.deltaX || event.deltaY);
				event.preventDefault();
			},
			{ signal, passive: false },
		);
	}

	#resize(): void {
		const { canvas } = this.#options;
		const density = Math.min(2, devicePixelRatio || 1);

		this.#scale = Math.min(innerWidth / SCREEN.width, innerHeight / SCREEN.height);
		canvas.style.width = `${SCREEN.width * this.#scale}px`;
		canvas.style.height = `${SCREEN.height * this.#scale}px`;
		canvas.width = Math.round(SCREEN.width * this.#scale * density);
		canvas.height = Math.round(SCREEN.height * this.#scale * density);
	}

	#movePointer(event: PointerEvent | null): void {
		if (!event) {
			this.#pointer = null;
			return;
		}

		const { left, top } = this.#options.canvas.getBoundingClientRect();
		this.#pointer = {
			x: (event.clientX - left) / this.#scale,
			y: (event.clientY - top) / this.#scale,
		};
	}

	#click(event: PointerEvent): void {
		this.#movePointer(event);

		const session = this.#session;
		if (!session || !this.#pointer || session.phase().name !== "playing") return;

		const view = session.view();
		if (this.#hud.click(this.#pointer, view, session.side)) return;

		const { placement } = this.#hud;
		const slot = this.#slotAt(this.#viewport.toWorld(this.#pointer));
		if (!placement || slot === null) {
			this.#startDrag(event.pointerId, this.#pointer.x);
			return;
		}

		const player = view.players[session.side];
		if (!isSlotUsable(player, slot, placement.action)) return;

		if (placement.action === "sell") session.send({ type: "sellTurret", slot });
		else session.send({ type: "buildTurret", tier: tierOf(placement.key), slot });
		this.#hud.finishPlacement();
	}

	#startDrag(pointerId: number, x: number): void {
		if (cameraMode() !== "drag" || this.#drag) return;

		const { canvas } = this.#options;

		this.#drag = { pointerId, x };
		canvas.setPointerCapture(pointerId);
		canvas.style.cursor = "grabbing";
	}

	#dragCamera(event: PointerEvent): void {
		this.#movePointer(event);
		if (!this.#pointer || this.#drag?.pointerId !== event.pointerId) return;

		const { x } = this.#pointer;
		this.#viewport.scroll(this.#drag.x - x);
		this.#drag = { pointerId: event.pointerId, x };
	}

	/** The browser releases the pointer by itself when the button or finger goes up. */
	#endDrag(): void {
		this.#drag = null;
		this.#options.canvas.style.cursor = "";
	}

	#frame(now: number): void {
		this.#frameRequest = requestAnimationFrame((next) => this.#frame(next));

		const seconds = Math.min(MAX_FRAME_SECONDS, (now - this.#lastFrame) / 1000);

		this.#lastFrame = now;

		const pixels = this.#options.canvas.width / SCREEN.width;
		this.#context.setTransform(pixels, 0, 0, pixels, 0, 0);
		this.#context.fillStyle = "#000";
		this.#context.fillRect(0, 0, SCREEN.width, SCREEN.height);

		const session = this.#session;
		if (!session) {
			this.#world.drawBackdrop(now);
			return;
		}

		session.update(seconds);
		this.#reportPhase(session);

		if (this.#phase?.name === "lobby" || (this.#phase?.name === "closed" && session.time === 0)) {
			this.#world.drawBackdrop(now);
			return;
		}

		this.#drawMatch(session, seconds);
	}

	#reportPhase(session: MatchSession): void {
		const phase = session.phase();
		if (JSON.stringify(phase) === JSON.stringify(this.#phase)) return;

		const isNewRound =
			phase.name === "playing" && (!this.#phase || ["lobby", "ended"].includes(this.#phase.name));
		if (isNewRound) {
			this.#viewport.reset(session.side);
			this.#effects.reset();
			this.#hud.reset();
			this.#options.audio.playGameMusic();
		}

		if (phase.name === "ended") this.#options.audio.stopMusic();
		this.#phase = phase;
		this.#options.onPhaseChange(phase);
	}

	#drawMatch(session: MatchSession, seconds: number): void {
		const { audio } = this.#options;
		const view = session.view();
		const { gameSpeed } = view.rules.knobs;

		for (const { age } of view.players) this.#loadAge(age);
		audio.listenerX = this.#viewport.centerX;
		for (const event of session.takeEvents()) this.#effects.apply(event, session.side);

		if (session.kind === "online" && this.#phase?.name === "playing") {
			audio.syncMusic(session.time / gameSpeed);
		}

		const rejection = session.takeRejection();
		if (rejection) this.#hud.showRejection(rejection);
		if (this.#phase?.name !== "paused") this.#effects.update(seconds * gameSpeed, view);

		const world = this.#pointer && this.#viewport.toWorld(this.#pointer);
		this.#world.draw(view, this.#effects, {
			placement: this.#hud.placement,
			pointer: world,
			hoveredSlot: world && this.#slotAt(world),
			hoveredUnit: world && unitAt(view, world),
		});

		const isOverMenu = this.#hud.draw(view, session.side, this.#pointer);
		this.#moveCamera(seconds, isOverMenu);
	}

	#loadAge(age: AgeIndex): void {
		if (this.#loadedAges.has(age)) return;
		this.#loadedAges.add(age);
		this.#sprites.preloadAge(age);
	}

	#moveCamera(seconds: number, isOverMenu: boolean): void {
		const isPressed = (...keys: string[]) => keys.some((key) => this.#keys.has(key));
		if (isPressed("arrowright", "d")) {
			this.#viewport.pan(1, seconds);
		} else if (isPressed("arrowleft", "a")) {
			this.#viewport.pan(-1, seconds);
		} else if (
			cameraMode() === "edge" &&
			this.#pointer &&
			!isOverMenu &&
			this.#phase?.name === "playing"
		) {
			this.#viewport.pan(this.#viewport.edgeDirection(this.#pointer), seconds);
		}
	}

	#slotAt(world: Point): number | null {
		for (let slot = 0; slot < SLOT_COUNT; slot++) {
			if (contains(slotButton(this.#viewport.side, slot), world)) return slot;
		}
		return null;
	}
}

function unitAt(view: MatchView, { x, y }: Point): UnitView["id"] | null {
	const unit = view.units.find((candidate) => {
		const { width, height, offsetY } = manifest.units[candidate.key].collider;
		const isInside =
			Math.abs(x - candidate.x) <= width / 2 && Math.abs(y - GROUND_Y - offsetY) <= height / 2;
		return !candidate.dying && isInside;
	});
	return unit?.id ?? null;
}
