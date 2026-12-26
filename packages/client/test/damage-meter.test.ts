import assert from "node:assert/strict";
import { test } from "node:test";
import { plainBalance } from "@tijdperk/sim/balance";
import { BASE_X } from "@tijdperk/sim/constants";
import { createGame } from "@tijdperk/sim/game";
import { spawnUnit } from "@tijdperk/sim/units";
import { DamageMeter } from "../src/game/damage-meter.ts";

function unitOnField() {
	const game = createGame({ balance: plainBalance("balanced"), mode: "online", seed: 1 });
	const unit = spawnUnit(game, { side: 1, key: "cave_melee", x: 900 });
	const meter = new DamageMeter();
	const measure = () => meter.measure(game, BASE_X).map(({ target, amount }) => [target, amount]);

	measure();

	return { game, unit, measure };
}

test("reports each hit on a unit or base once", () => {
	const { game, unit, measure } = unitOnField();
	unit.health -= 10;
	game.players[0].base.health -= 25;

	assert.deepEqual(measure(), [
		["unit1", 10],
		["base0", 25],
	]);

	assert.deepEqual(measure(), []);
});

test("counts new damage from the health that healing restored", () => {
	const { unit, measure } = unitOnField();
	unit.health -= 30;
	measure();
	unit.health += 20;
	assert.deepEqual(measure(), []);
	unit.health -= 12;
	assert.deepEqual(measure(), [["unit1", 12]]);
});

test("reports only the health that was left at the final blow", () => {
	const { unit, measure } = unitOnField();
	unit.health = 7;
	measure();
	unit.health = -500;
	assert.deepEqual(measure(), [["unit1", 7]]);
});

test("ignores rounding but not many small hits", () => {
	const { unit, measure } = unitOnField();
	unit.health -= 0.3;
	assert.deepEqual(measure(), []);
	unit.health -= 0.3;
	assert.equal(measure().length, 1);
});
