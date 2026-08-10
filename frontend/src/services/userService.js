import { apiClient } from "../api/client";

export const userService = {
  list() {
    return apiClient.get("/users");
  },

  create(userData) {
    return apiClient.post("/users", userData);
  },

  update(userId, userData) {
    return apiClient.patch(`/users/${userId}`, userData);
  },
};
