import type { BalanceConfig, BalanceField } from "@tijdperk/sim/balance";

const GAME_SPEED = { group: "knobs", key: "gameSpeed" } as const;

/** Sets one entry of a record, or removes it when the value is undefined. */
function withEntry<T extends object>(record: T, key: keyof T, value: number | undefined): T {
	if (value !== undefined) return { ...record, [key]: value };

	const copy = { ...record };
	delete copy[key];
	return copy;
}

/** Sets one override; undefined restores the value of the base rules. */
export function withValue(
	config: BalanceConfig,
	field: BalanceField,
	value: number | undefined,
): BalanceConfig {
	const { knobs, units, turrets } = config;

	if (field.group === "knobs") {
		return { ...config, knobs: withEntry(knobs, field.key, value) };
	}

	if (field.group === "units") {
		const stats = withEntry(units[field.key] ?? {}, field.stat, value);
		return { ...config, units: { ...units, [field.key]: stats } };
	}

	const stats = withEntry(turrets[field.key] ?? {}, field.stat, value);
	return { ...config, turrets: { ...turrets, [field.key]: stats } };
}

/** Normal speed is left out, so it does not count as a change. */
export function withSpeed(balance: BalanceConfig, speed: number): BalanceConfig {
	return withValue(balance, GAME_SPEED, speed === 1 ? undefined : speed);
}
