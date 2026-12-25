import { useState } from "react";
import type { GameAudio } from "../game/audio.ts";
import { LANGUAGES, type Language, setLanguage, t, useLanguage } from "../i18n/language.ts";
import { CameraChoice } from "./camera-choice.tsx";
import { Choice } from "./choice.tsx";
import { MuteButton } from "./sound-controls.tsx";

type MenuScreenProps = {
	readonly audio: GameAudio;
	readonly isBusy: boolean;
	readonly error: string | null;
	readonly onSetup: (opponent: "computer" | "online") => void;
	readonly onJoin: (code: string) => void;
};

const LANGUAGE_CODES = ["en", "nl"] as const satisfies readonly Language[];

export function MenuScreen({ audio, isBusy, error, onSetup, onJoin }: MenuScreenProps) {
	const language = useLanguage();
	const [code, setCode] = useState("");
	return (
		<div className="panel">
			<h1>Tijdperkoorlog</h1>
			<p>{t("menu.intro")}</p>
			<button type="button" className="btn main" onClick={() => onSetup("computer")}>
				{t("menu.computer")}
			</button>
			<button type="button" className="btn main" onClick={() => onSetup("online")}>
				{t("menu.host")}
			</button>
			<form
				className="row"
				onSubmit={(event) => {
					event.preventDefault();
					onJoin(code.trim().toUpperCase());
				}}
			>
				<input
					type="text"
					className="code-input"
					maxLength={4}
					placeholder="CODE"
					aria-label={t("menu.code")}
					autoComplete="off"
					value={code}
					onChange={(event) => setCode(event.target.value)}
				/>
				<button type="submit" className="btn" disabled={isBusy}>
					{t("menu.join")}
				</button>
			</form>
			<p className="small" role="status">
				{isBusy ? t("menu.connecting") : error}
			</p>
			<Choice
				label={t("menu.language")}
				options={LANGUAGE_CODES.map((value) => ({ value, label: LANGUAGES[value] }))}
				value={language}
				onChange={setLanguage}
			/>
			<CameraChoice />
			<MuteButton audio={audio} />
		</div>
	);
}
