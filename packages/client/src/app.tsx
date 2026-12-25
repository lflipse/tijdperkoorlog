import { type ReactNode, useCallback, useEffect, useState } from "react";
import { GameAudio } from "./game/audio.ts";
import { hotkeyCommand } from "./game/hotkeys.ts";
import type { MessageKey } from "./i18n/en.ts";
import { t, useLanguage } from "./i18n/language.ts";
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

export function App() {
	useLanguage();
	const [screen, setScreen] = useState<Screen>({ name: "menu" });
	const [phase, setPhase] = useState<SessionPhase | null>(null);
	const [isMenuOpen, setMenuOpen] = useState(false);
	const [isBusy, setBusy] = useState(false);
	const [error, setError] = useState<MessageKey | null>(null);
	const session = screen.name === "match" ? screen.session : null;

	const openMenu = useCallback(() => setMenuOpen(true), []);
	const onPhaseChange = useCallback((next: SessionPhase) => {
		setPhase(next);
		if (next.name === "ended") setMenuOpen(false);
	}, []);

	useEffect(() => session?.setPaused(isMenuOpen), [session, isMenuOpen]);
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			const { key, target, repeat } = event;
			const isInGame = session && ["playing", "paused"].includes(session.phase().name);
			// Space still presses a button that was reached with the keyboard.
			const isOnButton = target instanceof HTMLButtonElement;
			if (isInGame && !repeat && (key === "Escape" || (key === " " && !isOnButton))) {
				event.preventDefault();
				setMenuOpen((open) => !open);
			}
			if (session?.phase().name === "playing" && !isMenuOpen) {
				const command = hotkeyCommand(event);
				if (command) session.send(command);
			}
			if (key.toLowerCase() === "m" && !(target instanceof HTMLInputElement)) audio.setMuted(!audio.isMuted);
		};
		// A mouse click should not leave a button focused, because space would press it again.
		const onClick = ({ target, detail }: MouseEvent) => {
			if (session && detail > 0 && target instanceof HTMLButtonElement) target.blur();
		};
		const unlock = () => {
			audio.unlock();
			if (!session) audio.playMenuMusic();
		};
		addEventListener("keydown", onKey);
		addEventListener("click", onClick);
		addEventListener("pointerdown", unlock);
		return () => {
			removeEventListener("keydown", onKey);
			removeEventListener("click", onClick);
			removeEventListener("pointerdown", unlock);
		};
	}, [session, isMenuOpen]);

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
	const connect = async (open: () => Promise<OnlineMatch>) => {
		setBusy(true);
		setError(null);
		try {
			play(await open());
		} catch (cause) {
			console.error("Could not open the match", cause);
			setError(connectionError(cause));
		} finally {
			setBusy(false);
		}
	};
	const quit = () => {
		session?.leave();
		audio.stopMusic();
		show({ name: "menu" });
	};
	const start = ({ balance, presetName, difficulty }: MatchSetup, opponent: "computer" | "online") => {
		if (opponent === "computer") play(new LocalMatch({ balance, difficulty }));
		else void connect(() => hostMatch({ balance, presetName }));
	};
	const join = (code: string) => {
		if (/^[A-Z]{4}$/.test(code)) void connect(() => joinMatch(code));
		else setError("error.badCode");
	};

	const errorText = error && t(error);
	let panel: ReactNode = null;
	const showMenu = () => show({ name: "menu" });
	if (screen.name === "menu") {
		const open = (destination: MenuDestination) =>
			show(destination === "local" ? { name: "setup", opponent: "computer" } : { name: destination });
		panel = <MenuScreen onOpen={open} />;
	} else if (screen.name === "settings") {
		panel = <SettingsScreen audio={audio} onBack={showMenu} />;
	} else if (screen.name === "online") {
		const host = () => show({ name: "setup", opponent: "online" });
		panel = <OnlineScreen isBusy={isBusy} error={errorText} onHost={host} onJoin={join} onBack={showMenu} />;
	} else if (screen.name === "setup") {
		const { opponent } = screen;
		panel = (
			<SetupScreen
				opponent={opponent}
				isBusy={isBusy}
				error={errorText}
				onStart={(setup) => start(setup, opponent)}
				onBack={() => show({ name: opponent === "online" ? "online" : "menu" })}
			/>
		);
	} else if (phase) {
		panel = matchPanel({
			session: screen.session,
			phase,
			isMenuOpen,
			onResume: () => setMenuOpen(false),
			onQuit: quit,
		});
	}
	return (
		<>
			<GameCanvas audio={audio} session={session} onPhaseChange={onPhaseChange} onMenu={openMenu} />
			{panel && (
				<div
					className="overlay"
					onPointerDown={({ target, currentTarget }) => {
						if (target === currentTarget) setMenuOpen(false);
					}}
				>
					{panel}
				</div>
			)}
		</>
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
function matchPanel({ session, phase, isMenuOpen, onResume, onQuit }: MatchPanelOptions): ReactNode {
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
			return isMenuOpen ? <PauseDialog session={session} audio={audio} onResume={onResume} onQuit={onQuit} /> : null;
		default:
			return phase satisfies never;
	}
}
