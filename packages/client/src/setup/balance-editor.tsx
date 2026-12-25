import {
	type BalanceConfig,
	KNOB_KEYS,
	KNOBS,
	plainBalance,
	resolveRules,
	SCHOOL_KNOBS,
	STATS,
	type Stat,
} from "@tijdperk/sim/balance";
import { TURRET_KEYS, UNIT_KEYS } from "@tijdperk/sim/constants";
import { t } from "../i18n/language.ts";
import { withValue } from "./balance-edit.ts";
import { NumberField } from "./number-field.tsx";

type BalanceEditorProps = {
	readonly balance: BalanceConfig;
	readonly onChange: (balance: BalanceConfig) => void;
};

const UNIT_STATS = ["cost", "health", "damage"] as const satisfies readonly Stat[];
const TURRET_STATS = ["cost", "damage"] as const satisfies readonly Stat[];

/** Every number of a balance, with the changed ones highlighted. */
export function BalanceEditor({ balance, onChange }: BalanceEditorProps) {
	const base = resolveRules(plainBalance(balance.base));
	const rules = resolveRules(balance);
	// The game speed has its own buttons on the setup screen.
	const knobs = KNOB_KEYS.filter((key) => key !== "gameSpeed" && (rules.hasSchool || !SCHOOL_KNOBS.includes(key)));
	return (
		<>
			<div className="knobs">
				{knobs.map((key) => (
					<div className="knob" key={key}>
						<span>{t(`knob.${key}`)}</span>
						<NumberField
							label={t(`knob.${key}`)}
							value={rules.knobs[key]}
							baseValue={base.knobs[key]}
							range={KNOBS[key]}
							onChange={(value) => onChange(withValue(balance, { group: "knobs", key }, value))}
						/>
					</div>
				))}
			</div>
			<details>
				<summary>{t("setup.advanced")}</summary>
				<p className="small">{t("setup.advancedHint")}</p>
				<table>
					<StatHeader />
					<tbody>
						{UNIT_KEYS.map((key) => (
							<tr key={key}>
								<th scope="row">{t(`unit.${key}`)}</th>
								{UNIT_STATS.map((stat) => (
									<td key={stat}>
										<NumberField
											label={`${t(`unit.${key}`)} ${t(`stat.${stat}`)}`}
											value={rules.units[key][stat]}
											baseValue={base.units[key][stat]}
											range={STATS[stat]}
											onChange={(value) => onChange(withValue(balance, { group: "units", key, stat }, value))}
										/>
									</td>
								))}
							</tr>
						))}
						{TURRET_KEYS.map((key) => (
							<tr key={key}>
								<th scope="row">{t(`turret.${key}`)}</th>
								{TURRET_STATS.map((stat) => (
									<td key={stat} colSpan={stat === "damage" ? 2 : 1} className="turret-stat">
										<NumberField
											label={`${t(`turret.${key}`)} ${t(`stat.${stat}`)}`}
											value={rules.turrets[key][stat]}
											baseValue={base.turrets[key][stat]}
											range={STATS[stat]}
											onChange={(value) => onChange(withValue(balance, { group: "turrets", key, stat }, value))}
										/>
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</details>
		</>
	);
}

function StatHeader() {
	return (
		<thead>
			<tr>
				<td />
				{UNIT_STATS.map((stat) => (
					<th scope="col" key={stat}>
						{t(`stat.${stat}`)}
					</th>
				))}
			</tr>
		</thead>
	);
}
