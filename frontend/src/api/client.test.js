import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";


describe("api client URL resolution", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("resolves a same-origin API path for the production proxy", async () => {
    vi.stubEnv("VITE_API_URL", "/api");

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({
        "content-type": "application/json",
      }),
      text: vi.fn().mockResolvedValue("{}"),
    });

    vi.stubGlobal("fetch", fetchMock);

    const { apiClient } = await import("./client");

    await apiClient.get("/monitoring/status", {
      query: {
        detail: "full",
      },
    });

    const requestUrl = fetchMock.mock.calls[0][0];

    expect(requestUrl).toBeInstanceOf(URL);
    expect(requestUrl.pathname)
      .toBe("/api/monitoring/status");
    expect(requestUrl.searchParams.get("detail"))
      .toBe("full");
    expect(requestUrl.origin)
      .toBe(window.location.origin);
  });
});
