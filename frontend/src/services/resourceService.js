import { api, unwrap } from "./api.js";

/** Generic tenant-scoped CRUD client for /contacts, /leads, /followups, /campaigns, /templates. */
export function resource(path) {
  return {
    list: (params) => unwrap(api.get(path, { params })),
    get: (id) => unwrap(api.get(`${path}/${id}`)),
    create: (body) => unwrap(api.post(path, body)),
    update: (id, body) => unwrap(api.patch(`${path}/${id}`, body)),
    remove: (id) => unwrap(api.delete(`${path}/${id}`)),
  };
}

export const contactsApi = {
  ...resource("/contacts"),
  tags: () => unwrap(api.get("/contacts/meta/tags")),
  import: (contacts) => unwrap(api.post("/contacts/import", { contacts })),
  emails: (id) => unwrap(api.get(`/contacts/${id}/emails`)),
};
export const leadsApi = { ...resource("/leads"), pipeline: () => unwrap(api.get("/leads/meta/pipeline")) };
export const followUpsApi = { ...resource("/followups"), complete: (id) => unwrap(api.post(`/followups/${id}/complete`)) };
export const campaignsApi = {
  ...resource("/campaigns"),
  preview: (id) => unwrap(api.get(`/campaigns/${id}/preview`)),
  launch: (id) => unwrap(api.post(`/campaigns/${id}/launch`)),
  schedule: (id, scheduledAt) => unwrap(api.post(`/campaigns/${id}/schedule`, { scheduledAt })),
  cancel: (id) => unwrap(api.post(`/campaigns/${id}/cancel`)),
  emails: (id) => unwrap(api.get(`/campaigns/${id}/emails`)),
};
export const templatesApi = resource("/templates");
export const notificationsApi = {
  list: (params) => unwrap(api.get("/notifications", { params })),
  unreadCount: () => unwrap(api.get("/notifications/unread-count")),
  read: (id) => unwrap(api.post(`/notifications/${id}/read`)),
  readAll: () => unwrap(api.post("/notifications/read-all")),
  remove: (id) => unwrap(api.delete(`/notifications/${id}`)),
};
export const teamApi = {
  list: () => unwrap(api.get("/team")),
  invite: (body) => unwrap(api.post("/team/invite", body)),
  update: (id, body) => unwrap(api.patch(`/team/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/team/${id}`)),
};
export const analyticsApi = {
  dashboard: () => unwrap(api.get("/analytics/dashboard")),
  overview: (days) => unwrap(api.get("/analytics/overview", { params: { days } })),
};
export const orgApi = {
  current: () => unwrap(api.get("/organizations/current")),
  update: (body) => unwrap(api.patch("/organizations/current", body)),
  create: (name) => unwrap(api.post("/organizations", { name })),
};
export const userApi = {
  update: (body) => unwrap(api.patch("/users/me", body)),
  changePassword: (body) => unwrap(api.post("/users/me/password", body)),
};
export const billingApi = { usage: () => unwrap(api.get("/billing/usage")) };
