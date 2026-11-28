import api from "../index";

// Score Master API - defines point values per category (e.g. O2D, Checklist,
// Ticket). This module only manages the master list; nothing consumes these
// values to compute scores yet.
export const scoreMasterApi = {
  getAll: async () => {
    try {
      const response = await api.get("/api/score-master");
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch score master list");
    }
  },

  create: async (data) => {
    try {
      const response = await api.post("/api/score-master", data);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to create score");
    }
  },

  update: async (id, data) => {
    try {
      const response = await api.put(`/api/score-master/${id}`, data);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to update score");
    }
  },

  getHistory: async (id) => {
    try {
      const response = await api.get(`/api/score-master/${id}/history`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch score history");
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/api/score-master/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to delete score");
    }
  },

  // Every active employee's My Score (all categories, weighted per Score
  // Master), computed in one batched pass server-side. `period` should
  // always be passed explicitly ("all"|"week"|"month"|"quarter"|"year"|
  // "custom") - the backend only falls back to the Score Master default
  // period when `period` is entirely absent from the request, which this
  // report never wants (it always has an explicit selection, "All Time"
  // included).
  getAllEmployeesScore: async ({ period = "all", startDate, endDate } = {}) => {
    try {
      const response = await api.get("/api/score/all-employees", { params: { period, startDate, endDate } });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch employee score report");
    }
  },

  // Employee Score Report drill-down: one employee's all-time score plus
  // their weekly snapshot history (written by the Monday cron).
  getEmployeeScoreDetail: async (userId) => {
    try {
      const response = await api.get(`/api/score/employee/${userId}`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch employee score detail");
    }
  },

  // Employee Score Report "View" drill-down: the actual delayed/pending
  // tasks (O2D/Non-O2D/Checklist/Tickets) behind one employee's Delayed/
  // Pending counts, for the same period the report grid is currently
  // filtered to.
  getEmployeeTaskDetails: async (userId, { period = "all", startDate, endDate } = {}) => {
    try {
      const response = await api.get(`/api/score/employee/${userId}/tasks`, { params: { period, startDate, endDate } });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch employee task details");
    }
  },

  // Profile > My Score: the logged-in user's own score for a period. Same
  // response shape as one row of getAllEmployeesScore (score + status
  // counts), so it feeds EmployeeScoreHistory's "This Period" band directly.
  getMyOverallScore: async ({ period = "all", startDate, endDate } = {}) => {
    try {
      const response = await api.get("/api/score/my-overall", { params: { period, startDate, endDate } });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch my score");
    }
  },

  // Profile > My Score: own all-time score + weekly snapshot history. Same
  // payload as getEmployeeScoreDetail but scoped server-side to the caller.
  getMyScoreDetail: async () => {
    try {
      const response = await api.get("/api/score/my-detail");
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch my score history");
    }
  },

  // Profile > My Score: own late/delayed/pending tasks for the period.
  getMyTaskDetails: async ({ period = "all", startDate, endDate } = {}) => {
    try {
      const response = await api.get("/api/score/my-tasks", { params: { period, startDate, endDate } });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch my task details");
    }
  },

  // Admin-configured default reporting period (Score Master > default
  // period) - governs My Score/Employee Score Report whenever a caller
  // doesn't explicitly ask for a period (e.g. the header gauge).
  getScoreSettings: async () => {
    try {
      const response = await api.get("/api/score-master/settings");
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to fetch default score period");
    }
  },

  updateScoreSettings: async (data) => {
    try {
      const response = await api.put("/api/score-master/settings", data);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || "Failed to update default score period");
    }
  },
};

export default scoreMasterApi;
