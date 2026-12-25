import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react()],
	// Hashed files get their own folder, apart from the sprites in public/assets.
	build: { assetsDir: "app" },
	server: { host: true, proxy: { "/api": "http://localhost:8000" } },
});
