import {
  BellRing,
  Check,
  CircleAlert,
  Clock3,
  LoaderCircle,
  RefreshCw,
  Router,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useI18n } from "../i18n/useI18n";
import { alertService } from "../services/alertService";


function formatDateTime(value, locale) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat(locale, {
      dateStyle: "short",
      timeStyle: "short",
    }).format(date);
}


function AlertValue({ alert, t }) {
  if (alert.observed_text) {
    return (
      <span className="text-xs text-slate-500">
        {t("alerts.observed")}: {alert.observed_text}
        {alert.threshold_text
          ? ` / ${t("alerts.threshold")}: ${alert.threshold_text}`
          : ""}
      </span>
    );
  }
  if (alert.observed_value === null) {
    return null;
  }
  const suffix = ["cpu_high", "memory_high"].includes(alert.alert_type)
    ? "%"
    : alert.alert_type === "certificate_expiring"
      ? ` ${t("alerts.days")}`
      : "";
  return (
    <span className="text-xs text-slate-500">
      {t("alerts.observed")}: {alert.observed_value}{suffix}
      {alert.threshold_value !== null
        ? ` / ${t("alerts.threshold")}: ${alert.threshold_value}${suffix}`
        : ""}
    </span>
  );
}


export function AlertsPage({ canAcknowledge }) {
  const { locale, t } = useI18n();
  const [alerts, setAlerts] = useState([]);
  const [statusFilter, setStatusFilter] = useState("active");
  const [typeFilter, setTypeFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  const loadAlerts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await alertService.list({
        limit: 200,
        active_only: statusFilter === "active" ? true : undefined,
        status: statusFilter === "active" || statusFilter === "all"
          ? undefined
          : statusFilter,
        alert_type: typeFilter,
      });
      setAlerts(response.items);
    } catch (requestError) {
      setError(requestError?.message ?? t("alerts.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, t, typeFilter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  async function acknowledge(alertId) {
    setBusyId(alertId);
    setError(null);
    try {
      await alertService.acknowledge(alertId);
      await loadAlerts();
    } catch (requestError) {
      setError(requestError?.message ?? t("alerts.actionError"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <BellRing className="size-5 text-amber-400" />
            {t("alerts.title")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("alerts.description")}
          </p>
        </div>
        <button
          type="button"
          disabled={isLoading}
          aria-label={t("alerts.refresh")}
          title={t("alerts.refresh")}
          onClick={loadAlerts}
          className="flex size-10 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition hover:border-white/20 hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={isLoading ? "size-4 animate-spin" : "size-4"} />
        </button>
      </div>

      <div className="grid gap-3 border-b border-white/[0.08] py-5 sm:grid-cols-2">
        <label>
          <span className="mb-2 block text-xs text-slate-500">
            {t("alerts.status")}
          </span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-300 outline-none"
          >
            <option value="active">{t("alerts.active")}</option>
            <option value="open">{t("alerts.open")}</option>
            <option value="acknowledged">{t("alerts.acknowledged")}</option>
            <option value="resolved">{t("alerts.resolved")}</option>
            <option value="all">{t("alerts.allStatuses")}</option>
          </select>
        </label>
        <label>
          <span className="mb-2 block text-xs text-slate-500">
            {t("alerts.type")}
          </span>
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-300 outline-none"
          >
            <option value="">{t("alerts.allTypes")}</option>
            {[
              "router_offline",
              "cpu_high",
              "memory_high",
              "polling_failures",
              "certificate_expiring",
              "routeros_outdated",
              "wireguard_peer_inactive",
            ].map((type) => (
              <option key={type} value={type}>{t(`alerts.types.${type}`)}</option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div role="alert" className="mt-5 flex gap-2 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="grid min-h-64 place-items-center">
          <LoaderCircle className="size-6 animate-spin text-emerald-400" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="grid min-h-64 place-items-center text-center">
          <div>
            <Check className="mx-auto size-8 text-emerald-500" />
            <p className="mt-3 text-sm font-medium text-slate-300">
              {t("alerts.empty")}
            </p>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.07]">
          {alerts.map((alert) => (
            <article key={alert.id} className="grid gap-3 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={[
                    "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                    alert.severity === "critical"
                      ? "border-red-400/25 bg-red-400/10 text-red-300"
                      : "border-amber-400/25 bg-amber-400/10 text-amber-300",
                  ].join(" ")}>
                    {t(`alerts.severity.${alert.severity}`)}
                  </span>
                  <span className="text-xs text-slate-500">
                    {t(`alerts.${alert.status}`)}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-100">
                  {t(`alerts.types.${alert.alert_type}`)}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Router className="size-3.5" />{alert.router_name}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock3 className="size-3.5" />
                    {formatDateTime(alert.last_triggered_at, locale)}
                  </span>
                  <AlertValue alert={alert} t={t} />
                </div>
              </div>
              {canAcknowledge && alert.status === "open" && (
                <button
                  type="button"
                  disabled={busyId === alert.id}
                  onClick={() => acknowledge(alert.id)}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-emerald-400/20 px-3 text-xs font-medium text-emerald-300 transition hover:bg-emerald-400/10 disabled:opacity-50"
                >
                  {busyId === alert.id
                    ? <LoaderCircle className="size-4 animate-spin" />
                    : <Check className="size-4" />}
                  {t("alerts.acknowledge")}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
