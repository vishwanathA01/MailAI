import { gmailRequest } from "./gmail.client.js";

/** Returns ids of messages added to INBOX since `startHistoryId`, plus the latest historyId. */
export async function listGmailHistory(mailbox, startHistoryId) {
  const messageIds = new Set();
  let pageToken;
  let historyId = startHistoryId;
  do {
    const page = await gmailRequest(mailbox, "/history", {
      query: { startHistoryId, historyTypes: "messageAdded", labelId: "INBOX", maxResults: 500, ...(pageToken ? { pageToken } : {}) },
    });
    for (const h of page.history || []) for (const added of h.messagesAdded || []) messageIds.add(added.message.id);
    historyId = page.historyId || historyId;
    pageToken = page.nextPageToken;
  } while (pageToken);
  return { messageIds: [...messageIds], historyId };
}
