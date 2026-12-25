import { balanceSchema } from "@tijdperk/sim/balance";
import express, { Router } from "express";
import { type PresetStore, presetNameSchema, TooManyPresetsError } from "./preset-store.ts";

export function presetRoutes(store: PresetStore): Router {
	const router = Router();

	router.get("/", async (_request, response) => {
		response.json(await store.list());
	});

	router.put("/:name", express.json({ limit: "32kb" }), async (request, response) => {
		const name = presetNameSchema.safeParse(request.params.name);
		const balance = balanceSchema.safeParse(request.body);
		if (!name.success || !balance.success) {
			response.status(400).json({ error: "invalidPreset" });
			return;
		}

		try {
			await store.save({ name: name.data, balance: balance.data });
			response.status(204).end();
		} catch (error) {
			if (!(error instanceof TooManyPresetsError)) throw error;
			response.status(409).json({ error: "tooManyPresets" });
		}
	});

	router.delete("/:name", async (request, response) => {
		const name = presetNameSchema.safeParse(request.params.name);
		if (!name.success) {
			response.status(400).json({ error: "invalidPreset" });
			return;
		}

		await store.delete(name.data);
		response.status(204).end();
	});

	return router;
}
