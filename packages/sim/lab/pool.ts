import { once } from "node:events";
import { availableParallelism, setPriority } from "node:os";
import { Worker } from "node:worker_threads";
import type { MatchResult, MatchSetup } from "./match.ts";

/** Memory speed limits the matches, so more workers than real cores only slow each other down. */
const WORKER_COUNT = Math.max(1, Math.floor(availableParallelism() / 2));
const LOW_PRIORITY = 10;

const workers: Worker[] = [];

function startWorkers(): void {
	setPriority(LOW_PRIORITY);
	while (workers.length < WORKER_COUNT) {
		workers.push(new Worker(new URL("./worker.ts", import.meta.url)));
	}
}

async function playOn(worker: Worker, setup: MatchSetup): Promise<MatchResult> {
	const answer = once(worker, "message");
	worker.postMessage(setup);

	const [result] = await answer;
	return result;
}

/** Plays matches on several cores and returns the results in the same order. */
export async function playAll(setups: readonly MatchSetup[]): Promise<MatchResult[]> {
	startWorkers();

	const results: MatchResult[] = [];
	const queue = setups.entries();
	const drain = async (worker: Worker) => {
		// The workers share one iterator, so each match is played once.
		for (const [i, setup] of queue) results[i] = await playOn(worker, setup);
	};
	await Promise.all(workers.map(drain));

	return results;
}

export async function closePool(): Promise<void> {
	await Promise.all(workers.splice(0).map((worker) => worker.terminate()));
}
