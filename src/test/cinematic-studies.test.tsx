import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import CanopyStudy from "@/components/cinematic/CanopyStudy";
import CoastalWork from "@/components/cinematic/CoastalWork";
import { cinematicServices } from "@/data/cinematicHero";

it("compares the two palm illustrations and retains service attribution without WebGL", () => {
  const { container } = render(<MemoryRouter><CanopyStudy /></MemoryRouter>);
  expect(screen.getByRole("button", { name: "Time-lapse" })).toHaveAttribute("aria-pressed", "true");
  expect(container.querySelector("video")).not.toHaveAttribute("src");
  fireEvent.click(screen.getByRole("button", { name: "After" }));
  expect(screen.getByRole("img")).toHaveAttribute("src", "/trim/after.webp");
  fireEvent.click(screen.getByRole("button", { name: "3D palm" }));
  expect(screen.getByRole("slider")).toHaveValue("100");
  fireEvent.click(screen.getByRole("button", { name: "Before" }));
  const tree = container.querySelector(".canopy-specimen img");
  const before = tree?.getAttribute("src");
  fireEvent.click(screen.getByRole("button", { name: "After" }));
  expect(screen.getByRole("slider")).toHaveValue("100");
  expect(tree?.getAttribute("src")).not.toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "Before" }));
  expect(tree?.getAttribute("src")).toBe(before);
  expect(screen.getByRole("link")).toHaveAttribute("href", cinematicServices[1].quoteHref);
  expect(container.querySelector("canvas")).toBeNull();
});

it("waits for a gesture on the static view, then falls back to real stills on a media error", async () => {
  const fetchFilm = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("film"));
  const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:trim");
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  try {
    const { container } = render(<MemoryRouter><CanopyStudy /></MemoryRouter>);
    const media = container.querySelector("video")!;
    expect(media).not.toHaveAttribute("src");
    expect(fetchFilm).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play time-lapse" })); });
    expect(fetchFilm).toHaveBeenCalledWith("/trim/trim.mp4", expect.anything());
    expect(media).toHaveAttribute("src", "blob:trim");
    expect(play).toHaveBeenCalledTimes(1);
    fireEvent.error(media);
    expect(screen.getByRole("img")).toHaveAttribute("src", "/trim/before.webp");
    expect(screen.queryByRole("button", { name: "Play time-lapse" })).toBeNull();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "80" } });
    expect(screen.getByRole("img")).toHaveAttribute("src", "/trim/after.webp");
  } finally {
    play.mockRestore();
    fetchFilm.mockRestore();
    create.mockRestore();
    revoke.mockRestore();
  }
});

it("cycles through projects from the keyboard and keeps the focused control mounted", async () => {
  render(<MemoryRouter><CoastalWork /></MemoryRouter>);
  const next = await screen.findByRole("button", {name: "Next photo"}, { timeout: 4000 });
  next.focus();
  fireEvent.keyDown(next, {key: "ArrowLeft"});
  expect(screen.getByText(/07 \/ 07/)).toBeVisible();
  expect(next).toHaveFocus();
  fireEvent.click(next);
  expect(screen.getByText(/01 \/ 07/)).toBeVisible();
});
