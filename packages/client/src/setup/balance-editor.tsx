import {
	type BalanceConfig,
	type BalanceField,
	KNOB_KEYS,
	KNOBS,
	plainBalance,
	type Rules,
	resolveRules,
	SCHOOL_KNOBS,
	STATS,
	TURRET_STATS,
	UNIT_STATS,
} from "@tijdperk/sim/balance";
import { TURRET_KEYS, type TurretKey, UNIT_KEYS, type UnitKey } from "@tijdperk/sim/constants";
import { t } from "../i18n/language.ts";
import { withValue } from "./balance-edit.ts";
import { NumberField } from "./number-field.tsx";

type BalanceEditorProps = {
	readonly balance: BalanceConfig;
	readonly onChange: (balance: BalanceConfig) => void;
};

type Editor = {
	readonly rules: Rules;
	/** The rules that the balance started from. */
	readonly base: Rules;
	readonly edit: (field: BalanceField) => (value: number | undefined) => void;
};

/** Every number of a balance, with the changed ones highlighted. */
export function BalanceEditor({ balance, onChange }: BalanceEditorProps) {
	const editor: Editor = {
		rules: resolveRules(balance),
		base: resolveRules(plainBalance(balance.base)),
		edit: (field) => (value) => onChange(withValue(balance, field, value)),
	};

	return (
		<>
			<KnobFields editor={editor} />
			<details>
				<summary>{t("setup.advanced")}</summary>
				<p className="small">{t("setup.advancedHint")}</p>
				<table>
					<StatHeader />
					<tbody>
						{UNIT_KEYS.map((unit) => (
							<UnitRow key={unit} unit={unit} editor={editor} />
						))}
						{TURRET_KEYS.map((turret) => (
							<TurretRow key={turret} turret={turret} editor={editor} />
						))}
					</tbody>
				</table>
			</details>
		</>
	);
}

function KnobFields({ editor }: { readonly editor: Editor }) {
	const { rules, base, edit } = editor;
	const isShown = (key: (typeof KNOB_KEYS)[number]) => {
		// The game speed has its own buttons on the setup screen.
		if (key === "gameSpeed") return false;
		return rules.hasSchool || !SCHOOL_KNOBS.includes(key);
	};

	return (
		<div className="knobs">
			{KNOB_KEYS.filter(isShown).map((key) => (
				<div className="knob" key={key}>
					<span>{t(`knob.${key}`)}</span>
					<NumberField
						label={t(`knob.${key}`)}
						value={rules.knobs[key]}
						baseValue={base.knobs[key]}
						range={KNOBS[key]}
						onChange={edit({ group: "knobs", key })}
					/>
				</div>
			))}
		</div>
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

function UnitRow({ unit, editor }: { readonly unit: UnitKey; readonly editor: Editor }) {
	const { rules, base, edit } = editor;
	const name = t(`unit.${unit}`);

	return (
		<tr>
			<th scope="row">{name}</th>
			{UNIT_STATS.map((stat) => (
				<td key={stat}>
					<NumberField
						label={`${name} ${t(`stat.${stat}`)}`}
						value={rules.units[unit][stat]}
						baseValue={base.units[unit][stat]}
						range={STATS[stat]}
						onChange={edit({ group: "units", key: unit, stat })}
					/>
				</td>
			))}
		</tr>
	);
}

function TurretRow({ turret, editor }: { readonly turret: TurretKey; readonly editor: Editor }) {
	const { rules, base, edit } = editor;
	const name = t(`turret.${turret}`);

	return (
		<tr>
			<th scope="row">{name}</th>
			{TURRET_STATS.map((stat) => (
				<td key={stat} colSpan={stat === "damage" ? 2 : 1} className="turret-stat">
					<NumberField
						label={`${name} ${t(`stat.${stat}`)}`}
						value={rules.turrets[turret][stat]}
						baseValue={base.turrets[turret][stat]}
						range={STATS[stat]}
						onChange={edit({ group: "turrets", key: turret, stat })}
					/>
				</td>
			))}
		</tr>
	);
}
