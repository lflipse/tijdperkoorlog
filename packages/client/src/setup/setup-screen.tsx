import {
	type BalanceConfig,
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
import { withSpeed } from "./balance-edit.ts";
import { BalanceEditor } from "./balance-editor.tsx";
import { deletePreset, fetchPresets, type SavedPreset, savePreset } from "./preset-api.ts";
import { PresetForm } from "./preset-form.tsx";
import { PresetPicker } from "./preset-picker.tsx";

const STORAGE_KEY = "tpk_setup";
const GAME_SPEEDS = [0.5, 1, 1.5, 2, 3] as const;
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

type SetupScreenProps = {
	readonly opponent: "computer" | "online";
	readonly isBusy: boolean;
	readonly error: string | null;
	readonly onStart: (setup: MatchSetup) => void;
	readonly onBack: () => void;
};

export function SetupScreen({ opponent, isBusy, error, onStart, onBack }: SetupScreenProps) {
	const [setup, setSetup] = useState(lastSetup);
	const [notice, setNotice] = useState<string | null>(null);
	const [name, setName] = useState(setup.presetName);
	const { presets, loadPresets } = usePresets(setNotice);
	const { balance, presetName, difficulty } = setup;
	const { gameSpeed } = resolveRules(balance).knobs;
	const isComputer = opponent === "computer";
	const isSaved = presets.some((preset) => preset.name === presetName);

	const setBalance = (next: BalanceConfig) => setSetup({ ...setup, balance: next });

	const choosePreset = (next: Pick<MatchSetup, "balance" | "presetName">) => {
		setSetup({ ...setup, ...next });
		setName(next.presetName);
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
			<h1>{t(isComputer ? "setup.titleComputer" : "online.host")}</h1>
			{isComputer && (
				<Choice
					label={t("setup.difficulty")}
					options={DIFFICULTIES.map((level) => ({ value: level, label: t(`difficulty.${level}`) }))}
					value={difficulty}
					onChange={(level) => setSetup({ ...setup, difficulty: level })}
				/>
			)}
			<PresetPicker
				balance={balance}
				savedName={isSaved ? presetName : null}
				presets={presets}
				onChoose={choosePreset}
			/>
			<Choice<number>
				label={t("knob.gameSpeed")}
				options={GAME_SPEEDS.map((speed) => ({ value: speed, label: `${speed}×` }))}
				value={gameSpeed}
				onChange={(speed) => setBalance(withSpeed(balance, speed))}
			/>
			<details>
				<summary>{t("setup.adjust")}</summary>
				<BalanceEditor balance={balance} onChange={setBalance} />
				<PresetForm
					name={name}
					isSaved={isSaved}
					onRename={setName}
					onSave={() => void save()}
					onDelete={() => void remove()}
				/>
			</details>
			<p className="small" role="status">
				{error ?? notice}
			</p>
			<div className="row actions">
				<button type="button" className="btn main" disabled={isBusy} onClick={start}>
					{t(isComputer ? "setup.start" : "setup.createCode")}
				</button>
				<button type="button" className="btn" onClick={onBack}>
					{t("setup.back")}
				</button>
			</div>
		</div>
	);
}

function usePresets(onError: (notice: string) => void) {
	const [presets, setPresets] = useState<SavedPreset[]>([]);

	const loadPresets = useCallback(async () => {
		try {
			setPresets(await fetchPresets());
		} catch (cause) {
			console.error("Could not load presets", cause);
			onError(t("error.presets"));
		}
	}, [onError]);

	useEffect(() => {
		void loadPresets();
	}, [loadPresets]);

	return { presets, loadPresets };
}
