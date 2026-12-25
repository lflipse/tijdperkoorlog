import { TICK_SECONDS } from "./constants.ts";
import type { AnimationSpec } from "./manifest.ts";
import type { Animation } from "./state.ts";

export function startAnimation(name: string): Animation {
	return { name, frame: 0, time: 0, playing: true };
}

function frameSeconds(spec: AnimationSpec, frame: number): number {
	return (spec.frameDurations?.[frame] ?? 1) / spec.fps;
}

type AnimationCallbacks = { readonly onLoop?: () => void; readonly onFinish?: () => void };

export function advanceAnimation(
	anim: Animation,
	spec: AnimationSpec | undefined,
	{ onLoop, onFinish }: AnimationCallbacks = {},
	seconds = TICK_SECONDS,
): void {
	if (!anim.playing || !spec) return;
	let duration = frameSeconds(spec, anim.frame);
	anim.time += seconds;
	while (anim.playing && anim.time >= duration) {
		anim.time -= duration;
		anim.frame++;
		if (anim.frame >= spec.frames) {
			if (spec.loop) {
				anim.frame = 0;
				onLoop?.();
			} else {
				anim.frame = spec.frames - 1;
				anim.playing = false;
				onFinish?.();
			}
		}
		duration = frameSeconds(spec, anim.frame);
	}
}
