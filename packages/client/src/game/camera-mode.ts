import { readStored, writeStored } from "../storage.ts";

/** How the mouse or a finger moves the camera; keys and scrolling always work. */
export const CAMERA_MODES = ["drag", "edge"] as const;
export type CameraMode = (typeof CAMERA_MODES)[number];

const STORAGE_KEY = "tpk_camera";
let current: CameraMode = CAMERA_MODES.find((mode) => mode === readStored(STORAGE_KEY)) ?? "drag";

export function cameraMode(): CameraMode {
	return current;
}

export function setCameraMode(mode: CameraMode): void {
	current = mode;
	writeStored(STORAGE_KEY, mode);
}
