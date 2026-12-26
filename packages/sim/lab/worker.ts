import { parentPort } from "node:worker_threads";
import { type MatchSetup, playMatch } from "./match.ts";

parentPort?.on("message", (setup: MatchSetup) => parentPort?.postMessage(playMatch(setup)));
