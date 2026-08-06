export function getRouterStatus(router) {
  return String(
    router.status
      ?? router.current_status
      ?? "unknown",
  ).toLowerCase();
}


export function getCpuUsage(router) {
  const value =
    router.cpu_usage_percent
    ?? router.cpu_usage
    ?? null;
  const numericValue = Number(value);

  return Number.isFinite(numericValue)
    ? numericValue
    : null;
}


export function getMemoryUsage(router) {
  const value =
    router.memory_usage_percent
    ?? router.memory_usage
    ?? null;
  const numericValue = Number(value);

  return Number.isFinite(numericValue)
    ? numericValue
    : null;
}


export function formatPercentage(value) {
  return value === null
    ? "—"
    : `${Math.round(value)}%`;
}


export function formatUptime(seconds) {
  const numericSeconds = Number(seconds);

  if (
    !Number.isFinite(numericSeconds)
    || numericSeconds < 0
  ) {
    return "—";
  }

  const days = Math.floor(numericSeconds / 86_400);
  const hours = Math.floor(
    (numericSeconds % 86_400) / 3_600,
  );
  const minutes = Math.floor(
    (numericSeconds % 3_600) / 60,
  );

  if (days > 0) {
    return `${days}d ${hours}h`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}


export function formatDateTime(
  value,
  locale,
  emptyLabel = "—",
) {
  if (!value) {
    return emptyLabel;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}
