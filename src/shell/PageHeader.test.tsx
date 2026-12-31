import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { jsonResponse, stubFetch } from "../radar/testData";
import { PageHeader } from "./PageHeader";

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
});
