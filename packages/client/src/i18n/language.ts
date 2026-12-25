import { useSyncExternalStore } from "react";
import { readStored, writeStored } from "../storage.ts";
import { en, type MessageKey } from "./en.ts";
import { nl } from "./nl.ts";

export const LANGUAGES = { en: "English", nl: "Nederlands" } as const;
export type Language = keyof typeof LANGUAGES;

const MESSAGES: Record<Language, Record<MessageKey, string>> = { en, nl };
const STORAGE_KEY = "tpk_language";

function isLanguage(value: string | null): value is Language {
	return value !== null && value in LANGUAGES;
}

function initialLanguage(): Language {
	const stored = readStored(STORAGE_KEY);
	if (isLanguage(stored)) return stored;
	return navigator.language.startsWith("nl") ? "nl" : "en";
}

let current = initialLanguage();
const listeners = new Set<() => void>();
document.documentElement.lang = current;

export function setLanguage(language: Language): void {
	current = language;
	document.documentElement.lang = language;
	writeStored(STORAGE_KEY, language);
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** Rerenders the component when the player picks another language. */
export function useLanguage(): Language {
	return useSyncExternalStore(subscribe, () => current);
}

export function t(key: MessageKey, params: Readonly<Record<string, string | number>> = {}): string {
	return MESSAGES[current][key].replace(/\{(\w+)\}/g, (match, name: string) =>
		String(params[name] ?? match),
	);
}
