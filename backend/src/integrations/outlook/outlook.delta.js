import { graphRequest } from "./outlook.client.js";
import { MESSAGE_SELECT } from "./outlook.messages.js";

const MAX_PAGES = 20;

/** Walks the Graph delta query for the Inbox. Returns changed messages and the new deltaLink. */
export async function outlookInboxDelta(mailbox, deltaLink) {
  let url = deltaLink || `/me/mailFolders/inbox/messages/delta?$select=${MESSAGE_SELECT}`;
  const messages = [];
  for (let page = 0; page < MAX_PAGES && url; page += 1) {
    const res = await graphRequest(mailbox, url, { headers: { Prefer: "odata.maxpagesize=50" } });
    messages.push(...(res.value || []).filter((m) => !m["@removed"]));
    if (res["@odata.deltaLink"]) return { messages, deltaLink: res["@odata.deltaLink"] };
    url = res["@odata.nextLink"];
  }
  return { messages, deltaLink: deltaLink || null };
}
