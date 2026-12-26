import { mkdtemp, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.ts";
import { readConfig } from "../src/config.ts";

export type TestServer = { readonly url: string; stop(): Promise<void> };

/** Starts the real server on a free port with an empty data folder. */
export async function startServer(env: Record<string, string> = {}): Promise<TestServer> {
	const dataDir = await mkdtemp(join(tmpdir(), "tijdperk-"));
	const app = createApp(readConfig({ PORT: "0", DATA_DIR: dataDir, ...env }));
	await app.listen(0);

	const address = app.transport.server?.address() as AddressInfo;
	return {
		url: `http://localhost:${address.port}`,
		async stop() {
			await app.gracefullyShutdown(false);
			await rm(dataDir, { recursive: true });
		},
	};
}

/** Polls until the condition holds, so tests never sleep for a fixed time. */
export async function until(condition: () => boolean, timeoutMs = 5000): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	while (!condition()) {
		if (Date.now() > deadline) throw new Error(`Timed out waiting for ${condition}`);
		await new Promise((resolve) => setTimeout(resolve, 10));
	}
}
