import { Frown, Meh, Smile } from "lucide-react";

const map = { positive: { icon: Smile, cls: "badge-green" }, neutral: { icon: Meh, cls: "" }, negative: { icon: Frown, cls: "badge-red" } };

export default function SentimentIndicator({ sentiment, compact }) {
  if (!sentiment) return null;
  const { icon: Icon, cls } = map[sentiment] || map.neutral;
  return (
    <span className={`badge ${cls}`} title={`Sentiment: ${sentiment}`}>
      <Icon size={12} />
      {!compact && sentiment}
    </span>
  );
}
