import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type BalanceConfig, balanceSchema } from "@tijdperk/sim/balance";
import { z } from "zod";
import { log } from "../log.ts";

/** Doubles as the file name, so separators and leading dots are not allowed. */
export const presetNameSchema = z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,39}$/u);
const MAX_PRESETS = 200;
const EXTENSION = ".json";

export type Preset = { readonly name: string; readonly balance: BalanceConfig };

export class TooManyPresetsError extends Error {
	override readonly name = "TooManyPresetsError";
}

function isMissingFile(error: unknown): boolean {
	return error instanceof Error && "code" in error && error.code === "ENOENT";
}

/** Balance presets as one JSON file each, so good ones can be copied into git. */
export class PresetStore {
	readonly #directory: string;

	constructor(directory: string) {
		this.#directory = directory;
	}

	async list(): Promise<Preset[]> {
		const names = await this.#names();
		const presets = await Promise.all(names.map((name) => this.#read(name)));
		return presets.filter((preset) => preset !== null).sort((a, b) => a.name.localeCompare(b.name));
	}

	async save({ name, balance }: Preset): Promise<void> {
		await mkdir(this.#directory, { recursive: true });

		const names = await this.#names();
		if (!names.includes(name) && names.length >= MAX_PRESETS) throw new TooManyPresetsError();

		// Written to a temporary file first, so a crash cannot leave half a preset.
		const temporary = join(this.#directory, `.${randomUUID()}.tmp`);
		await writeFile(temporary, `${JSON.stringify(balance, null, "\t")}\n`);
		await rename(temporary, this.#path(name));
	}

	async delete(name: string): Promise<void> {
		await rm(this.#path(name), { force: true });
	}

	async #names(): Promise<string[]> {
		const files = await readdir(this.#directory).catch((error: unknown) => {
			if (isMissingFile(error)) return [];
			throw error;
		});
		return files
			.filter((file) => file.endsWith(EXTENSION))
			.map((file) => file.slice(0, -EXTENSION.length))
			.filter((name) => presetNameSchema.safeParse(name).success);
	}

	/** Skips files that were edited by hand into something invalid. */
	async #read(name: string): Promise<Preset | null> {
		try {
			const content: unknown = JSON.parse(await readFile(this.#path(name), "utf8"));
			return { name, balance: balanceSchema.parse(content) };
		} catch (error) {
			if (!isMissingFile(error)) log.error("skipped unreadable preset", error, { name });
			return null;
		}
	}

	#path(name: string): string {
		return join(this.#directory, presetNameSchema.parse(name) + EXTENSION);
	}
}
