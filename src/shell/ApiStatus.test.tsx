import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiStatus } from "./ApiStatus";
import { jsonResponse, stubFetch } from "../radar/testData";

// The bodies are the ones core produces for `GET /api/health`.
const OK_BODY = { status: "ok", version: "0.1.0", database: "ok" };
const NO_DB_BODY = { status: "ok", version: "0.1.0", database: "unavailable" };

function renderStatus() {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <ApiStatus />
    </QueryClientProvider>,
  );
}

async function elapse(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

// Waits for the badge to show `text`. A `Response` body is read by the runtime in tasks the fake
// clock does not drive, so the answer is waited for, not advanced to.
async function showing(text: string) {
  await act(async () => {
    await vi.waitFor(() => {
      expect(status()).toHaveTextContent(text);
    });
  });
}

const status = () => screen.getByRole("status");
const neverAnswers = () => new Promise<Response>(() => undefined);

describe("ApiStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("is neutral and says comprobando while the first answer is pending", () => {
    stubFetch(neverAnswers);

    renderStatus();

    expect(status()).toHaveTextContent("API · comprobando");
    expect(status()).toHaveAttribute("data-state", "checking");
    expect(status().querySelector("span")).toHaveClass("bg-text-subtle");
    expect(status().querySelector("span")).not.toHaveClass("shadow-[0_0_8px_var(--success)]");
  });

  it("is success and says ok when status and database are ok", async () => {
    const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(OK_BODY)));

    renderStatus();
    await showing("API · ok");
    expect(status()).toHaveAttribute("data-state", "ok");
    expect(status().querySelector("span")).toHaveClass("bg-success");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/health");
  });

  it("is warning and says sin base de datos when the database is unavailable", async () => {
    stubFetch(() => Promise.resolve(jsonResponse(NO_DB_BODY)));

    renderStatus();
    await showing("API · sin base de datos");
    expect(status()).toHaveAttribute("data-state", "no-db");
    expect(status().querySelector("span")).toHaveClass("bg-warning");
  });

  it("is danger with a static ring and says sin conexión when the request fails", async () => {
    stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));

    renderStatus();
    await showing("API · sin conexión");
    expect(status()).toHaveAttribute("data-state", "offline");
    expect(status().querySelector("span")).toHaveClass("bg-danger");
    const ring = status().querySelector("[data-part='ring']");
    expect(ring).toHaveClass(
      "size-4",
      "opacity-45",
      "border-danger",
      "shadow-[0_0_6px_var(--danger)]",
    );
  });

  it("has the ring only in the offline state", async () => {
    stubFetch(() => Promise.resolve(jsonResponse(OK_BODY)));

    renderStatus();
    await showing("API · ok");

    expect(status().querySelector("[data-part='ring']")).toBeNull();
  });

  it("says sin conexión when core answers with an HTTP error", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ error_code: "internal_error" }, 500)));

    renderStatus();
    await showing("API · sin conexión");
  });

  it("says sin conexión when the body is not core's health body", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ status: "ok" })));

    renderStatus();
    await showing("API · sin conexión");
  });

  it("says sin conexión when core does not answer in 5 s", async () => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    stubFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason as Error);
          });
        }),
    );

    renderStatus();
    await showing("API · comprobando");

    controller.abort(new DOMException("The operation timed out.", "TimeoutError"));
    await showing("API · sin conexión");

    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it("asks again every 30 s and shows the new answer", async () => {
    let body: unknown = OK_BODY;
    const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(body)));

    renderStatus();
    await showing("API · ok");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    body = NO_DB_BODY;
    await elapse(29_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await elapse(1_000);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    await showing("API · sin base de datos");
  });

  it("keeps the last state, and does not go back to comprobando, while a later check is pending", async () => {
    const answers = [() => Promise.resolve(jsonResponse(OK_BODY)), neverAnswers];
    const fetchMock = stubFetch(() => (answers.shift() ?? neverAnswers)());

    renderStatus();
    await showing("API · ok");
    await elapse(30_000);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(status()).toHaveTextContent("API · ok");
  });

  it("goes to sin conexión when a later check fails, and recovers when core answers again", async () => {
    const answers = [
      () => Promise.resolve(jsonResponse(OK_BODY)),
      () => Promise.reject(new TypeError("Failed to fetch")),
      () => Promise.resolve(jsonResponse(OK_BODY)),
    ];
    stubFetch(() => (answers.shift() ?? neverAnswers)());

    renderStatus();
    await showing("API · ok");
    await elapse(30_000);
    await showing("API · sin conexión");

    await elapse(30_000);
    await showing("API · ok");
  });

  it("asks again when the tab comes back into view", async () => {
    const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(OK_BODY)));

    renderStatus();
    await showing("API · ok");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
