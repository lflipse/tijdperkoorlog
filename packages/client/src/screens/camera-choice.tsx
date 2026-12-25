import { useState } from "react";
import { CAMERA_MODES, type CameraMode, cameraMode, setCameraMode } from "../game/camera-mode.ts";
import { t } from "../i18n/language.ts";
import { Choice } from "./choice.tsx";

export function CameraChoice() {
	const [mode, setMode] = useState(cameraMode);
	const change = (next: CameraMode) => {
		setCameraMode(next);
		setMode(next);
	};

	const options = CAMERA_MODES.map((value) => ({ value, label: t(`camera.${value}`) }));
	return <Choice label={t("camera.label")} options={options} value={mode} onChange={change} />;
}
