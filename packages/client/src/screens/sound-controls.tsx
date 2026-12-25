import { useState } from "react";
import type { GameAudio } from "../game/audio.ts";
import { t } from "../i18n/language.ts";

export function MuteButton({ audio }: { readonly audio: GameAudio }) {
	const [isMuted, setMuted] = useState(audio.isMuted);
	const toggle = () => {
		audio.setMuted(!isMuted);
		setMuted(!isMuted);
	};
	return (
		<button type="button" className="btn" onClick={toggle}>
			{t(isMuted ? "sound.on" : "sound.off")}
		</button>
	);
}

export function VolumeSliders({ audio }: { readonly audio: GameAudio }) {
	return (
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
	);
}
