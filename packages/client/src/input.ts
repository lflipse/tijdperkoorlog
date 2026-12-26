import { useEffect } from "react";
import type { GameAudio } from "./game/audio.ts";
import { hotkeyCommand } from "./game/hotkeys.ts";
import type { MatchSession } from "./match/match-session.ts";

type KeyboardOptions = {
	readonly audio: GameAudio;
	readonly session: MatchSession | null;
	readonly isMenuOpen: boolean;
	readonly toggleMenu: () => void;
};

/** Is this key press meant to open or close the menu? */
function isMenuKey({ key, target, repeat }: KeyboardEvent): boolean {
	// Space still presses a button that was reached with the keyboard.
	const isOnButton = target instanceof HTMLButtonElement;
	return !repeat && (key === "Escape" || (key === " " && !isOnButton));
}

/** Handles the keys for the menu, the sound and the commands of a match. */
export function useKeyboard({ audio, session, isMenuOpen, toggleMenu }: KeyboardOptions): void {
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			const phase = session?.phase().name;

			if ((phase === "playing" || phase === "paused") && isMenuKey(event)) {
				event.preventDefault();
				toggleMenu();
			}

			if (phase === "playing" && !isMenuOpen) {
				const command = hotkeyCommand(event);
				if (command) session?.send(command);
			}

			const isTyping = event.target instanceof HTMLInputElement;
			if (event.key.toLowerCase() === "m" && !isTyping) audio.setMuted(!audio.isMuted);
		};

		addEventListener("keydown", onKey);
		return () => removeEventListener("keydown", onKey);
	}, [audio, session, isMenuOpen, toggleMenu]);
}

export function useClicks(audio: GameAudio, session: MatchSession | null): void {
	useEffect(() => {
		// A mouse click should not leave a button focused, because space would press it again.
		const onClick = ({ target, detail }: MouseEvent) => {
			if (session && detail > 0 && target instanceof HTMLButtonElement) target.blur();
		};

		const unlockAudio = () => {
			audio.unlock();
			if (!session) audio.playMenuMusic();
		};

		addEventListener("click", onClick);
		addEventListener("pointerdown", unlockAudio);

		return () => {
			removeEventListener("click", onClick);
			removeEventListener("pointerdown", unlockAudio);
		};
	}, [audio, session]);
}
