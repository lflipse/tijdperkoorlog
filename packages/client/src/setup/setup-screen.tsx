import {
	BASE_RULES,
	type BalanceConfig,
	type BaseRules,
	balanceChanges,
	balanceSchema,
	plainBalance,
	resolveRules,
} from "@tijdperk/sim/balance";
import type { Difficulty } from "@tijdperk/sim/constants";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { t } from "../i18n/language.ts";
import { Choice } from "../screens/choice.tsx";
import { readStored, writeStored } from "../storage.ts";
import { withValue } from "./balance-edit.ts";
import { BalanceEditor } from "./balance-editor.tsx";
import { deletePreset, fetchPresets, type SavedPreset, savePreset } from "./preset-api.ts";

const STORAGE_KEY = "tpk_setup";
const GAME_SPEEDS = [0.5, 1, 1.5, 2, 3] as const;
const GAME_SPEED = { group: "knobs", key: "gameSpeed" } as const;
const DIFFICULTIES = [0, 1, 2] as const satisfies readonly Difficulty[];

const setupSchema = z.object({
	balance: balanceSchema,
	presetName: z.string(),
	difficulty: z.union([z.literal(0), z.literal(1), z.literal(2)]),
});
export type MatchSetup = z.infer<typeof setupSchema>;

function lastSetup(): MatchSetup {
	try {
		return setupSchema.parse(JSON.parse(readStored(STORAGE_KEY) ?? "null"));
	} catch {
		return { balance: plainBalance("balanced"), presetName: "", difficulty: 0 };
	}
}

/** Normal speed is left out, so it does not count as a change. */
function withSpeed(balance: BalanceConfig, speed: number): BalanceConfig {
	return withValue(balance, GAME_SPEED, speed === 1 ? undefined : speed);
}

type SetupScreenProps = {
	readonly opponent: "computer" | "online";
	readonly isBusy: boolean;
	readonly error: string | null;
	readonly onStart: (setup: MatchSetup) => void;
	readonly onBack: () => void;
};

/** Select values: "base:school" or "saved:my preset". */
const baseOption = (base: BaseRules) => `base:${base}`;
const savedOption = (name: string) => `saved:${name}`;

export function SetupScreen({ opponent, isBusy, error, onStart, onBack }: SetupScreenProps) {
	const [setup, setSetup] = useState(lastSetup);
	const [presets, setPresets] = useState<SavedPreset[]>([]);
	const [notice, setNotice] = useState<string | null>(null);
	const [name, setName] = useState(setup.presetName);
	const { balance, presetName, difficulty } = setup;
	const { gameSpeed } = resolveRules(balance).knobs;
	const changes = balanceChanges(balance).filter(({ key }) => key !== "gameSpeed").length;
	const isSaved = presets.some((preset) => preset.name === presetName);

	const loadPresets = useCallback(async () => {
		try {
			setPresets(await fetchPresets());
		} catch (cause) {
			console.error("Could not load presets", cause);
			setNotice(t("error.presets"));
		}
	}, []);
	useEffect(() => {
		void loadPresets();
	}, [loadPresets]);

	const setBalance = (next: BalanceConfig) => setSetup({ ...setup, balance: next });
	const choosePreset = (option: string) => {
		const base = BASE_RULES.find((rules) => baseOption(rules) === option);
		const saved = presets.find((preset) => savedOption(preset.name) === option);
		if (base) setSetup({ ...setup, balance: withSpeed(plainBalance(base), gameSpeed), presetName: "" });
		if (saved) setSetup({ ...setup, balance: saved.balance, presetName: saved.name });
		setName(saved?.name ?? "");
		setNotice(null);
	};
	const save = async () => {
		const trimmed = name.trim();
		try {
			await savePreset(trimmed, balance);
			setSetup({ ...setup, presetName: trimmed });
			setNotice(t("setup.saved.ok", { name: trimmed }));
		} catch (cause) {
			console.error("Could not save the preset", cause);
			setNotice(t("error.savePreset"));
			return;
		}
		await loadPresets();
	};
	const remove = async () => {
		if (!confirm(t("setup.deleteConfirm", { name: presetName }))) return;
		await deletePreset(presetName).catch((cause: unknown) => {
			console.error("Could not delete the preset", cause);
			setNotice(t("error.connection"));
		});
		setSetup({ ...setup, presetName: "" });
		await loadPresets();
	};
	const start = () => {
		writeStored(STORAGE_KEY, JSON.stringify(setup));
		onStart(setup);
	};

	return (
		<div className="panel wide">
			<h1>{t(opponent === "computer" ? "setup.titleComputer" : "online.host")}</h1>
			{opponent === "computer" && (
				<Choice
					label={t("setup.difficulty")}
					options={DIFFICULTIES.map((level) => ({ value: level, label: t(`difficulty.${level}`) }))}
					value={difficulty}
					onChange={(level) => setSetup({ ...setup, difficulty: level })}
				/>
			)}
			<section>
				<h2>{t("setup.preset")}</h2>
				<div className="row">
					<select
						aria-label={t("setup.preset")}
						value={isSaved ? savedOption(presetName) : baseOption(balance.base)}
						onChange={(event) => choosePreset(event.target.value)}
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
								{presets.map((preset) => (
									<option key={preset.name} value={savedOption(preset.name)}>
										{preset.name}
									</option>
								))}
							</optgroup>
						)}
					</select>
					{changes > 0 && (
						<>
							<span className="badge">{t("setup.changes", { count: changes })}</span>
							<button type="button" className="btn" onClick={() => choosePreset(baseOption(balance.base))}>
								{t("setup.reset")}
							</button>
						</>
					)}
				</div>
				<p className="small">{t(`rules.${balance.base}.about`)}</p>
			</section>
			<Choice<number>
				label={t("knob.gameSpeed")}
				options={GAME_SPEEDS.map((speed) => ({ value: speed, label: `${speed}×` }))}
				value={gameSpeed}
				onChange={(speed) => setBalance(withSpeed(balance, speed))}
			/>
			<details>
				<summary>{t("setup.adjust")}</summary>
				<BalanceEditor balance={balance} onChange={setBalance} />
				<section>
					<h2>{t("setup.savePreset")}</h2>
					<form
						className="row"
						onSubmit={(event) => {
							event.preventDefault();
							void save();
						}}
					>
						<input
							type="text"
							className="name"
							aria-label={t("setup.name")}
							placeholder={t("setup.name")}
							maxLength={40}
							required
							value={name}
							onChange={(event) => setName(event.target.value)}
						/>
						<button type="submit" className="btn">
							{t("setup.save")}
						</button>
						{isSaved && (
							<button type="button" className="btn" onClick={() => void remove()}>
								{t("setup.delete")}
							</button>
						)}
					</form>
				</section>
			</details>
			<p className="small" role="status">
				{error ?? notice}
			</p>
			<div className="row actions">
				<button type="button" className="btn main" disabled={isBusy} onClick={start}>
					{t(opponent === "computer" ? "setup.start" : "setup.createCode")}
				</button>
				<button type="button" className="btn" onClick={onBack}>
					{t("setup.back")}
				</button>
			</div>
		</div>
	);
}
