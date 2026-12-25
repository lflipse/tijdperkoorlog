import assert from "node:assert/strict";
import { test } from "node:test";
import { SUPER_SOLDIER, TURRET_KEYS, UNIT_KEYS } from "../src/constants.ts";
import { ageOf, classOf, tierOf, turretKeyOf, unitKeyOf } from "../src/keys.ts";

test("finds the age and class of every unit", () => {
	for (const key of UNIT_KEYS.filter((unit) => unit !== SUPER_SOLDIER)) {
		assert.equal(unitKeyOf(ageOf(key), classOf(key)), key);
	}
});

test("finds the age and tier of every turret", () => {
	for (const key of TURRET_KEYS) assert.equal(turretKeyOf(ageOf(key), tierOf(key)), key);
});

test("counts the super soldier as a tank of the last age", () => {
	assert.deepEqual([ageOf(SUPER_SOLDIER), classOf(SUPER_SOLDIER)], [4, 2]);
});
