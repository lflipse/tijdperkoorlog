import { useEffect, useRef } from "react";
import type { GameAudio } from "../game/audio.ts";
import { GameView } from "../game/game-view.ts";
import type { MatchSession, SessionPhase } from "../match/match-session.ts";

type GameCanvasProps = {
	readonly audio: GameAudio;
	readonly session: MatchSession | null;
	readonly onPhaseChange: (phase: SessionPhase) => void;
	readonly onMenu: () => void;
};

/** Bridges React and the canvas. Callbacks must be stable, because they are read once. */
export function GameCanvas({ audio, session, onPhaseChange, onMenu }: GameCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const viewRef = useRef<GameView | null>(null);
	useEffect(() => {
		if (!canvasRef.current) return;
		const view = new GameView({ canvas: canvasRef.current, audio, onPhaseChange, onMenu });
		viewRef.current = view;
		return () => view.dispose();
	}, [audio, onPhaseChange, onMenu]);

	useEffect(() => viewRef.current?.setSession(session), [session]);

	return <canvas ref={canvasRef} />;
}
