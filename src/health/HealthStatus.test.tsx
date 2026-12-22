import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HealthStatus } from "./HealthStatus";

// fetch is the only mock: it is the boundary to core. The bodies are the ones core produces
// (`GET /api/health` and its `{"error_code": ...}` error responses).
function stubFetch(implementation: () => Promise<Response>) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function renderHealthStatus() {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <HealthStatus />
    </QueryClientProvider>,
  );
}

describe("HealthStatus", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the loading state while the request is pending", () => {
    stubFetch(() => new Promise<Response>(() => undefined));

    renderHealthStatus();

    expect(screen.getByRole("status")).toHaveTextContent("Checking core");
  });

  it("shows the ok state with the version from core", async () => {
    const fetchMock = stubFetch(() =>
      Promise.resolve(jsonResponse({ status: "ok", version: "0.1.0", database: "ok" }, 200)),
    );

    renderHealthStatus();

    expect(await screen.findByText("Core is ok, version 0.1.0.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/health");
  });

  it("shows the error state with the error code when core answers with an error", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ error_code: "internal_error" }, 500)));

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (internal_error)",
    );
  });

  it("shows the error state when the request fails", async () => {
    stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent("Core is not available.");
  });

  it("shows an unknown error code when a 200 body has no version", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ status: "ok", database: "ok" }, 200)));

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });

  it("shows an unknown error code when a 200 body does not say ok", async () => {
    stubFetch(() =>
      Promise.resolve(jsonResponse({ status: "down", version: "0.1.0", database: "ok" }, 200)),
    );

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });

  it("shows an unknown error code when a 200 body has a version that is not a string", async () => {
    stubFetch(() =>
      Promise.resolve(jsonResponse({ status: "ok", version: 1, database: "ok" }, 200)),
    );

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });

  it("shows an unknown error code when a 200 body has no database", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ status: "ok", version: "0.1.0" }, 200)));

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });

  it("shows an unknown error code when a 200 body has a database state that core does not send", async () => {
    stubFetch(() =>
      Promise.resolve(jsonResponse({ status: "ok", version: "0.1.0", database: "degraded" }, 200)),
    );

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });

  it("shows an unknown error code when a 200 body is not JSON", async () => {
    stubFetch(() =>
      Promise.resolve(
        new Response("<html>proxy page</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
      ),
    );

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });

  it("shows an unknown error code when the error code is not lowercase snake_case", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ error_code: "Bad Code" }, 500)));

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });

  it("shows an unknown error code when the error body is not core's", async () => {
    stubFetch(() =>
      Promise.resolve(
        new Response("<html>502 Bad Gateway</html>", {
          status: 502,
          headers: { "content-type": "text/html" },
        }),
      ),
    );

    renderHealthStatus();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Core is not available (unknown_error)",
    );
  });
});
