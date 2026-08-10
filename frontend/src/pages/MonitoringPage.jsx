import {
  Clock3,
  Radio,
  RefreshCw,
  Router,
} from "lucide-react";
import { useState } from "react";

import { useI18n } from "../i18n/useI18n";
import { monitoringService } from "../services/monitoringService";


function formatDateTime(value, locale) {
  if (!value) {
    return "—";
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


export function MonitoringPage({
  canPoll,
  monitoringStatus,
  onRefresh,
}) {
  const { locale, t } = useI18n();
  const [isRequesting, setIsRequesting] =
    useState(false);
  const [requestFeedback, setRequestFeedback] =
    useState(null);

  const workerStatus =
    monitoringStatus?.worker_status ?? "unknown";

  const metrics = [
    {
      label: t("monitoring.activeRouters"),
      value: monitoringStatus?.active_routers ?? 0,
      icon: Router,
    },
    {
      label: t("monitoring.dueRouters"),
      value: monitoringStatus?.due_routers ?? 0,
      icon: Clock3,
    },
    {
      label: t("monitoring.leasedRouters"),
      value: monitoringStatus?.leased_routers ?? 0,
      icon: Radio,
    },
    {
      label: t("monitoring.interval"),
      value: `${monitoringStatus?.poll_interval_seconds ?? 0}s`,
      icon: RefreshCw,
    },
  ];

  async function requestFleetPolling() {
    setIsRequesting(true);
    setRequestFeedback(null);

    try {
      const response = await monitoringService.triggerPolling();

      setRequestFeedback({
        type: "success",
        message: `${response.queued} ${t("monitoring.queued")}.`,
      });
      await onRefresh();
    } catch (error) {
      setRequestFeedback({
        type: "error",
        message:
          error?.message
          ?? t("monitoring.requestError"),
      });
    } finally {
      setIsRequesting(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">
            {t("monitoring.queueTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("monitoring.queueDescription")}
          </p>
        </div>

        {canPoll && (
          <button
            type="button"
            disabled={isRequesting}
            onClick={requestFleetPolling}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"
          >
            <RefreshCw
              className={[
                "size-4",
                isRequesting ? "animate-spin" : "",
              ].join(" ")}
            />
            {isRequesting
              ? t("monitoring.requesting")
              : t("monitoring.requestFleet")}
          </button>
        )}
      </div>

      {requestFeedback && (
        <div
          role="status"
          className={[
            "mt-4 rounded-lg border px-4 py-3 text-sm",
            requestFeedback.type === "success"
              ? "border-emerald-400/20 bg-emerald-400/5 text-emerald-200"
              : "border-red-400/20 bg-red-400/5 text-red-200",
          ].join(" ")}
        >
          {requestFeedback.message}
        </div>
      )}

      <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.label}
              className="min-w-0 rounded-lg border border-white/[0.07] bg-slate-900/40 p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-400">
                  {metric.label}
                </span>
                <Icon className="size-4 shrink-0 text-slate-500" />
              </div>
              <p className="mt-4 text-2xl font-semibold text-white">
                {metric.value}
              </p>
            </article>
          );
        })}
      </section>

      <div className="mt-8 grid gap-8 xl:grid-cols-2">
        <section className="border-t border-white/[0.08] pt-5">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
            <div>
              <h2 className="font-semibold text-white">
                {t("monitoring.workerTitle")}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {t("monitoring.workerDescription")}
              </p>
            </div>
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-300">
              {t(`poller.${workerStatus}`)}
            </span>
          </div>

          <dl className="mt-6 divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {[
              ["monitoring.startedAt", monitoringStatus?.worker_started_at],
              ["monitoring.lastHeartbeat", monitoringStatus?.worker_last_heartbeat_at],
              ["monitoring.workerId", monitoringStatus?.worker_id],
            ].map(([labelKey, value], index) => (
              <div
                key={labelKey}
                className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4"
              >
                <dt className="text-xs text-slate-500">
                  {t(labelKey)}
                </dt>
                <dd className="break-all text-sm text-slate-300 sm:text-right">
                  {index < 2
                    ? formatDateTime(value, locale)
                    : value ?? "—"}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t border-white/[0.08] pt-5">
          <h2 className="font-semibold text-white">
            {t("monitoring.activityTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("monitoring.activityDescription")}
          </p>

          <dl className="mt-6 divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {[
              ["monitoring.lastCycleStarted", monitoringStatus?.last_started_at],
              ["monitoring.lastCycleFinished", monitoringStatus?.last_finished_at],
            ].map(([labelKey, value]) => (
              <div
                key={labelKey}
                className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4"
              >
                <dt className="text-xs text-slate-500">
                  {t(labelKey)}
                </dt>
                <dd className="text-sm text-slate-300 sm:text-right">
                  {formatDateTime(value, locale)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
