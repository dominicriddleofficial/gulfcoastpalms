// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { JSDOM } from "jsdom";
import { expect, it } from "vitest";

const source = readFileSync("public/frame-protection.js", "utf8");
const host = "gulfcoastpalmservices.com";
function fixture(hostname: string, framed: boolean) {
  const dom = new JSDOM('<body><div id="root"><button>Staff action</button></div></body>');
  const document = dom.window.document;
  const self = {};
  runInNewContext(source, { window: { self, top: framed ? {} : self }, document, location: { hostname, href: "https://" + hostname + "/admin" } });
  document.dispatchEvent(new dom.window.Event("DOMContentLoaded"));
  return document;
}
it("makes the framed production app inert and opens the real site separately", () => {
  const document = fixture(host, true);
  expect(document.getElementById("root")?.hidden).toBe(true);
  expect(document.querySelector("a")?.getAttribute("rel")).toContain("noopener");
  expect(document.querySelector("a")?.href).toBe("https://" + host + "/admin");
});
it("preserves ordinary navigation and editor previews", () => {
  for (const document of [fixture(host, false), fixture("preview.example", true)]) {
    expect(document.getElementById("root")?.hidden).toBe(false);
    expect(document.querySelector("a")).toBeNull();
  }
});
