import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { readLinks } from "./links.ts";

/** Importing links.txt gives the websites. A mistake in the file fails the build, never the site. */
const links: Plugin = {
  name: "links",
  // Before Vite takes a .txt for a file to serve.
  enforce: "pre",
  load: {
    filter: { id: /\/links\.txt$/ },
    handler: () => ({ code: `export default ${JSON.stringify(readLinks())}`, moduleType: "js" }),
  },
};

export default defineConfig({
  // Two real pages, so an unknown address is a real 404.
  appType: "mpa",
  build: {
    rolldownOptions: { input: ["index.html", "404.html"] },
    // The content policy in public/_headers refuses inlined fonts.
    assetsInlineLimit: 0,
  },
  plugins: [links, react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
