import {
	BASE_RULES,
	type BalanceConfig,
	type BaseRules,
	balanceChanges,
	plainBalance,
	resolveRules,
} from "@tijdperk/sim/balance";
import { t } from "../i18n/language.ts";
import { withSpeed } from "./balance-edit.ts";
import type { SavedPreset } from "./preset-api.ts";

type PresetPickerProps = {
	readonly balance: BalanceConfig;
	/** Name of the chosen preset; null for the built-in rules. */
	readonly savedName: string | null;
	readonly presets: readonly SavedPreset[];
	readonly onChoose: (choice: { balance: BalanceConfig; presetName: string }) => void;
};

/** Select values: "base:school" or "saved:my preset". */
const baseOption = (base: BaseRules) => `base:${base}`;
const savedOption = (name: string) => `saved:${name}`;

export function PresetPicker({ balance, savedName, presets, onChoose }: PresetPickerProps) {
	const { gameSpeed } = resolveRules(balance).knobs;
	const changes = balanceChanges(balance).filter(({ key }) => key !== "gameSpeed").length;

	const chooseBase = (base: BaseRules) =>
		onChoose({ balance: withSpeed(plainBalance(base), gameSpeed), presetName: "" });

	const choose = (option: string) => {
		const base = BASE_RULES.find((rules) => baseOption(rules) === option);
		const saved = presets.find((preset) => savedOption(preset.name) === option);
		if (base) chooseBase(base);
		if (saved) onChoose({ balance: saved.balance, presetName: saved.name });
	};

	return (
		<section>
			<h2>{t("setup.preset")}</h2>
			<div className="row">
				<select
					aria-label={t("setup.preset")}
					value={savedName === null ? baseOption(balance.base) : savedOption(savedName)}
					onChange={(event) => choose(event.target.value)}
				>
					<optgroup label={t("setup.builtIn")}>
						{BASE_RULES.map((base) => (
							<option key={base} value={baseOption(base)}>
								{t(`rules.${base}`)}
							</option>
						))}
					</optgroup>
					{presets.length > 0 && (
						<optgroup label={t("setup.saved")}>
							{presets.map(({ name }) => (
								<option key={name} value={savedOption(name)}>
									{name}
								</option>
							))}
						</optgroup>
					)}
				</select>
				{changes > 0 && (
					<>
						<span className="badge">{t("setup.changes", { count: changes })}</span>
						<button type="button" className="btn" onClick={() => chooseBase(balance.base)}>
							{t("setup.reset")}
						</button>
					</>
				)}
			</div>
			<p className="small">{t(`rules.${balance.base}.about`)}</p>
		</section>
	);
}
