// Regenerates golden.json from the legacy sim in git history: node packages/sim/test/record-golden.ts
import { writeFileSync } from "node:fs";
import { legacyDriver } from "./legacy.ts";
import { play, SCENARIOS } from "./scenarios.ts";

const golden: Record<string, string[]> = {};
for (const scenario of SCENARIOS) {
	const kinds = new Set<string>();
	let maxAge = 0;
	let maxSchool = 0;
	golden[scenario.name] = play(scenario, legacyDriver(scenario), (s) => {
		for (const p of s.projectiles as string[][]) kinds.add(p[0] ?? "");
		for (const u of s.units as string[][]) if (u[10]) kinds.add(u[10]);
		for (const u of s.units as string[][]) if (u[2]?.includes("super")) kinds.add("super");
		for (const p of s.players as number[][]) {
			maxAge = Math.max(maxAge, p[2] ?? 0);
			maxSchool = Math.max(maxSchool, p[15] ?? 0);
		}
	});
	console.log(
		scenario.name,
		`${golden[scenario.name]?.length}s`,
		`age ${maxAge}`,
		`school ${maxSchool}`,
		[...kinds].join(" "),
	);
}
writeFileSync(new URL("./golden.json", import.meta.url), `${JSON.stringify(golden)}\n`);
