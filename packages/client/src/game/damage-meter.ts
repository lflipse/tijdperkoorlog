import { SIDES, type Side, type UnitKey } from "@tijdperk/sim/constants";
import type { MatchView } from "../match/match-view.ts";

export type Damage = {
	readonly target: string;
	readonly side: Side;
	/** Null for a base. */
	readonly unit: UnitKey | null;
	readonly x: number;
	readonly amount: number;
	readonly isFatal: boolean;
};

export const unitTarget = (id: number) => `unit${id}`;

type Target = Omit<Damage, "amount" | "isFatal"> & {
	readonly health: number;
	readonly maxHealth: number;
};

function targetsIn(view: MatchView, baseX: Readonly<Record<Side, number>>): Target[] {
	const units = view.units.map(({ id, key, side, x, health, maxHealth }) => {
		return { target: unitTarget(id), side, unit: key, x, health, maxHealth };
	});
	const bases = SIDES.map((side) => {
		const { health, maxHealth } = view.players[side].base;
		return { target: `base${side}`, side, unit: null, x: baseX[side], health, maxHealth };
	});

	return [...units, ...bases];
}

/** Works out damage from health that went missing, so every source counts and nothing extra is sent online. */
export class DamageMeter {
	#missing = new Map<string, number>();

	/** Damage to every unit and base since the previous call. */
	measure(view: MatchView, baseX: Readonly<Record<Side, number>>): Damage[] {
		const previous = this.#missing;
		this.#missing = new Map();
		const damages: Damage[] = [];

		for (const { target, side, unit, x, health, maxHealth } of targetsIn(view, baseX)) {
			const missing = maxHealth - Math.max(0, health);
			const before = previous.get(target) ?? 0;
			const amount = missing - before;
			// Numbers are rounded on their way from the server; that is not damage.
			const isNoise = Math.abs(amount) < 0.5;

			this.#missing.set(target, isNoise ? before : missing);
			if (isNoise || amount <= 0) continue;

			damages.push({ target, side, unit, x, amount, isFatal: health <= 0 });
		}

		return damages;
	}
}
