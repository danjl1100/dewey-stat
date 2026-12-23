import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

// `public/.gitkeep` is copied to `dist/`, so git and cargo always see that folder.
export default defineConfig({ plugins: [svelte()] });
