import { apiClient } from "../api/client";


function normalizeRouterList(response) {
  if (Array.isArray(response)) {
    return {
      items: response,
      total: response.length,
      page: 1,
      pageSize: response.length,
    };
  }

  const items =
    response?.items
    ?? response?.routers
    ?? response?.results
    ?? [];

  return {
    items,
    total: response?.total ?? items.length,
    page:
      response?.page
      ?? Math.floor(
        (response?.offset ?? 0)
        / (response?.limit || items.length || 1),
      ) + 1,
    pageSize:
      response?.page_size
      ?? response?.pageSize
      ?? response?.limit
      ?? items.length,
  };
}


export const routerService = {
  async list({
    page = 1,
    pageSize = 100,
  } = {}) {
    const response = await apiClient.get(
      "/routers",
      {
        query: {
          offset: (page - 1) * pageSize,
          limit: pageSize,
        },
      },
    );

    return normalizeRouterList(response);
  },

  getById(routerId, options = {}) {
    return apiClient.get(
      `/routers/${routerId}`,
      options,
    );
  },

  create(routerData) {
    return apiClient.post(
      "/routers",
      routerData,
    );
  },

  update(routerId, routerData) {
    return apiClient.patch(
      `/routers/${routerId}`,
      routerData,
    );
  },

  deactivate(routerId) {
    return apiClient.delete(
      `/routers/${routerId}`,
    );
  },
};
