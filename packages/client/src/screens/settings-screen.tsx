import type { GameAudio } from "../game/audio.ts";
import { LANGUAGES, type Language, setLanguage, t, useLanguage } from "../i18n/language.ts";
import { CameraChoice } from "./camera-choice.tsx";
import { Choice } from "./choice.tsx";
import { SoundSettings } from "./sound-settings.tsx";

type SettingsScreenProps = {
	readonly audio: GameAudio;
	readonly onBack: () => void;
};

const LANGUAGE_CODES = ["en", "nl"] as const satisfies readonly Language[];

export function SettingsScreen({ audio, onBack }: SettingsScreenProps) {
	const language = useLanguage();
	return (
		<div className="panel">
			<h1>{t("menu.settings")}</h1>
			<SoundSettings audio={audio} />
			<CameraChoice />
			<Choice
				label={t("settings.language")}
				options={LANGUAGE_CODES.map((value) => ({ value, label: LANGUAGES[value] }))}
				value={language}
				onChange={setLanguage}
			/>
			<button type="button" className="btn" onClick={onBack}>
				{t("setup.back")}
			</button>
		</div>
	);
}
