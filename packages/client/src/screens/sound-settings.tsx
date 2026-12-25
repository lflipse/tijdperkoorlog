import { useState } from "react";
import type { GameAudio } from "../game/audio.ts";
import { t } from "../i18n/language.ts";
import { Choice } from "./choice.tsx";

export function SoundSettings({ audio }: { readonly audio: GameAudio }) {
	const [isMuted, setMuted] = useState(audio.isMuted);
	const change = (next: "on" | "off") => {
		audio.setMuted(next === "off");
		setMuted(next === "off");
	};

	return (
		<section>
			<Choice
				label={t("sound.label")}
				options={(["on", "off"] as const).map((value) => ({ value, label: t(`sound.${value}`) }))}
				value={isMuted ? "off" : "on"}
				onChange={change}
			/>
			<div className="volume">
				{(["effects", "music"] as const).map((channel) => (
					<label key={channel}>
						{t(`sound.${channel}`)}
						<input
							type="range"
							min={0}
							max={100}
							defaultValue={Math.round(audio.volume[channel] * 100)}
							onChange={(event) => audio.setVolume(channel, Number(event.target.value) / 100)}
						/>
					</label>
				))}
			</div>
		</section>
	);
}
