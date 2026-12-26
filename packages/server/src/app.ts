import { basicAuth, defineRoom, defineServer, type Server } from "@colyseus/core";
import { monitor } from "@colyseus/monitor";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import type { Config } from "./config.ts";
import { MatchRoom } from "./match/match-room.ts";
import { presetRoutes } from "./presets/preset-routes.ts";
import { PresetStore } from "./presets/preset-store.ts";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function createApp(config: Config): Server {
	MatchRoom.config = { maxRooms: config.MAX_ROOMS };

	const presets = new PresetStore(config.DATA_DIR);
	return defineServer({
		greet: false,
		transport: new WebSocketTransport({ maxPayload: 4096 }),
		rooms: { match: defineRoom(MatchRoom) },
		express: (app) => {
			app.disable("x-powered-by");

			app.get("/health", (_request, response) => {
				response.json({ ok: true });
			});

			app.use("/api/presets", presetRoutes(presets));

			if (config.ADMIN_PASSWORD) {
				const guard = basicAuth({ users: { admin: config.ADMIN_PASSWORD } });
				app.use("/monitor", monitor({ use: [guard] }));
			}

			app.use(
				"/app",
				express.static(`${config.CLIENT_DIR}/app`, { immutable: true, maxAge: "1y" }),
			);

			app.use("/assets", express.static(`${config.CLIENT_DIR}/assets`, { maxAge: ONE_DAY_MS }));
			app.use(express.static(config.CLIENT_DIR, { cacheControl: false }));
		},
	});
}
