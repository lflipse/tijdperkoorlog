import { type BalanceConfig, balanceSchema } from "@tijdperk/sim/balance";
import { z } from "zod";

const presetsSchema = z.array(z.object({ name: z.string(), balance: balanceSchema }));
export type SavedPreset = z.infer<typeof presetsSchema>[number];

export class PresetRequestError extends Error {
	override readonly name = "PresetRequestError";
}

async function request(path: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(`/api/presets${path}`, init);
	if (!response.ok) throw new PresetRequestError(`HTTP ${response.status}`);
	return response;
}

export async function fetchPresets(): Promise<SavedPreset[]> {
	const response = await request("");
	return presetsSchema.parse(await response.json());
}

export async function savePreset(name: string, balance: BalanceConfig): Promise<void> {
	await request(`/${encodeURIComponent(name)}`, {
		method: "PUT",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(balance),
	});
}

export async function deletePreset(name: string): Promise<void> {
	await request(`/${encodeURIComponent(name)}`, { method: "DELETE" });
}
