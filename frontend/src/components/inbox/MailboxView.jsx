import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Archive, MailOpen, Mail, RefreshCw, Trash2 } from "lucide-react";
import Button from "../common/Button.jsx";
import EmailList from "./EmailList.jsx";
import EmailViewer from "./EmailViewer.jsx";
import EmailSearch from "./EmailSearch.jsx";
import EmailFilters from "./EmailFilters.jsx";
import { useEmailList, useEmailMutation, useUpdateEmail } from "../../hooks/useEmails.js";
import { emailService } from "../../services/emailService.js";
import { useEmailStore } from "../../store/emailStore.js";

const FILTER_KEYS = ["q", "unread", "priority", "category", "label", "status", "page"];

/** Two-pane mail UI shared by Inbox, Starred, Sent, Drafts and Scheduled. URL holds the selection and filters. */
export default function MailboxView({ folder, title, showFilters = false, headerActions, emptyMessage }) {
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("email");
  const filters = useMemo(() => Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || undefined])), [params]);
  const query = { folder, limit: 30, ...filters };
  const { data, isLoading, isFetching, refetch } = useEmailList(query);
  const { selectedIds, clearSelected, setSelected } = useEmailStore();
  const update = useUpdateEmail();
  const bulk = useEmailMutation(({ action }) => emailService.bulk(selectedIds, action), {
    success: (res) => `${res.modified} email(s) updated`,
    onSuccess: clearSelected,
  });

  useEffect(() => () => clearSelected(), [folder, clearSelected]);

  const setFilters = (next) => {
    const p = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => v && k !== "page" && p.set(k, v));
    if (selectedId) p.set("email", selectedId);
    setParams(p, { replace: true });
  };
  const open = (email) => {
    const p = new URLSearchParams(params);
    p.set("email", email._id);
    setParams(p);
    if (!email.isRead && email.direction === "inbound") update.mutate({ id: email._id, isRead: true });
  };
  const close = () => {
    const p = new URLSearchParams(params);
    p.delete("email");
    setParams(p);
  };
  const setPage = (page) => {
    const p = new URLSearchParams(params);
    p.set("page", String(page));
    setParams(p);
  };
  const allIds = data?.items?.map((e) => e._id) || [];
  const allChecked = allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));

  return (
    <div className={`mail-layout ${selectedId ? "has-selection" : ""}`}>
      <section className="mail-list-pane" aria-label={`${title} list`}>
        <div className="mail-toolbar">
          <div className="row">
            <h2 style={{ flex: 1 }}>{title}</h2>
            {headerActions}
            <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => refetch()} aria-label="Refresh" className={isFetching ? "" : ""} />
          </div>
          <EmailSearch value={filters.q} onChange={(q) => setFilters({ ...filters, q })} />
          {showFilters && <EmailFilters filters={filters} onChange={setFilters} />}
          <div className="row" style={{ minHeight: 28 }}>
            <label className="checkbox small">
              <input type="checkbox" checked={allChecked} onChange={() => setSelected(allChecked ? [] : allIds)} /> Select all
            </label>
            {selectedIds.length > 0 && (
              <>
                <span className="muted small">{selectedIds.length} selected</span>
                <span className="spacer" />
                <Button size="sm" icon={Mail} onClick={() => bulk.mutate({ action: "read" })} aria-label="Mark read" title="Mark read" />
                <Button size="sm" icon={MailOpen} onClick={() => bulk.mutate({ action: "unread" })} aria-label="Mark unread" title="Mark unread" />
                <Button size="sm" icon={Archive} onClick={() => bulk.mutate({ action: "archive" })} aria-label="Archive" title="Archive" />
                <Button size="sm" variant="danger" icon={Trash2} onClick={() => bulk.mutate({ action: folder === "trash" ? "delete" : "trash" })} aria-label="Trash" title="Move to trash" />
              </>
            )}
          </div>
        </div>
        <div className="mail-list">
          <EmailList data={data} isLoading={isLoading} selectedId={selectedId} onOpen={open} onPage={setPage} folder={folder} emptyMessage={emptyMessage} />
        </div>
      </section>
      <section className="mail-view-pane" aria-label="Email">
        <EmailViewer emailId={selectedId} onClose={close} />
      </section>
    </div>
  );
}
