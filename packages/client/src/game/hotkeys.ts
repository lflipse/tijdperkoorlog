import type { Command } from "@tijdperk/sim/commands";

const COMMANDS: Readonly<Record<string, Command>> = {
	"1": { type: "train", unit: 0 },
	"2": { type: "train", unit: 1 },
	"3": { type: "train", unit: 2 },
	"4": { type: "train", unit: "super_soldier" },
	q: { type: "special" },
	e: { type: "evolve" },
};

type KeyPress = Pick<KeyboardEvent, "code" | "key" | "repeat" | "ctrlKey" | "metaKey" | "altKey">;

/** The command behind a key. Holding a key gives one command, so nobody spends gold by accident. */
export function hotkeyCommand({
	code,
	key,
	repeat,
	ctrlKey,
	metaKey,
	altKey,
}: KeyPress): Command | null {
	if (repeat || ctrlKey || metaKey || altKey) return null;
	// Digits go by position, because some keyboard layouts need shift for them.
	const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
	return COMMANDS[digit ?? key.toLowerCase()] ?? null;
}
