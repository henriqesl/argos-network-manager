import { apiClient } from "../api/client";


export const monitoringService = {
  getStatus() {
    return apiClient.get(
      "/monitoring/status",
    );
  },

  triggerPolling() {
    return apiClient.post(
      "/monitoring/poll",
    );
  },

  triggerRouterPolling(routerId) {
    return apiClient.post(
      `/monitoring/routers/${routerId}/poll`,
    );
  },

  getRouterMetrics(routerId, range = "24h") {
    return apiClient.get(
      `/monitoring/routers/${routerId}/metrics`,
      {
        query: { range },
      },
    );
  },

  getRouterWireGuard(routerId) {
    return apiClient.get(
      `/monitoring/routers/${routerId}/wireguard`,
    );
  },
};
