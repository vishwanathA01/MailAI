import { ArrowUp, ChevronsUp, Minus, ArrowDown } from "lucide-react";

const styles = {
  urgent: { cls: "badge-red", icon: ChevronsUp },
  high: { cls: "badge-amber", icon: ArrowUp },
  medium: { cls: "badge-blue", icon: Minus },
  low: { cls: "", icon: ArrowDown },
};

export default function PriorityBadge({ priority }) {
  if (!priority) return null;
  const { cls, icon: Icon } = styles[priority] || styles.medium;
  return (
    <span className={`badge ${cls}`} title={`AI priority: ${priority}`}>
      <Icon size={11} />
      {priority}
    </span>
  );
}
