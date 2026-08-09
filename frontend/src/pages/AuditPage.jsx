import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  LoaderCircle,
  RefreshCw,
  ScrollText,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { useI18n } from "../i18n/useI18n";
import { auditService } from "../services/auditService";


const PAGE_SIZE = 25;

const EVENT_TYPES = [
  "login_succeeded",
  "login_failed",
  "logout",
  "user_created",
  "user_updated",
  "router_created",
  "router_updated",
  "router_deactivated",
  "poll_requested",
  "alert_acknowledged",
];

const TARGET_TYPES = ["user", "router", "fleet", "alert"];


function formatDateTime(value, locale) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}


function EventDetails({ details }) {
  const { t } = useI18n();
  const entries = Object.entries(details ?? {});

  if (entries.length === 0) {
    return <span className="text-slate-600">-</span>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {entries.map(([key, value]) => (
        <span
          key={key}
          className="max-w-full break-all rounded-md border border-white/[0.07] bg-slate-950/60 px-2 py-1 text-[11px] text-slate-500"
        >
          {t(`audit.details.${key}`)}: {(() => {
            if (Array.isArray(value)) {
              return value.map((item) => (
                t(`audit.fields.${item}`)
              )).join(", ");
            }
            if (key === "reason") {
              return t(`audit.reasons.${value}`);
            }
            if (key === "scope") {
              return t(`audit.targets.${value}`);
            }
            if (key.startsWith("role")) {
              return t(`roles.${value}`);
            }
            if (typeof value === "boolean") {
              return value ? t("audit.yes") : t("audit.no");
            }
            return String(value);
          })()}
        </span>
      ))}
    </div>
  );
}


export function AuditPage() {
  const { locale, t } = useI18n();
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [eventType, setEventType] = useState("");
  const [outcome, setOutcome] = useState("");
  const [targetType, setTargetType] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await auditService.list({
        offset: page * PAGE_SIZE,
        limit: PAGE_SIZE,
        event_type: eventType,
        outcome,
        target_type: targetType,
      });
      setEvents(response.items);
      setTotal(response.total);
    } catch (requestError) {
      setError(requestError?.message ?? t("audit.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [eventType, outcome, page, t, targetType]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  function updateFilter(setter, value) {
    setPage(0);
    setter(value);
  }

  const firstItem = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const lastItem = Math.min((page + 1) * PAGE_SIZE, total);
  const hasNextPage = lastItem < total;

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <ScrollText className="size-5 text-emerald-400" />
            {t("audit.title")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("audit.description")}
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          aria-label={t("audit.refresh")}
          title={t("audit.refresh")}
          onClick={loadEvents}
          className="flex size-10 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition hover:border-white/20 hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={isLoading ? "size-4 animate-spin" : "size-4"} />
        </button>
      </div>

      <div className="grid gap-3 border-b border-white/[0.08] py-5 sm:grid-cols-3">
        <label>
          <span className="mb-2 block text-xs text-slate-500">
            {t("audit.event")}
          </span>
          <select
            value={eventType}
            onChange={(event) => {
              updateFilter(setEventType, event.target.value);
            }}
            className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-300 outline-none"
          >
            <option value="">{t("audit.allEvents")}</option>
            {EVENT_TYPES.map((value) => (
              <option key={value} value={value}>
                {t(`audit.events.${value}`)}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="mb-2 block text-xs text-slate-500">
            {t("audit.outcome")}
          </span>
          <select
            value={outcome}
            onChange={(event) => {
              updateFilter(setOutcome, event.target.value);
            }}
            className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-300 outline-none"
          >
            <option value="">{t("audit.allOutcomes")}</option>
            <option value="success">{t("audit.success")}</option>
            <option value="failure">{t("audit.failure")}</option>
          </select>
        </label>

        <label>
          <span className="mb-2 block text-xs text-slate-500">
            {t("audit.target")}
          </span>
          <select
            value={targetType}
            onChange={(event) => {
              updateFilter(setTargetType, event.target.value);
            }}
            className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-300 outline-none"
          >
            <option value="">{t("audit.allTargets")}</option>
            {TARGET_TYPES.map((value) => (
              <option key={value} value={value}>
                {t(`audit.targets.${value}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div role="alert" className="mt-5 flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="grid min-h-64 place-items-center">
          <LoaderCircle className="size-6 animate-spin text-emerald-400" />
        </div>
      ) : events.length === 0 ? (
        <div className="grid min-h-64 place-items-center text-center">
          <div>
            <ScrollText className="mx-auto size-8 text-slate-700" />
            <p className="mt-3 text-sm font-medium text-slate-300">
              {t("audit.empty")}
            </p>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06]">
          {events.map((event) => (
            <article
              key={event.id}
              className="grid gap-3 py-4 lg:grid-cols-[10rem_minmax(10rem,1fr)_minmax(10rem,1fr)_minmax(12rem,1.5fr)] lg:items-start"
            >
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Clock3 className="size-3.5 shrink-0" />
                {formatDateTime(event.created_at, locale)}
              </div>

              <div>
                <p className="text-sm font-medium text-slate-200">
                  {t(`audit.events.${event.event_type}`)}
                </p>
                <span className={[
                  "mt-1 inline-flex rounded-full border px-2 py-0.5 text-[11px]",
                  event.outcome === "success"
                    ? "border-emerald-400/15 text-emerald-300"
                    : "border-red-400/20 text-red-300",
                ].join(" ")}
                >
                  {t(`audit.${event.outcome}`)}
                </span>
              </div>

              <div className="min-w-0 text-sm">
                <p className="truncate text-slate-300">
                  {event.actor_username
                    ? `@${event.actor_username}`
                    : t("audit.systemActor")}
                </p>
                <p className="mt-1 truncate text-xs text-slate-600">
                  {event.target_label
                    ?? event.target_id
                    ?? (
                      event.target_type
                        ? t(`audit.targets.${event.target_type}`)
                        : null
                    )
                    ?? "-"}
                </p>
              </div>

              <EventDetails details={event.details} />
            </article>
          ))}
        </div>
      )}

      <footer className="flex items-center justify-between border-t border-white/[0.08] pt-4">
        <p className="text-xs text-slate-500">
          {t("audit.range")
            .replace("{first}", firstItem)
            .replace("{last}", lastItem)
            .replace("{total}", total)}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page === 0 || isLoading}
            aria-label={t("audit.previous")}
            title={t("audit.previous")}
            onClick={() => {
              setPage((current) => Math.max(0, current - 1));
            }}
            className="flex size-9 items-center justify-center rounded-lg border border-white/10 text-slate-400 disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            disabled={!hasNextPage || isLoading}
            aria-label={t("audit.next")}
            title={t("audit.next")}
            onClick={() => {
              setPage((current) => current + 1);
            }}
            className="flex size-9 items-center justify-center rounded-lg border border-white/10 text-slate-400 disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
