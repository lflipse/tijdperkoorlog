import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { Client, type Room } from "@colyseus/sdk";
import { type BalanceConfig, plainBalance } from "@tijdperk/sim/balance";
import type { Command } from "@tijdperk/sim/commands";
import { matchSummarySchema } from "@tijdperk/sim/summary";
import type { MatchState } from "../src/match/match-state.ts";
import { startServer, type TestServer, until } from "./helpers.ts";

type MatchClient = Room<unknown, MatchState>;

/** Rich players and quick units keep the tests short. */
const RICH: BalanceConfig = {
	...plainBalance("school"),
	knobs: { startGold: 100_000, trainTime: 0.1 },
};

describe("match room", { concurrency: true }, () => {
	let server: TestServer;
	before(async () => {
		server = await startServer({ MAX_ROOMS: "20" });
	});

	after(() => server.stop());

	async function openLobby(balance = RICH): Promise<{ host: MatchClient; guest: MatchClient }> {
		const host: MatchClient = await new Client(server.url).create("match", {
			balance,
			presetName: "test",
		});

		const guest: MatchClient = await new Client(server.url).joinById(host.roomId);
		for (const room of [host, guest]) {
			room.onMessage("*", () => {});
			room.reconnection.minUptime = 0;
		}

		await until(() => host.state.players?.length === 2 && guest.state.players?.length === 2);

		return { host, guest };
	}

	async function startMatch(balance = RICH): Promise<{ host: MatchClient; guest: MatchClient }> {
		const { host, guest } = await openLobby(balance);
		guest.send("ready");
		await until(() => host.state.phase === "playing" && guest.state.phase === "playing");
		return { host, guest };
	}

	const send = (room: MatchClient, command: Command) => room.send("command", command);

	test("shows the guest the balance and starts when the guest is ready", async () => {
		// Given - a guest who entered the four letter code
		const { host, guest } = await openLobby();
		assert.match(host.roomId, /^[A-Z]{4}$/);
		assert.deepEqual(JSON.parse(guest.state.balance), RICH);
		assert.equal(guest.state.phase, "waiting");

		// When - the guest agrees
		guest.send("ready");

		// Then - the match runs
		await until(() => guest.state.phase === "playing" && guest.state.tick > 10);
	});

	test("accepts another guest after the first one left the lobby", async () => {
		// Given - a lobby that the guest leaves again
		const { host, guest } = await openLobby();
		await guest.leave();
		await until(() => host.state.players.length === 1);

		// When - somebody else uses the same code
		const next: MatchClient = await new Client(server.url).joinById(host.roomId);

		// Then - that player gets the seat
		await until(() => host.state.players[1]?.sessionId === next.sessionId);
	});

	test("closes the lobby when the host leaves", async () => {
		const { host, guest } = await openLobby();
		let isClosed = false;
		guest.onLeave(() => {
			isClosed = true;
		});

		await host.leave();
		await until(() => isClosed);
	});

	test("lets the guest train units and build a school", async () => {
		// Given - a running match with school rules
		const { host, guest } = await startMatch();

		// When - the guest gives two commands
		send(guest, { type: "train", unit: 0 });
		send(guest, { type: "school" });

		// Then - the host sees both results
		await until(() => (host.state.players[1]?.schoolBuildLeft ?? 0) > 0);
		await until(() => [...host.state.units.values()].some((unit) => unit.side === 1));
	});

	test("pauses while a player is gone and continues after the reconnect", async () => {
		// Given - a running match
		const { host, guest } = await startMatch();

		// When - the guest's connection breaks
		guest.connection.close(4010);

		// Then - the match pauses, and continues with the same seat
		await until(() => host.state.phase === "paused");
		await until(() => host.state.phase === "playing");
		send(guest, { type: "train", unit: 1 });
		await until(() => [...host.state.units.values()].some((unit) => unit.key === "cave_range"));
	});

	test("gives the win to the player who stays and offers no seat to strangers", async () => {
		// Given - a running match
		const { host, guest } = await startMatch();

		// When - the guest leaves on purpose
		await guest.leave();

		// Then - the host wins and the code no longer works
		await until(() => host.state.phase === "ended");
		assert.equal(host.state.winner, 0);
		await assert.rejects(new Client(server.url).joinById(host.roomId));
	});

	test("starts a rematch once both players want one", async () => {
		// Given - a match with fragile bases that ends quickly
		const { host, guest } = await startMatch({
			...RICH,
			knobs: { ...RICH.knobs, walkSpeed: 4 },
			units: { cave_melee: { damage: 1_000_000 } },
		});

		send(host, { type: "train", unit: 0 });
		await until(() => guest.state.phase === "ended", 20_000);

		const summary = matchSummarySchema.parse(JSON.parse(guest.state.summary));

		assert.ok(Math.max(...summary.players[0].army) > 0);

		// When - first one and then both ask for a rematch
		host.send("ready");
		await until(() => guest.state.players[0]?.ready === true);
		assert.equal(guest.state.round, 1);
		guest.send("ready");

		// Then - a fresh round starts
		await until(
			() => guest.state.round === 2 && guest.state.phase === "playing" && guest.state.winner === -1,
		);

		assert.equal(guest.state.summary, "");
	});

	test("runs a match faster when the host picked a higher game speed", async () => {
		// Given - a match at normal speed and one at three times that speed
		const normal = await startMatch(plainBalance("balanced"));
		const fast = await startMatch({ ...plainBalance("balanced"), knobs: { gameSpeed: 3 } });
		const [normalStart, fastStart] = [normal.guest.state.tick, fast.guest.state.tick];

		// When - the fast match has run 180 steps
		await until(() => fast.guest.state.tick - fastStart >= 180);

		// Then - the normal match has run about 60
		const steps = normal.guest.state.tick - normalStart;
		assert.ok(steps > 40 && steps < 90, `ran ${steps} steps`);
	});

	test("refuses an invalid balance", async () => {
		const balance = { ...RICH, knobs: { startGold: -5 } };
		await assert.rejects(new Client(server.url).create("match", { balance }), { code: 400 });
	});

	test("disconnects a client that sends a malformed command", async () => {
		// Given - a running match
		const { host, guest } = await startMatch();
		guest.reconnection.enabled = false;

		// When - the guest sends something that is not a command
		guest.send("command", { type: "train", unit: 99 });

		// Then - the guest is cut off and the match pauses
		await until(() => host.state.phase !== "playing");
	});
});

test("refuses new rooms when the server is full", async () => {
	// Given - a server that allows one room
	const server = await startServer({ MAX_ROOMS: "1" });
	const create = () => new Client(server.url).create("match", { balance: RICH });
	await create();

	// When / Then - the second room is refused
	await assert.rejects(create(), { code: 503 });
	await server.stop();
});
