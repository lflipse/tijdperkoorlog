import {
	AGE_INDEXES,
	AGES,
	type AgeIndex,
	type ClassIndex,
	TURRET_KEYS,
	TURRET_TIERS,
	type TurretKey,
	type TurretTier,
	UNIT_CLASSES,
	UNIT_KEYS,
	type UnitKey,
} from "./constants.ts";

/* Unit and turret keys are built from an age and a class or tier, like `cave_melee` and `cave_1`. */

export function unitKeyOf(age: AgeIndex, classIndex: ClassIndex): UnitKey {
	const key = UNIT_KEYS[age * UNIT_CLASSES.length + classIndex];
	if (!key) throw new RangeError(`No unit for age ${age}, class ${classIndex}`);
	return key;
}

export function turretKeyOf(age: AgeIndex, tier: TurretTier): TurretKey {
	const key = TURRET_KEYS[age * TURRET_TIERS.length + tier - 1];
	if (!key) throw new RangeError(`No turret for age ${age}, tier ${tier}`);
	return key;
}

export function ageOf(key: UnitKey | TurretKey): AgeIndex {
	const age = AGE_INDEXES.find((index) => key.startsWith(`${AGES[index]}_`));
	if (age === undefined) throw new RangeError(`No age in ${key}`);
	return age;
}

/** The super soldier counts as a tank. */
export function classOf(key: UnitKey): ClassIndex {
	if (key.endsWith("_melee")) return 0;
	return key.endsWith("_range") ? 1 : 2;
}

export function tierOf(key: TurretKey): TurretTier {
	if (key.endsWith("_1")) return 1;
	return key.endsWith("_2") ? 2 : 3;
}
