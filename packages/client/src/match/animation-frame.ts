import type { AnimationSpec } from "@tijdperk/sim/manifest";

/** The frame an animation shows after some seconds, without simulating it. */
export function frameAt(spec: AnimationSpec | undefined, seconds: number): number {
	if (!spec) return 0;
	// Where the manifest sets durations, they are equal for all frames.
	const framesPerSecond = spec.fps / (spec.frameDurations?.[0] ?? 1);
	const frame = Math.max(0, Math.floor(seconds * framesPerSecond + 1e-6));
	return spec.loop ? frame % spec.frames : Math.min(frame, spec.frames - 1);
}
