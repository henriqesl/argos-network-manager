import { apiClient } from "../api/client";


export const auditService = {
  list(options = {}) {
    return apiClient.get("/audit", {
      query: options,
    });
  },
};
