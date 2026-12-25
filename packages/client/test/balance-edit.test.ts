import assert from "node:assert/strict";
import { test } from "node:test";
import { type BalanceField, balanceChanges, plainBalance } from "@tijdperk/sim/balance";
import { withValue } from "../src/setup/balance-edit.ts";

const fields: BalanceField[] = [
	{ group: "knobs", key: "startGold" },
	{ group: "units", key: "cave_melee", stat: "health" },
	{ group: "turrets", key: "cave_1", stat: "cost" },
];

for (const field of fields) {
	test(`changes only the edited value in ${field.group}`, () => {
		// Given - a plain balance and a new value
		const value = 1234;
		// When - one field is edited
		const changes = balanceChanges(withValue(plainBalance("school"), field, value));
		// Then - that field is the only difference
		assert.deepEqual(
			changes.map(({ from, to, ...rest }) => ({ ...rest, to })),
			[{ ...field, to: value }],
		);
	});

	test(`restores the base value in ${field.group} when a field is cleared`, () => {
		// Given - a balance with one edited field
		const edited = withValue(plainBalance("school"), field, 1234);
		// When - the field is cleared
		const cleared = withValue(edited, field, undefined);
		// Then - nothing differs from the base rules
		assert.deepEqual(balanceChanges(cleared), []);
	});
}
