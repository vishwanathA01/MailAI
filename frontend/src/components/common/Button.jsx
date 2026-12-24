import { Loader2 } from "lucide-react";

export default function Button({ variant = "default", size, icon: Icon, loading = false, block, className = "", children, iconOnly, ...props }) {
  const classes = [
    "btn",
    variant !== "default" && `btn-${variant}`,
    size && `btn-${size}`,
    (iconOnly || (!children && Icon)) && "btn-icon",
    block && "btn-block",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type="button" className={classes} disabled={loading || props.disabled} {...props}>
      {loading ? <Loader2 size={15} className="spin" /> : Icon ? <Icon size={15} /> : null}
      {children}
    </button>
  );
}
