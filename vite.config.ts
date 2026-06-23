import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Produces ONE self-contained dist/index.html with all JS, CSS, the floor-map
// image and the brand fonts inlined as base64. `npm run build` then copies it
// to meeting-room-finder.html (the path Møterom.app launches).
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: {
    // Inline every asset regardless of size (image is a few MB, fonts ~tens of KB).
    assetsInlineLimit: 100 * 1024 * 1024,
    chunkSizeWarningLimit: 100 * 1024,
    cssCodeSplit: false,
  },
});
