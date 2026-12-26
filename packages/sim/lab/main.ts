import { parseArgs } from "node:util";
import { z } from "zod";
import { BASE_RULES, balanceSchema, plainBalance } from "../src/balance.ts";
import { reportBeatComputer } from "./beat-computer.ts";
import { reportMetric } from "./metric.ts";
import { closePool } from "./pool.ts";
import { reportVersus } from "./versus.ts";

const USAGE = `Usage: npm run lab -- <report> [options]

Reports
  metric          which number predicts the winner best
  beat-computer   which strategy beats the computer most often
  versus          how fair and varied 1v1 is

Options
  --rules original|balanced|school    default balanced
  --matches <number>                  default 1000
  --difficulty 0|1|2                  for beat-computer, default 0
  --try '{"knobs":{"startGold":300}}' for versus; compares a change with the base rules, repeatable`;

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		rules: { type: "string", default: "balanced" },
		matches: { type: "string", default: "1000" },
		difficulty: { type: "string", default: "0" },
		try: { type: "string", multiple: true, default: [] },
	},
});
const base = z.enum(BASE_RULES).parse(values.rules);
const matches = z.coerce.number().int().min(100).parse(values.matches);
const difficulty = z.literal([0, 1, 2]).parse(Number(values.difficulty));
const variants = values.try.map((json) => balanceSchema.parse({ ...JSON.parse(json), base }));

switch (positionals[0]) {
	case "metric":
		await reportMetric(base, matches);
		break;
	case "beat-computer":
		await reportBeatComputer({ base, difficulty }, matches);
		break;
	case "versus":
		await reportVersus([plainBalance(base), ...variants], matches);
		break;
	default:
		console.log(USAGE);
}

await closePool();
