import { apiClient } from "../api/client";

export const authService = {
  login(credentials) {
    return apiClient.post("/auth/login", credentials);
  },

  getSession() {
    return apiClient.get("/auth/session");
  },

  logout() {
    return apiClient.post("/auth/logout");
  },
};
