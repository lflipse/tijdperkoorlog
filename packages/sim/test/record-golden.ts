// Regenerates golden.json after an intended rule change: node packages/sim/test/record-golden.ts
import { writeFileSync } from "node:fs";
import { driver } from "./driver.ts";
import { play, SCENARIOS } from "./scenarios.ts";

const golden: Record<string, string[]> = {};
for (const scenario of SCENARIOS) {
	const kinds = new Set<string>();
	let maxAge = 0;
	let maxSchool = 0;
	golden[scenario.name] = play(scenario, driver(scenario), (snapshot) => {
		for (const projectile of snapshot.projectiles as string[][]) kinds.add(projectile[0] ?? "");
		for (const unit of snapshot.units as string[][]) if (unit[10]) kinds.add(unit[10]);
		for (const unit of snapshot.units as string[][])
			if (unit[2]?.includes("super")) kinds.add("super");

		for (const player of snapshot.players as number[][]) {
			maxAge = Math.max(maxAge, player[2] ?? 0);
			maxSchool = Math.max(maxSchool, player[15] ?? 0);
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
