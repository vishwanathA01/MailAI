import { api, unwrap } from "./api.js";

export const workflowService = {
  list: () => unwrap(api.get("/workflows")),
  get: (id) => unwrap(api.get(`/workflows/${id}`)),
  catalog: () => unwrap(api.get("/workflows/catalog")),
  create: (body) => unwrap(api.post("/workflows", body)),
  update: (id, body) => unwrap(api.put(`/workflows/${id}`, body)),
  toggle: (id) => unwrap(api.patch(`/workflows/${id}/toggle`)),
  remove: (id) => unwrap(api.delete(`/workflows/${id}`)),
  run: (id, { emailId, dryRun = true } = {}) => unwrap(api.post(`/workflows/${id}/run`, { emailId, dryRun })),
  executions: (params) => unwrap(api.get("/workflows/executions", { params })),
};
