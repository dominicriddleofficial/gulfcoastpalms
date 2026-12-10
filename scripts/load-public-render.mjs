import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { loadEnv } from "vite";

export async function loadPublicRenderer(root) {
  const directory = path.join(root, "node_modules/.cache/gcp");
  const assets = JSON.parse(await fs.readFile(path.join(directory, "render-assets.json"), "utf8"));
  const outfile = path.join(directory, "public-render.cjs");
  await build({
    entryPoints: [path.join(root, "scripts/render-public.tsx")],
    platform: "node", format: "cjs", bundle: true, packages: "external", jsx: "automatic", outfile,
    alias: { "@": path.join(root, "src"), "@img": path.join(root, "src/assets") },
    define: {
      "import.meta.env": JSON.stringify({ ...loadEnv("production", root, "VITE_"), PROD: true, DEV: false, SSR: true }),
      "process.env.NODE_ENV": '"production"',
    },
    logLevel: "silent",
    plugins: [{
      name: "built-client-assets",
      setup(builder) {
        builder.onResolve({ filter: /\.(?:png|jpe?g|webp|avif|svg|gif)(?:\?|$)/ }, args => {
          const id = args.path.startsWith("@img/") ? path.join("src/assets", args.path.slice(5)) :
            args.path.startsWith("@/") ? path.join("src", args.path.slice(2)) :
            path.relative(root, path.resolve(args.resolveDir, args.path));
          return { path: id, namespace: "client-asset" };
        });
        builder.onLoad({ filter: /.*/, namespace: "client-asset" }, args => {
          if (!assets[args.path]) throw new Error("Missing asset from the client build: " + args.path);
          return { contents: assets[args.path], loader: "js" };
        });
        builder.onLoad({ filter: /\.css(\?raw)?$/ }, async args => ({
          contents: args.path.endsWith("?raw") ? await fs.readFile(args.path.slice(0, -4), "utf8") : "", loader: "text",
        }));
      },
    }],
  });
  process.env.NODE_ENV = "production";
  return createRequire(import.meta.url)(outfile).renderPublicPage;
}
