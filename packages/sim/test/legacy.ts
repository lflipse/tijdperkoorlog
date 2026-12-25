import { execFileSync } from "node:child_process";
import { type Driver, mulberry32, type Scenario } from "./scenarios.ts";

/** Last commit that contains the original JavaScript sim. */
const LEGACY_COMMIT = "0b6b0cc";

const PRELUDE = `const AGES=["cave","knight","medival","miltary","future"];const UTYPES=["melee","range","tank","super_soldier"];
function framePaths(spec){if(typeof spec[0]==="string"&&typeof spec[1]==="number"){return Array(spec[2]).fill("")}return spec}
function applyEv(){}
`;

function legacyFile(path: string): string {
	return execFileSync("git", ["show", `${LEGACY_COMMIT}:${path}`], { encoding: "utf8", maxBuffer: 1e8 });
}

/** Loads a fresh copy of the legacy sim, so rule changes cannot leak between scenarios. */
export function legacyDriver(scenario: Scenario): Driver {
	const source = `${PRELUDE}${legacyFile("src/sim.js")}\n${legacyFile("src/ai.js")}\nreturn {newGame,step,CMD,get G(){return G}}`;
	const random = mulberry32(scenario.seed);
	const math = Object.create(Math, { random: { value: random } });
	const legacy = new Function("M", "Math", source)(JSON.parse(legacyFile("src/manifest.json")), math);
	legacy.newGame(scenario.mode, scenario.difficulty, scenario.rules, false);
	const anim = (a: any) => (a ? [a.n, a.f, a.t, a.on] : null);
	return {
		command: (side, name, ...args) => legacy.CMD[name](side, ...args),
		grant(side, gold, xp) {
			legacy.G.P[side].money += gold;
			legacy.G.P[side].exp += xp;
		},
		step: () => legacy.step(),
		isOver: () => legacy.G.ph === "end",
		snapshot: () => ({
			winner: legacy.G.win,
			players: legacy.G.P.map((p: any) => [
				p.money, p.exp, p.stage, p.base.hp, p.base.max, p.base.slots,
				p.base.tur.map((t: any) => (t ? [t.k, anim(t.an), t.rot, t.q.map((u: any) => u.id)] : null)),
				p.queue.map((q: any) => [q[0], q[1], q[2]]),
				p.loading, p.loadFinish, p.tw, p.twDur, p.spCd, p.healOn, p.heal,
				p.sch, p.sb, p.ra, p.rd, p.rg, p.idle, p.wp,
			]),
			units: legacy.G.U.map((u: any) => [
				u.id, u.s, u.k, u.x, u.hp, u.max, u.st, anim(u.an), u.dying, u.dieT,
				u.barb ? "barbarian" : u.mil ? "militia" : null,
			]),
			projectiles: legacy.G.J.map((j: any) => [
				j.k, j.s, j.x ?? null, j.y ?? null, j.rot ?? null, j.ttl ?? null, j.tex ?? null, anim(j.an),
			]),
		}),
	};
}
