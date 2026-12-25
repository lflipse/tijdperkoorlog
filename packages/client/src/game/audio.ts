import { WORLD_WIDTH } from "@tijdperk/sim/constants";
import { manifest } from "@tijdperk/sim/manifest";
import { z } from "zod";
import { readStored, writeStored } from "../storage.ts";

const VOLUME_KEY = "aow_vol";
const GAME_MUSIC = "/assets/audio/music/Glorious Morning.mp3";
/** Optional: put your own file here for music in the menu. */
const MENU_MUSIC = "/assets/audio/music/theme.mp3";
/** Online players hear the same moment of the music within this many seconds. */
const MUSIC_TOLERANCE = 0.08;

const volumeSchema = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]);
type Channel = "effects" | "music";
type SoundOptions = {
	readonly x?: number | null;
	readonly pitch?: number;
	readonly volume?: number;
};

type Graph = {
	readonly context: AudioContext;
	readonly master: GainNode;
	readonly effects: GainNode;
	readonly music: GainNode;
};
type Track = {
	readonly url: string;
	readonly source: AudioBufferSourceNode;
	readonly startedAt: number;
};

function storedVolume(): Record<Channel, number> {
	try {
		const [effects, music] = volumeSchema.parse(JSON.parse(readStored(VOLUME_KEY) ?? "null"));
		return { effects, music };
	} catch {
		return { effects: 1, music: 0.5 };
	}
}

export class GameAudio {
	/** World x coordinate from which positional sounds are heard. */
	listenerX = WORLD_WIDTH / 2;
	isMuted = false;
	readonly volume = storedVolume();
	#graph: Graph | null = null;
	readonly #buffers = new Map<string, Promise<AudioBuffer | null>>();
	readonly #ready = new Map<string, AudioBuffer>();
	#wantedTrack: string | null = null;
	#track: Track | null = null;

	/** Browsers only allow sound after a click, so call this from one. */
	unlock(): void {
		this.#graph ??= this.#createGraph();
		void this.#graph.context.resume();
	}

	preload(): void {
		for (const path of manifest.audio) void this.#load(`/assets/${path}`);
	}

	/** Length of a sound in seconds; 1 until it has loaded. */
	duration(path: string): number {
		return this.#ready.get(`/assets/${path}`)?.duration ?? 1;
	}

	play(path: string, { x = null, pitch = 1, volume = 1 }: SoundOptions = {}): void {
		const url = `/assets/${path}`;
		const buffer = this.#ready.get(url);
		if (!this.#graph || this.isMuted) return;
		if (!buffer) {
			void this.#load(url);
			return;
		}

		const { context, effects } = this.#graph;
		const source = new AudioBufferSourceNode(context, { buffer, playbackRate: pitch });
		const distance = x === null ? 0 : x - this.listenerX;
		const gain = new GainNode(context, {
			gain: volume * Math.max(0, 1 - Math.abs(distance) / 2000),
		});

		const pan = new StereoPannerNode(context, { pan: Math.max(-1, Math.min(1, distance / 1152)) });

		source.connect(gain).connect(pan).connect(effects);
		source.start();
	}

	playGameMusic(): void {
		void this.#playTrack(GAME_MUSIC);
	}

	playMenuMusic(): void {
		void this.#playTrack(MENU_MUSIC);
	}

	stopMusic(): void {
		this.#wantedTrack = null;
		this.#track?.source.stop();
		this.#track = null;
	}

	/** Moves the game music to the given game time when it has drifted. */
	syncMusic(seconds: number): void {
		if (!this.#graph || this.#track?.url !== GAME_MUSIC) return;

		const { buffer } = this.#track.source;
		if (!buffer) return;

		const { duration } = buffer;
		const position = (this.#graph.context.currentTime - this.#track.startedAt) % duration;
		const drift = Math.abs(position - (seconds % duration));

		if (Math.min(drift, duration - drift) > MUSIC_TOLERANCE) {
			this.#start(GAME_MUSIC, buffer, seconds);
		}
	}

	setVolume(channel: Channel, volume: number): void {
		this.volume[channel] = volume;
		if (this.#graph) this.#graph[channel].gain.value = volume;
		writeStored(VOLUME_KEY, JSON.stringify([this.volume.effects, this.volume.music]));
	}

	setMuted(muted: boolean): void {
		this.isMuted = muted;
		if (this.#graph) this.#graph.master.gain.value = muted ? 0 : 1;
	}

	#createGraph(): Graph {
		const context = new AudioContext();
		const master = new GainNode(context, { gain: this.isMuted ? 0 : 1 });
		const effects = new GainNode(context, { gain: this.volume.effects });
		const music = new GainNode(context, { gain: this.volume.music });

		master.connect(context.destination);
		effects.connect(master);
		music.connect(master);

		return { context, master, effects, music };
	}

	#load(url: string): Promise<AudioBuffer | null> {
		const known = this.#buffers.get(url);
		if (known) return known;
		if (!this.#graph) return Promise.resolve(null);

		const buffer = this.#fetch(this.#graph.context, url);
		this.#buffers.set(url, buffer);

		return buffer;
	}

	async #fetch(context: AudioContext, url: string): Promise<AudioBuffer | null> {
		try {
			const response = await fetch(url);
			// Development servers answer missing files with the page itself.
			if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) return null;

			const buffer = await context.decodeAudioData(await response.arrayBuffer());
			this.#ready.set(url, buffer);

			return buffer;
		} catch (error) {
			console.error(`Could not load sound ${url}`, error);
			return null;
		}
	}

	async #playTrack(url: string): Promise<void> {
		if (this.#wantedTrack === url && this.#track) return;

		this.stopMusic();
		this.#wantedTrack = url;

		const buffer = await this.#load(url);
		if (buffer && this.#wantedTrack === url && !this.#track) this.#start(url, buffer, 0);
	}

	#start(url: string, buffer: AudioBuffer, position: number): void {
		if (!this.#graph) return;

		this.#track?.source.stop();

		const { context, music } = this.#graph;
		const source = new AudioBufferSourceNode(context, { buffer, loop: true });
		const offset = position % buffer.duration;

		source.connect(music);
		source.start(0, offset);
		this.#track = { url, source, startedAt: context.currentTime - offset };
	}
}
