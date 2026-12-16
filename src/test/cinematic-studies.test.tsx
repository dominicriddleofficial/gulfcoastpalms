import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import CanopyStudy from "@/components/cinematic/CanopyStudy";
import CoastalWork from "@/components/cinematic/CoastalWork";
import { cinematicServices } from "@/data/cinematicHero";

it("compares the two palm illustrations and retains service attribution without WebGL", () => {
  const { container } = render(<MemoryRouter><CanopyStudy /></MemoryRouter>);
  const tree = container.querySelector("img");
  const before = tree?.getAttribute("src");
  fireEvent.click(screen.getByRole("button", { name: "After" }));
  expect(screen.getByRole("slider")).toHaveValue("100");
  expect(tree?.getAttribute("src")).not.toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "Before" }));
  expect(tree?.getAttribute("src")).toBe(before);
  expect(screen.getByRole("link")).toHaveAttribute("href", cinematicServices[1].quoteHref);
  expect(container.querySelector("canvas")).toBeNull();
});

it("cycles through projects from the keyboard and keeps the focused control mounted", async () => {
  render(<MemoryRouter><CoastalWork /></MemoryRouter>);
  const next = await screen.findByRole("button", {name: "Next photo"});
  next.focus();
  fireEvent.keyDown(next, {key: "ArrowLeft"});
  expect(screen.getByText(/07 \/ 07/)).toBeVisible();
  expect(next).toHaveFocus();
  fireEvent.click(next);
  expect(screen.getByText(/01 \/ 07/)).toBeVisible();
});
