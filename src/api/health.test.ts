import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "./errors";
import { fetchHealth, HEALTH_TIMEOUT_MS } from "./health";
import { jsonResponse, stubFetch } from "../radar/testData";

// The bodies are the ones core produces (`GET /api/health` and its `{"error_code": ...}` errors).
const OK_BODY = { status: "ok", version: "0.1.0", database: "ok" };

async function errorCodeOf(promise: Promise<unknown>) {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiError);
  return (error as ApiError).errorCode;
}

describe("fetchHealth", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns the body of core when it says ok", async () => {
    const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(OK_BODY)));

    await expect(fetchHealth()).resolves.toEqual(OK_BODY);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/health");
  });

  it("returns the body when the database is unavailable", async () => {
    const body = { ...OK_BODY, database: "unavailable" };
    stubFetch(() => Promise.resolve(jsonResponse(body)));

    await expect(fetchHealth()).resolves.toEqual(body);
  });

  it("gives up after 5 s: the request carries a signal that times out", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = stubFetch(() => Promise.resolve(jsonResponse(OK_BODY)));

    await fetchHealth();

    expect(HEALTH_TIMEOUT_MS).toBe(5000);
    expect(timeout).toHaveBeenCalledWith(5000);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("rejects when the request is aborted by the timeout", async () => {
    const controller = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    stubFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason as Error);
          });
        }),
    );

    const result = fetchHealth();
    controller.abort(new DOMException("The operation timed out.", "TimeoutError"));

    await expect(result).rejects.toThrow("The operation timed out.");
  });

  it("throws the error code of core when it answers with an error", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ error_code: "internal_error" }, 500)));

    expect(await errorCodeOf(fetchHealth())).toBe("internal_error");
  });

  it("throws an unknown error code when the error code is not lowercase snake_case", async () => {
    stubFetch(() => Promise.resolve(jsonResponse({ error_code: "Bad Code" }, 500)));

    expect(await errorCodeOf(fetchHealth())).toBe("unknown_error");
  });

  it("throws an unknown error code when the error body is not core's", async () => {
    stubFetch(() =>
      Promise.resolve(
        new Response("<html>502 Bad Gateway</html>", {
          status: 502,
          headers: { "content-type": "text/html" },
        }),
      ),
    );

    expect(await errorCodeOf(fetchHealth())).toBe("unknown_error");
  });

  it("throws the network error as it is when the request fails", async () => {
    stubFetch(() => Promise.reject(new TypeError("Failed to fetch")));

    await expect(fetchHealth()).rejects.toThrow("Failed to fetch");
  });

  it.each([
    ["has no version", { status: "ok", database: "ok" }],
    ["does not say ok", { ...OK_BODY, status: "down" }],
    ["has a version that is not a string", { ...OK_BODY, version: 1 }],
    ["has no database", { status: "ok", version: "0.1.0" }],
    ["has a database state that core does not send", { ...OK_BODY, database: "degraded" }],
  ])("throws an unknown error code when a 200 body %s", async (_name, body) => {
    stubFetch(() => Promise.resolve(jsonResponse(body)));

    expect(await errorCodeOf(fetchHealth())).toBe("unknown_error");
  });

  it("throws an unknown error code when a 200 body is not JSON", async () => {
    stubFetch(() =>
      Promise.resolve(
        new Response("<html>proxy page</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
      ),
    );

    expect(await errorCodeOf(fetchHealth())).toBe("unknown_error");
  });
});
