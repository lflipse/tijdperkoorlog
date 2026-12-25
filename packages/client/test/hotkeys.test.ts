import assert from "node:assert/strict";
import { test } from "node:test";
import { hotkeyCommand } from "../src/game/hotkeys.ts";

const press = { code: "", key: "", repeat: false, ctrlKey: false, metaKey: false, altKey: false };

test("trains by digit position, also on layouts that need shift for digits", () => {
	assert.deepEqual(hotkeyCommand({ ...press, code: "Digit1", key: "&" }), {
		type: "train",
		unit: 0,
	});
	assert.deepEqual(hotkeyCommand({ ...press, code: "Numpad4", key: "4" }), {
		type: "train",
		unit: "super_soldier",
	});
});

test("evolves with caps lock on", () => {
	assert.deepEqual(hotkeyCommand({ ...press, code: "KeyE", key: "E" }), { type: "evolve" });
});

for (const [name, change] of Object.entries({
	"a held key": { repeat: true },
	"a browser shortcut": { ctrlKey: true },
	"another key": { code: "Digit9", key: "9" },
})) {
	test(`ignores ${name}`, () => {
		assert.equal(hotkeyCommand({ ...press, code: "Digit1", key: "1", ...change }), null);
	});
}
