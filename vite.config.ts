import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Standard multi-asset build for Netlify hosting. The JS/CSS are hashed and
// the floor-map image and brand fonts are emitted as separate hashed files so
// the CDN can cache them independently of the (small) HTML entry.
export default defineConfig({
  plugins: [react()],
});
