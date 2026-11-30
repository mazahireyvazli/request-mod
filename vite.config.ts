import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(async ({ mode }) => {
  // bunx doesn't load .env, and Vite only reads VITE_ variables unless told otherwise
  const env = loadEnv(mode, process.cwd(), "PORT");

  return {
    server: {
      port: env.PORT ? Number(env.PORT) : 5173,
      strictPort: true,
      host: true,
    },
    build: {
      modulePreload: false,
      target: "esnext",
    },
    plugins: [
      sveltekit({
        compilerOptions: {
          // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
          runes: ({ filename }) => (filename.split(/[/\\]/).includes("node_modules") ? undefined : true),

          cssHash(args) {
            return `scoped-${args.hash(args.filename ?? args.css)}`;
          },

          experimental: {
            async: true,
          },
        },

        adapter: adapter({
          pages: "build",
          assets: "build",
          precompress: false,
          strict: true,
        }),

        prerender: {
          entries: ["*", "/index.html"],
          handleUnseenRoutes: "ignore",
        },

        // Chrome extensions can't contain directories that start with an underscore
        appDir: "internal",

        router: {
          type: "hash",
          resolution: "client",
        },

        version: {
          name: "0.0.5", // used for generating file hashes, service worker and etc.
          // The name is fixed, so polling could never detect a new deployment
          pollInterval: 0,
        },

        inlineStyleThreshold: 8192,

        serviceWorker: {
          // Registered by static/start_sveltekit.js, because the extension must not register it
          register: false,
        },
      }),
    ],
  };
});
