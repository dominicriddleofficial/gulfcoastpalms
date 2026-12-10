import { Suspense, createElement } from "react";
import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { preloadPage } from "./preloadPage";

describe("preloadPage", () => {
  it("shares the pending load and forwards props before and after preload", async () => {
    const received: string[] = [];
    const Page = ({ recordId }: { recordId: string }) => {
      received.push(recordId);
      return null;
    };
    const load = vi.fn(async () => ({ default: Page }));
    const Preloaded = preloadPage(load);
    const view = render(createElement(Suspense, { fallback: null }, createElement(Preloaded, { recordId: "first" })));
    await act(async () => { await Preloaded.preload(); });
    expect(load).toHaveBeenCalledTimes(1);
    expect(received).toContain("first");
    view.rerender(createElement(Preloaded, { recordId: "second" }));
    expect(received.at(-1)).toBe("second");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("allows another preload after a failed download", async () => {
    const load = vi.fn()
      .mockRejectedValueOnce(new Error("download failed"))
      .mockResolvedValueOnce({ default: () => null });
    const Preloaded = preloadPage(load);
    await expect(Preloaded.preload()).rejects.toThrow("download failed");
    await expect(Preloaded.preload()).resolves.toHaveProperty("default");
    expect(load).toHaveBeenCalledTimes(2);
  });
});