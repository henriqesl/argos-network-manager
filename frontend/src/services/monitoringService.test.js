import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const apiClientMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock("../api/client", () => ({
  apiClient: apiClientMock,
}));

import { monitoringService } from "./monitoringService";


describe("monitoringService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queues polling for only the selected router", async () => {
    apiClientMock.post.mockResolvedValue({
      queued: 1,
    });

    await monitoringService.triggerRouterPolling(42);

    expect(apiClientMock.post).toHaveBeenCalledOnce();
    expect(apiClientMock.post).toHaveBeenCalledWith(
      "/monitoring/routers/42/poll",
    );
  });
});
