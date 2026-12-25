import { type AgeIndex, UNIT_KEYS } from "@tijdperk/sim/constants";
import { ageOf } from "@tijdperk/sim/keys";
import { type EffectKey, manifest } from "@tijdperk/sim/manifest";
import { z } from "zod";

/** x, y, width and height in the atlas, then offset and size within the untrimmed frame. */
const frameSchema = z.tuple([
	z.number(),
	z.number(),
	z.number(),
	z.number(),
	z.number(),
	z.number(),
	z.number(),
	z.number(),
]);
const atlasSchema = z.object({ fr: z.array(frameSchema.nullable()), sc: z.number() });

type SpriteFrame = z.infer<typeof frameSchema>;
export type Tint = "grey" | "sepia";
type SpriteSheet = {
	readonly image: ImageBitmap;
	readonly frames: readonly (SpriteFrame | null)[];
	/** Scale at which the atlas was stored. */
	readonly scale: number;
	readonly tinted: Map<Tint, CanvasImageSource>;
};

export type SpriteKey =
	`u:${string}:${string}` | `t:${string}:${string}` | `f:${EffectKey}` | `i:${string}`;

function tint(image: ImageBitmap, mode: Tint): CanvasImageSource {
	const canvas = new OffscreenCanvas(image.width, image.height);
	const context = canvas.getContext("2d");
	if (!context) return image;

	context.drawImage(image, 0, 0);

	const pixels = context.getImageData(0, 0, image.width, image.height);
	const { data } = pixels;

	for (let i = 0; i < data.length; i += 4) {
		const [r = 0, g = 0, b = 0] = data.subarray(i, i + 3);
		if (mode === "grey") {
			data.fill((r * 0.3 + g * 0.59 + b * 0.11) * 0.85, i, i + 3);
			continue;
		}

		data[i] = r * 0.393 + g * 0.769 + b * 0.189;
		data[i + 1] = r * 0.349 + g * 0.686 + b * 0.168;
		data[i + 2] = r * 0.272 + g * 0.534 + b * 0.131;
	}

	context.putImageData(pixels, 0, 0);

	return canvas;
}

/** Loads sprite sheets on first use. Until then, drawing code shows simple shapes. */
export class Sprites {
	readonly #sheets = new Map<SpriteKey, SpriteSheet | "loading" | "failed">();

	get(key: SpriteKey): SpriteSheet | null {
		const sheet = this.#sheets.get(key);
		if (sheet === undefined) void this.#load(key);
		return typeof sheet === "object" ? sheet : null;
	}

	image(sheet: SpriteSheet, mode: Tint | null): CanvasImageSource {
		if (!mode) return sheet.image;

		const known = sheet.tinted.get(mode);
		if (known) return known;

		const image = tint(sheet.image, mode);
		sheet.tinted.set(mode, image);

		return image;
	}

	preloadCommon(): void {
		for (const image of manifest.images) this.get(`i:${image}`);
		for (const [key, { anims }] of Object.entries(manifest.turrets)) {
			for (const anim of Object.keys(anims)) this.get(`t:${key}:${anim}`);
		}
	}

	preloadAge(age: AgeIndex): void {
		for (const key of UNIT_KEYS.filter((unit) => ageOf(unit) === age)) {
			for (const anim of Object.keys(manifest.units[key].anims)) this.get(`u:${key}:${anim}`);
		}
	}

	async #load(key: SpriteKey): Promise<void> {
		this.#sheets.set(key, "loading");
		try {
			this.#sheets.set(key, await fetchSheet(key));
		} catch (error) {
			this.#sheets.set(key, "failed");
			console.error(`Could not load sprite ${key}`, error);
		}
	}
}

async function fetchSheet(key: SpriteKey): Promise<SpriteSheet> {
	const url = `/assets/pack/${key.replace(/[:/]/g, ".")}`;
	const [atlas, image] = await Promise.all([fetch(`${url}.json`), fetch(`${url}.webp`)]);
	if (!atlas.ok || !image.ok) throw new Error(`HTTP ${atlas.status} and ${image.status}`);

	const { fr: frames, sc: scale } = atlasSchema.parse(await atlas.json());
	return { image: await createImageBitmap(await image.blob()), frames, scale, tinted: new Map() };
}
