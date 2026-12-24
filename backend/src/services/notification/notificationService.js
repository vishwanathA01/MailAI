import { Notification } from "../../models/index.js";
import { emitToOrg, emitToUser } from "../../realtime/socket.js";

/** Creates a notification for one user (userId) or for every member of the organization. */
export async function createNotification({ organizationId, userId = null, type = "system", title, message = "", link, severity = "info", metadata }) {
  const notification = await Notification.create({ organizationId, userId, type, title, message, link, severity, metadata });
  const payload = notification.toObject();
  if (userId) emitToUser(userId, "notification:new", payload);
  else emitToOrg(organizationId, "notification:new", payload);
  return notification;
}

export const visibleTo = (organizationId, userId) => ({ organizationId, $or: [{ userId: null }, { userId }] });
