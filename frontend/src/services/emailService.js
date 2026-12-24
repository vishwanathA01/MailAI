import { api, unwrap } from "./api.js";

const clean = (params) => Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== "" && v !== null));

export const emailService = {
  list: (params) => unwrap(api.get("/emails", { params: clean(params) })),
  get: (id) => unwrap(api.get(`/emails/${id}`)),
  thread: (id) => unwrap(api.get(`/emails/${id}/thread`)),
  counts: () => unwrap(api.get("/emails/counts")),
  labels: () => unwrap(api.get("/emails/labels")),
  compose: (body) => unwrap(api.post("/emails", body)),
  update: (id, body) => unwrap(api.patch(`/emails/${id}`, body)),
  send: (id) => unwrap(api.post(`/emails/${id}/send`)),
  approve: (id) => unwrap(api.post(`/emails/${id}/approve`)),
  cancel: (id) => unwrap(api.post(`/emails/${id}/cancel`)),
  remove: (id) => unwrap(api.delete(`/emails/${id}`)),
  bulk: (ids, action, label) => unwrap(api.post("/emails/bulk", { ids, action, label })),
  simulateInbound: (body) => unwrap(api.post("/emails/simulate-inbound", body)),
  async downloadAttachment(emailId, index, filename) {
    const res = await api.get(`/emails/${emailId}/attachments/${index}`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
