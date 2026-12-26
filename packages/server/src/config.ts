import { fileURLToPath } from "node:url";
import { z } from "zod";

const pathFromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const configSchema = z.object({
	PORT: z.coerce.number().int().min(0).max(65535).default(8000),
	/** Folder where balance presets are stored. */
	DATA_DIR: z.string().default(pathFromHere("../../../data")),
	CLIENT_DIR: z.string().default(pathFromHere("../../client/dist")),
	/** Enables the monitor page; without it the page does not exist. */
	ADMIN_PASSWORD: z.string().min(8).optional(),
	MAX_ROOMS: z.coerce.number().int().positive().default(50),
});
export type Config = z.infer<typeof configSchema>;

export function readConfig(env: NodeJS.ProcessEnv): Config {
	// Docker Compose passes unset variables as empty strings.
	const filled = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ""));
	return configSchema.parse(filled);
}
