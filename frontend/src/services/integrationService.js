import { api, unwrap } from "./api.js";

export const integrationService = {
  status: () => unwrap(api.get("/integrations/status")),
  connect: (provider) => unwrap(api.get(`/integrations/${provider}/connect`)),
  mailboxes: () => unwrap(api.get("/mailboxes")),
  sync: (id) => unwrap(api.post(`/mailboxes/${id}/sync`)),
  setDefault: (id) => unwrap(api.post(`/mailboxes/${id}/default`)),
  disconnect: (id) => unwrap(api.delete(`/mailboxes/${id}`)),
};
