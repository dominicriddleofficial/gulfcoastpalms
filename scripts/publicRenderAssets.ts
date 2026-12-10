import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite";

// Let the HTML renderer import precisely the URLs that the browser build emitted,
// including each width in a vite-imagetools srcset. No second image encoding pass.
export function publicRenderAssets(): Plugin {
  return {
    name: "public-render-assets",
    apply: "build",
    async writeBundle() {
      const assets: Record<string, string> = {};
      for (const id of this.getModuleIds()) {
        if (!id.startsWith(path.resolve("src/assets") + path.sep)) continue;
        const code = this.getModuleInfo(id)?.code;
        if (!code || !/^\s*export default /.test(code)) continue;
        assets[path.relative(process.cwd(), id)] = code.replace(/__VITE_ASSET__([\w$]+)__/g, (_, reference) => "/" + this.getFileName(reference));
      }
      const dir = path.resolve("node_modules/.cache/gcp");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, "render-assets.json"), JSON.stringify(assets));
    },
  };
}
