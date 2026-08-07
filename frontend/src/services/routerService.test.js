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
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("../api/client", () => ({
  apiClient: apiClientMock,
}));

import { routerService } from "./routerService";


describe("routerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the offset and limit pagination contract", async () => {
    apiClientMock.get.mockResolvedValue({
      items: [],
      total: 0,
      offset: 25,
      limit: 25,
    });

    const result = await routerService.list({
      page: 2,
      pageSize: 25,
    });

    expect(apiClientMock.get).toHaveBeenCalledWith(
      "/routers",
      {
        query: {
          offset: 25,
          limit: 25,
        },
      },
    );
    expect(result).toMatchObject({
      page: 2,
      pageSize: 25,
    });
  });
});
