import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { jsonResponse, stubFetch } from "../radar/testData";
import { PageHeader } from "./PageHeader";
import { stubViewport } from "./testViewport";

function renderHeader() {
  stubFetch(() =>
    Promise.resolve(jsonResponse({ status: "ok", version: "0.1.0", database: "ok" })),
  );
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <PageHeader eyebrow="EXAMPLE · 3 ITEMS" title="Example module" />
    </QueryClientProvider>,
  );
}

describe("PageHeader", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("has the eyebrow and the title", () => {
    renderHeader();

    expect(screen.getByText("EXAMPLE · 3 ITEMS")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Example module" })).toBeInTheDocument();
  });

  it("has the API status and the theme toggle at the right of the title, 16 px apart", async () => {
    renderHeader();

    const header = screen.getByRole("banner");
    const title = screen.getByRole("heading", { level: 1 }).parentElement;
    const status = await screen.findByRole("status");
    const toggle = screen.getByRole("button", { name: "Tema oscuro" }).parentElement;

    expect(header).toHaveClass("flex", "items-center", "gap-4");
    expect([...header.children]).toEqual([title, status, toggle]);
    expect(title).toHaveClass("flex-1");
    expect(screen.getByRole("button", { name: "Tema claro" })).toBeInTheDocument();
  });

  describe("below 768 px", () => {
    it("is the mobile header, with the API status and the theme toggle in its place at the right", async () => {
      stubViewport({ width: 390 });
      renderHeader();

      const header = screen.getByRole("banner");
      const slot = header.querySelector('[data-part="actions"]');
      expect(screen.getAllByRole("banner")).toHaveLength(1);
      expect(screen.getByText("ATALAYA")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "Example module" })).toHaveClass(
        "text-xl",
      );
      expect(slot).toHaveClass("flex", "items-center", "gap-2");
      const status = await screen.findByRole("status");
      expect(slot).toContainElement(status);
      expect(slot).toContainElement(screen.getByRole("button", { name: "Tema oscuro" }));
      expect(slot).toContainElement(screen.getByRole("button", { name: "Tema claro" }));
      // The toggle's buttons keep their look and get a touch area of 44 px tall.
      for (const name of ["Tema oscuro", "Tema claro"]) {
        expect(screen.getByRole("button", { name })).toHaveClass("before:-inset-y-[9px]");
      }
      // Exactly one of each: the desktop header is not mounted too.
      expect(screen.getAllByRole("status")).toHaveLength(1);
      expect(within(header).getAllByRole("button")).toHaveLength(2);
    });

    it("is the desktop header from 768 px: the controls beside the title, no brand", () => {
      stubViewport({ width: 768 });
      renderHeader();

      expect(screen.queryByText("ATALAYA")).not.toBeInTheDocument();
      expect(screen.getByRole("banner")).toHaveClass("gap-4");
      expect(screen.getByRole("button", { name: "Tema oscuro" }).className).not.toContain(
        "before:",
      );
    });
  });
});
