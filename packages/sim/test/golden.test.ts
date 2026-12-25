import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { driver } from "./driver.ts";
import { play, SCENARIOS } from "./scenarios.ts";

const golden: Record<string, string[]> = JSON.parse(
	readFileSync(new URL("./golden.json", import.meta.url), "utf8"),
);

for (const scenario of SCENARIOS) {
	test(`plays ${scenario.name} exactly like the recording`, () => {
		// Given - a seeded match and the hashes recorded earlier
		const expected = golden[scenario.name] ?? [];

		// When - the same commands are played again
		const actual = play(scenario, driver(scenario));

		// Then - no second of the match differs
		const firstDifference = expected.findIndex((hash, second) => hash !== actual[second]);
		assert.equal(firstDifference, -1, `differs from second ${firstDifference + 1}`);
		assert.equal(actual.length, expected.length);
	});
}
