import { type ReactNode, useCallback, useEffect, useState } from "react";
import { GameAudio } from "./game/audio.ts";
import type { MessageKey } from "./i18n/en.ts";
import { t, useLanguage } from "./i18n/language.ts";
import { useClicks, useKeyboard } from "./input.ts";
import { LocalMatch } from "./match/local-match.ts";
import type { MatchSession, SessionPhase } from "./match/match-session.ts";
import { hostMatch, joinMatch, OnlineMatch } from "./match/online-match.ts";
import { GameCanvas } from "./screens/game-canvas.tsx";
import { LobbyScreen } from "./screens/lobby-screen.tsx";
import { ConnectionDialog, PauseDialog, ResultDialog } from "./screens/match-dialogs.tsx";
import { type MenuDestination, MenuScreen } from "./screens/menu-screen.tsx";
import { OnlineScreen } from "./screens/online-screen.tsx";
import { SettingsScreen } from "./screens/settings-screen.tsx";
import { type MatchSetup, SetupScreen } from "./setup/setup-screen.tsx";

const audio = new GameAudio();

type Screen =
	| { readonly name: "menu" }
	| { readonly name: "online" }
	| { readonly name: "settings" }
	| { readonly name: "setup"; readonly opponent: "computer" | "online" }
	| { readonly name: "match"; readonly session: MatchSession };

/** Explains why the server refused; Colyseus passes its status along as `code`. */
function connectionError(error: unknown): MessageKey {
	const code = error instanceof Error && "code" in error ? error.code : undefined;
	if (code === 503) return "error.serverFull";
	return typeof code === "number" && code >= 400 ? "error.matchNotFound" : "error.connection";
}

/** Opens online matches and remembers whether that is still going on or went wrong. */
function useConnection() {
	const [isBusy, setBusy] = useState(false);
	const [error, setError] = useState<MessageKey | null>(null);

	const connect = async (
		open: () => Promise<OnlineMatch>,
		onOpen: (match: OnlineMatch) => void,
	) => {
		setBusy(true);
		setError(null);

		try {
			onOpen(await open());
		} catch (cause) {
			console.error("Could not open the match", cause);
			setError(connectionError(cause));
		} finally {
			setBusy(false);
		}
	};

	return { isBusy, error, setError, connect };
}

export function App() {
	useLanguage();

	const [screen, setScreen] = useState<Screen>({ name: "menu" });
	const [phase, setPhase] = useState<SessionPhase | null>(null);
	const [isMenuOpen, setMenuOpen] = useState(false);
	const { isBusy, error, setError, connect } = useConnection();
	const session = screen.name === "match" ? screen.session : null;

	const openMenu = useCallback(() => setMenuOpen(true), []);
	const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);

	const onPhaseChange = useCallback((next: SessionPhase) => {
		setPhase(next);
		if (next.name === "ended") setMenuOpen(false);
	}, []);

	useEffect(() => session?.setPaused(isMenuOpen), [session, isMenuOpen]);

	useKeyboard({ audio, session, isMenuOpen, toggleMenu });
	useClicks(audio, session);

	const show = (next: Screen) => {
		setError(null);
		setPhase(null);
		setMenuOpen(false);
		setScreen(next);
	};

	const play = (next: MatchSession) => {
		audio.unlock();
		audio.preload();
		show({ name: "match", session: next });
	};

	const onResume = () => setMenuOpen(false);

	const onQuit = () => {
		session?.leave();
		audio.stopMusic();
		show({ name: "menu" });
	};

	const start = (
		{ balance, presetName, difficulty }: MatchSetup,
		opponent: "computer" | "online",
	) => {
		if (opponent === "computer") play(new LocalMatch({ balance, difficulty }));
		else void connect(() => hostMatch({ balance, presetName }), play);
	};

	const join = (code: string) => {
		if (/^[A-Z]{4}$/.test(code)) void connect(() => joinMatch(code), play);
		else setError("error.badCode");
	};

	const showMenu = () => show({ name: "menu" });

	const open = (destination: MenuDestination) => {
		if (destination === "local") show({ name: "setup", opponent: "computer" });
		else show({ name: destination });
	};

	const renderPanel = (): ReactNode => {
		const errorText = error && t(error);

		switch (screen.name) {
			case "menu":
				return <MenuScreen onOpen={open} />;
			case "settings":
				return <SettingsScreen audio={audio} onBack={showMenu} />;
			case "online":
				return (
					<OnlineScreen
						isBusy={isBusy}
						error={errorText}
						onHost={() => show({ name: "setup", opponent: "online" })}
						onJoin={join}
						onBack={showMenu}
					/>
				);
			case "setup":
				return (
					<SetupScreen
						opponent={screen.opponent}
						isBusy={isBusy}
						error={errorText}
						onStart={(setup) => start(setup, screen.opponent)}
						onBack={() => show({ name: screen.opponent === "online" ? "online" : "menu" })}
					/>
				);
			case "match":
				return (
					phase && matchPanel({ session: screen.session, phase, isMenuOpen, onResume, onQuit })
				);
			default:
				return screen satisfies never;
		}
	};

	const panel = renderPanel();
	return (
		<>
			<GameCanvas audio={audio} session={session} onPhaseChange={onPhaseChange} onMenu={openMenu} />
			{panel && <Overlay onDismiss={onResume}>{panel}</Overlay>}
		</>
	);
}

type OverlayProps = { readonly onDismiss: () => void; readonly children: ReactNode };

/** Covers the game; a click next to the panel dismisses it. */
function Overlay({ onDismiss, children }: OverlayProps) {
	return (
		<div
			className="overlay"
			onPointerDown={({ target, currentTarget }) => {
				if (target === currentTarget) onDismiss();
			}}
		>
			{children}
		</div>
	);
}

type MatchPanelOptions = {
	readonly session: MatchSession;
	readonly phase: SessionPhase;
	readonly isMenuOpen: boolean;
	readonly onResume: () => void;
	readonly onQuit: () => void;
};

/** The dialog that belongs to the current phase of a match, if any. */
function matchPanel({
	session,
	phase,
	isMenuOpen,
	onResume,
	onQuit,
}: MatchPanelOptions): ReactNode {
	switch (phase.name) {
		case "lobby":
			return session instanceof OnlineMatch ? (
				<LobbyScreen match={session} opponentJoined={phase.opponentJoined} onLeave={onQuit} />
			) : null;
		case "ended":
			return <ResultDialog session={session} result={phase} onQuit={onQuit} />;
		case "opponentAway":
		case "reconnecting":
		case "closed":
			return <ConnectionDialog problem={phase.name} onQuit={onQuit} />;
		case "playing":
		case "paused":
			return isMenuOpen ? (
				<PauseDialog session={session} audio={audio} onResume={onResume} onQuit={onQuit} />
			) : null;
		default:
			return phase satisfies never;
	}
}
