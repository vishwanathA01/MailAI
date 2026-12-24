import { Inbox } from "lucide-react";
import EmailCard from "./EmailCard.jsx";
import { EmptyState } from "../common/Loader.jsx";
import Pagination from "../common/Pagination.jsx";
import { useEmailStore } from "../../store/emailStore.js";
import { useUpdateEmail } from "../../hooks/useEmails.js";

export default function EmailList({ data, isLoading, selectedId, onOpen, onPage, folder, emptyMessage }) {
  const { selectedIds, toggleSelected } = useEmailStore();
  const update = useUpdateEmail();
  if (isLoading && !data) {
    return (
      <div style={{ padding: 14 }} className="stack">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 64 }} />)}
      </div>
    );
  }
  if (!data?.items?.length) return <EmptyState icon={Inbox} title="Nothing here" message={emptyMessage || "No emails match this view."} />;
  return (
    <>
      {data.items.map((email) => (
        <EmailCard
          key={email._id}
          email={email}
          folder={folder}
          selected={email._id === selectedId}
          checked={selectedIds.includes(email._id)}
          onToggleCheck={() => toggleSelected(email._id)}
          onOpen={() => onOpen(email)}
          onStar={() => update.mutate({ id: email._id, isStarred: !email.isStarred })}
        />
      ))}
      <Pagination pagination={data.pagination} onChange={onPage} />
    </>
  );
}
