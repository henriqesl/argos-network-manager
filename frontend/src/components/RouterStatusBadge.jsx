import { useI18n } from "../i18n/useI18n";


const statusStyles = {
  online: {
    badge:
      "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
    dot: "bg-emerald-400",
  },
  offline: {
    badge:
      "border-red-400/20 bg-red-400/10 text-red-300",
    dot: "bg-red-400",
  },
  error: {
    badge:
      "border-amber-400/20 bg-amber-400/10 text-amber-300",
    dot: "bg-amber-400",
  },
  unknown: {
    badge:
      "border-slate-400/20 bg-slate-400/10 text-slate-300",
    dot: "bg-slate-400",
  },
  disabled: {
    badge:
      "border-slate-500/20 bg-slate-500/10 text-slate-400",
    dot: "bg-slate-500",
  },
};


export function RouterStatusBadge({ status }) {
  const { t } = useI18n();
  const normalizedStatus = statusStyles[status]
    ? status
    : "unknown";
  const style = statusStyles[normalizedStatus];

  return (
    <span
      className={[
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-1",
        "text-xs font-medium",
        style.badge,
      ].join(" ")}
    >
      <span
        className={[
          "size-1.5 rounded-full",
          style.dot,
        ].join(" ")}
      />
      {t(`status.${normalizedStatus}`)}
    </span>
  );
}
