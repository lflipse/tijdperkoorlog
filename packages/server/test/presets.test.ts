import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { plainBalance } from "@tijdperk/sim/balance";
import { startServer, type TestServer } from "./helpers.ts";

describe("server HTTP API", () => {
	const password = "correct-horse";
	let server: TestServer;

	before(async () => {
		server = await startServer({ ADMIN_PASSWORD: password });
	});

	after(() => server.stop());

	const put = (name: string, body: unknown) =>
		fetch(`${server.url}/api/presets/${encodeURIComponent(name)}`, {
			method: "PUT",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		});

	const list = async () => (await fetch(`${server.url}/api/presets`)).json();

	test("stores, lists and deletes a preset", async () => {
		// Given - a balance with one changed knob
		const name = "Snelle start 2.0";
		const balance = { ...plainBalance("school"), knobs: { startGold: 900 } };

		// When - it is saved
		const saved = await put(name, balance);

		// Then - it is listed until it is deleted
		assert.equal(saved.status, 204);
		assert.deepEqual(await list(), [{ name, balance }]);
		await fetch(`${server.url}/api/presets/${encodeURIComponent(name)}`, { method: "DELETE" });
		assert.deepEqual(await list(), []);
	});

	for (const name of ["../escape", ".hidden", "a/b", "..", "x".repeat(41)]) {
		test(`rejects the preset name ${name.slice(0, 12)}`, async () => {
			const response = await put(name, plainBalance("balanced"));
			assert.ok([400, 404].includes(response.status));
			assert.deepEqual(await list(), []);
		});
	}

	test("rejects a balance that is out of range", async () => {
		const response = await put("broken", { ...plainBalance("balanced"), knobs: { trainTime: -1 } });
		assert.equal(response.status, 400);
	});

	test("asks for the admin password on the monitor", async () => {
		// Given - the monitor address
		const url = `${server.url}/monitor/`;
		const authorization = `Basic ${Buffer.from(`admin:${password}`).toString("base64")}`;

		// When - it is opened without and with the password
		const [anonymous, admin] = await Promise.all([
			fetch(url),
			fetch(url, { headers: { authorization } }),
		]);

		const api = await fetch(`${server.url}/monitor/api`);

		// Then - only the admin gets in, also for the data behind the page
		assert.deepEqual([anonymous.status, admin.status, api.status], [401, 200, 401]);
	});
});

test("has no monitor without an admin password", async () => {
	const server = await startServer();
	const response = await fetch(`${server.url}/monitor/`);
	await server.stop();
	assert.equal(response.status, 404);
});
