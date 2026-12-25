import type { BalanceConfig, BalanceField } from "@tijdperk/sim/balance";

function without<T extends object>(record: T, key: keyof T): T {
	const copy = { ...record };
	delete copy[key];
	return copy;
}

/** Sets one override; undefined restores the value of the base rules. */
export function withValue(config: BalanceConfig, field: BalanceField, value: number | undefined): BalanceConfig {
	if (field.group === "knobs") {
		const knobs = value === undefined ? without(config.knobs, field.key) : { ...config.knobs, [field.key]: value };
		return { ...config, knobs };
	}
	if (field.group === "units") {
		const stats = config.units[field.key] ?? {};
		const changed = value === undefined ? without(stats, field.stat) : { ...stats, [field.stat]: value };
		return { ...config, units: { ...config.units, [field.key]: changed } };
	}
	const stats = config.turrets[field.key] ?? {};
	const changed = value === undefined ? without(stats, field.stat) : { ...stats, [field.stat]: value };
	return { ...config, turrets: { ...config.turrets, [field.key]: changed } };
}
