import { apiClient } from "../api/client";


export const alertService = {
  list(options = {}) {
    return apiClient.get("/alerts", { query: options });
  },

  acknowledge(alertId) {
    return apiClient.post(`/alerts/${alertId}/acknowledge`);
  },
};
