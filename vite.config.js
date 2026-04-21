import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
	server: {
		port: 3000,
		host: "0.0.0.0",
	},
	build: {
		sourcemap: true,
		outDir: "dist",
	},
	plugins: [react(), tailwindcss()],
});
