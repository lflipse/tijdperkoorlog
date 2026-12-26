import { TICK_SECONDS } from "./constants.ts";
import type { AnimationSpec } from "./manifest.ts";
import type { Animation } from "./state.ts";

export function startAnimation(name: string): Animation {
	return { name, frame: 0, time: 0, playing: true, isNewFrame: true };
}

function frameSeconds(spec: AnimationSpec, frame: number): number {
	return (spec.frameDurations?.[frame] ?? 1) / spec.fps;
}

/** Seconds since the current loop of an animation began. */
export function elapsedSeconds(anim: Animation, spec: AnimationSpec | undefined): number {
	if (!spec) return 0;
	let seconds = anim.time;
	for (let frame = 0; frame < anim.frame; frame++) seconds += frameSeconds(spec, frame);
	return seconds;
}

/** Keeps a rounding error from holding a frame one tick too long. */
export const ROUNDING_SECONDS = 1e-6;

/** The frame an animation shows after some seconds, without playing it. The inverse of `elapsedSeconds`. */
export function frameAt(spec: AnimationSpec | undefined, seconds: number): number {
	if (!spec) return 0;

	const ends: number[] = [];
	let end = 0;

	for (let frame = 0; frame < spec.frames; frame++) {
		end += frameSeconds(spec, frame);
		ends.push(end);
	}

	const elapsed = Math.max(0, seconds) + ROUNDING_SECONDS;
	const position = spec.loop ? elapsed % end : elapsed;
	const frame = ends.findIndex((frameEnd) => position < frameEnd);

	return frame < 0 ? spec.frames - 1 : frame;
}

type AnimationCallbacks = { readonly onLoop?: () => void };

export function advanceAnimation(
	anim: Animation,
	spec: AnimationSpec | undefined,
	{ onLoop }: AnimationCallbacks = {},
	seconds = TICK_SECONDS,
): void {
	if (!anim.playing || !spec) return;

	let duration = frameSeconds(spec, anim.frame);

	anim.time += seconds;
	anim.isNewFrame = false;

	while (anim.playing && anim.time + ROUNDING_SECONDS >= duration) {
		anim.time -= duration;
		anim.frame++;
		anim.isNewFrame = true;

		if (anim.frame >= spec.frames) {
			if (spec.loop) {
				anim.frame = 0;
				onLoop?.();
			} else {
				anim.frame = spec.frames - 1;
				anim.playing = false;
			}
		}

		duration = frameSeconds(spec, anim.frame);
	}
}
