import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceAnimation, elapsedSeconds, frameAt, startAnimation } from "../src/animation.ts";
import { TICK_SECONDS } from "../src/constants.ts";
import { type AnimationSpec, manifest } from "../src/manifest.ts";

const specs: [name: string, spec: AnimationSpec][] = [
	...Object.entries({ ...manifest.units, ...manifest.turrets }).flatMap(([key, { anims }]) =>
		Object.entries(anims).map(([anim, spec]): [string, AnimationSpec] => [`${key} ${anim}`, spec]),
	),
	...Object.entries(manifest.effects),
];

test("finds the frame of every animation from its elapsed time", () => {
	for (const [name, spec] of specs) {
		// Given - an animation at its start
		const anim = startAnimation("any");

		for (let tick = 0; tick < 300; tick++) {
			// When - it plays for one more tick
			advanceAnimation(anim, spec);

			// Then - its elapsed time leads back to the same frame
			const elapsed = elapsedSeconds(anim, spec);
			// Rounding can make the simulation change frames one tick late.
			const frames = [frameAt(spec, elapsed), frameAt(spec, elapsed - TICK_SECONDS / 2)];
			assert.ok(
				frames.includes(anim.frame),
				`${name}, tick ${tick}: ${frames} instead of ${anim.frame}`,
			);
		}
	}
});
