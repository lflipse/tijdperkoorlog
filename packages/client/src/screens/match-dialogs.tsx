import type { GameAudio } from "../game/audio.ts";
import { t } from "../i18n/language.ts";
import { LocalMatch } from "../match/local-match.ts";
import type { MatchSession, SessionPhase } from "../match/match-session.ts";
import { CameraChoice } from "./camera-choice.tsx";
import { MatchSummaryView } from "./match-summary.tsx";
import { SoundSettings } from "./sound-settings.tsx";

type PauseDialogProps = {
	readonly session: MatchSession;
	readonly audio: GameAudio;
	readonly onResume: () => void;
	readonly onQuit: () => void;
};

export function PauseDialog({ session, audio, onResume, onQuit }: PauseDialogProps) {
	const isOnline = session.kind === "online";
	const style = session instanceof LocalMatch ? session.botStyle : null;
	return (
		<div className="panel" role="dialog" aria-modal="true" aria-label={t("game.menu")}>
			<h1>{t(isOnline ? "game.menu" : "game.pause")}</h1>
			{isOnline && <p className="small">{t("game.onlineKeepsRunning")}</p>}
			{style && <p className="small">{t("game.computerPlays", { style: t(`style.${style}`) })}</p>}
			<button type="button" className="btn main" onClick={onResume}>
				{t("game.resume")}
			</button>
			<SoundSettings audio={audio} />
			<CameraChoice />
			<button type="button" className="btn" onClick={onQuit}>
				{t("game.quit")}
			</button>
			{isOnline && <p className="small">{t("game.quitOnline")}</p>}
		</div>
	);
}

type ResultDialogProps = {
	readonly session: MatchSession;
	readonly result: SessionPhase & { name: "ended" };
	readonly onQuit: () => void;
};

export function ResultDialog({ session, result, onQuit }: ResultDialogProps) {
	const { won, rematch } = result;

	const status = {
		none: null,
		asked: "game.rematchWaiting",
		offered: "game.rematchWanted",
		impossible: "game.opponentLeft",
	} as const;

	const message = status[rematch];
	const summary = session.summary();
	return (
		<div
			className="panel narrow"
			role="dialog"
			aria-modal="true"
			aria-label={t(won ? "game.won" : "game.lost")}
		>
			<h1>{t(won ? "game.won" : "game.lost")}</h1>
			{rematch !== "impossible" && <p>{t(won ? "game.wonText" : "game.lostText")}</p>}
			{summary && <MatchSummaryView summary={summary} side={session.side} />}
			{message && <p role="status">{t(message)}</p>}
			{rematch !== "impossible" && (
				<button
					type="button"
					className="btn main"
					disabled={rematch === "asked"}
					onClick={() => session.ready()}
				>
					{t(session.kind === "online" ? "game.rematch" : "game.again")}
				</button>
			)}
			<button type="button" className="btn" onClick={onQuit}>
				{t("game.quit")}
			</button>
		</div>
	);
}

type ConnectionDialogProps = {
	readonly problem: "opponentAway" | "reconnecting" | "closed";
	readonly onQuit: () => void;
};

export function ConnectionDialog({ problem, onQuit }: ConnectionDialogProps) {
	return (
		<div className="panel" role="alertdialog" aria-modal="true" aria-label={t(`game.${problem}`)}>
			<h1>{t(`game.${problem}`)}</h1>
			<p>{t(`game.${problem}Text`)}</p>
			<button type="button" className={problem === "closed" ? "btn main" : "btn"} onClick={onQuit}>
				{t("game.quit")}
			</button>
		</div>
	);
}
