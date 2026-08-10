import {
  ChartNoAxesCombined,
  Clock3,
  Network,
  Radio,
  RefreshCw,
  Router,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useI18n } from "../i18n/useI18n";
import { monitoringService } from "../services/monitoringService";


const METRIC_RANGES = ["1h", "24h", "7d", "30d"];


function formatDateTime(value, locale) {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}


function formatBytes(value, locale) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "-";
  }
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unitIndex = Math.min(
    Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)),
    units.length - 1,
  );
  return `${new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  }).format(bytes / (1024 ** unitIndex))} ${units[unitIndex]}`;
}


function formatHandshake(seconds, t) {
  if (seconds === null || seconds === undefined) {
    return t("monitoring.never");
  }
  if (seconds < 60) {
    return `${seconds}s`;
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m`;
  }
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}


function ChartPanel({ children, description, title }) {
  return (
    <article className="min-w-0 border-t border-white/[0.08] pt-5">
      <h3 className="text-sm font-semibold text-white">
        {title}
      </h3>
      <p className="mt-1 text-xs text-slate-500">
        {description}
      </p>
      <div className="mt-5 h-64 min-w-0">
        {children}
      </div>
    </article>
  );
}


export function MonitoringPage({
  canPoll,
  monitoringStatus,
  onRefresh,
  routers = [],
}) {
  const { locale, t } = useI18n();
  const [isRequesting, setIsRequesting] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState(null);
  const [selectedRouterId, setSelectedRouterId] = useState("");
  const [metricRange, setMetricRange] = useState("24h");
  const [history, setHistory] = useState(null);
  const [wireguard, setWireguard] = useState(null);
  const [isLoadingObservability, setIsLoadingObservability] = useState(false);
  const [observabilityError, setObservabilityError] = useState(null);

  const availableRouters = useMemo(
    () => routers.filter((routerItem) => routerItem.is_active),
    [routers],
  );

  useEffect(() => {
    if (
      selectedRouterId
      && availableRouters.some(
        (routerItem) => String(routerItem.id) === selectedRouterId,
      )
    ) {
      return;
    }
    setSelectedRouterId(
      availableRouters[0] ? String(availableRouters[0].id) : "",
    );
  }, [availableRouters, selectedRouterId]);

  const loadObservability = useCallback(async () => {
    if (!selectedRouterId) {
      setHistory(null);
      setWireguard(null);
      return;
    }
    setIsLoadingObservability(true);
    setObservabilityError(null);
    try {
      const [metricHistory, wireguardTelemetry] = await Promise.all([
        monitoringService.getRouterMetrics(selectedRouterId, metricRange),
        monitoringService.getRouterWireGuard(selectedRouterId),
      ]);
      setHistory(metricHistory);
      setWireguard(wireguardTelemetry);
    } catch (error) {
      setObservabilityError(
        error?.message ?? t("monitoring.observabilityError"),
      );
    } finally {
      setIsLoadingObservability(false);
    }
  }, [metricRange, selectedRouterId, t]);

  useEffect(() => {
    loadObservability();
  }, [loadObservability]);

  const chartData = useMemo(
    () => (history?.points ?? []).map((point) => ({
      ...point,
      label: new Intl.DateTimeFormat(locale, {
        month: metricRange === "30d" ? "short" : undefined,
        day: ["7d", "30d"].includes(metricRange) ? "2-digit" : undefined,
        hour: "2-digit",
        minute: metricRange === "1h" ? "2-digit" : undefined,
      }).format(new Date(point.collected_at)),
    })),
    [history, locale, metricRange],
  );

  const workerStatus = monitoringStatus?.worker_status ?? "unknown";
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
      await loadObservability();
    } catch (error) {
      setRequestFeedback({
        type: "error",
        message: error?.message ?? t("monitoring.requestError"),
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
            <RefreshCw className={`size-4 ${isRequesting ? "animate-spin" : ""}`} />
            {isRequesting
              ? t("monitoring.requesting")
              : t("monitoring.requestFleet")}
          </button>
        )}
      </div>

      {requestFeedback && (
        <div
          role="status"
          className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
            requestFeedback.type === "success"
              ? "border-emerald-400/20 bg-emerald-400/5 text-emerald-200"
              : "border-red-400/20 bg-red-400/5 text-red-200"
          }`}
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
                <span className="text-sm text-slate-400">{metric.label}</span>
                <Icon className="size-4 shrink-0 text-slate-500" />
              </div>
              <p className="mt-4 text-2xl font-semibold text-white">
                {metric.value}
              </p>
            </article>
          );
        })}
      </section>

      <section className="mt-10 border-t border-white/[0.08] pt-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ChartNoAxesCombined className="size-4 text-emerald-300" />
              <h2 className="font-semibold text-white">
                {t("monitoring.historyTitle")}
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {t("monitoring.historyDescription")}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              aria-label={t("monitoring.selectRouter")}
              value={selectedRouterId}
              onChange={(event) => setSelectedRouterId(event.target.value)}
              className="h-10 min-w-52 rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-200 outline-none focus:border-emerald-400/40"
            >
              {availableRouters.length === 0 && (
                <option value="">{t("monitoring.noRouters")}</option>
              )}
              {availableRouters.map((routerItem) => (
                <option key={routerItem.id} value={routerItem.id}>
                  {routerItem.name}
                </option>
              ))}
            </select>

            <div className="grid h-10 grid-cols-4 rounded-lg border border-white/10 bg-slate-950 p-1">
              {METRIC_RANGES.map((range) => (
                <button
                  key={range}
                  type="button"
                  aria-pressed={metricRange === range}
                  onClick={() => setMetricRange(range)}
                  className={`min-w-12 rounded-md px-2 text-xs font-semibold transition ${
                    metricRange === range
                      ? "bg-emerald-400/10 text-emerald-300"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>
        </div>

        {observabilityError && (
          <p className="mt-5 rounded-lg border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-200">
            {observabilityError}
          </p>
        )}

        {isLoadingObservability ? (
          <div className="flex h-72 items-center justify-center text-slate-500">
            <RefreshCw className="mr-2 size-4 animate-spin" />
            {t("monitoring.loadingHistory")}
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-56 items-center justify-center border-y border-white/[0.06] text-sm text-slate-500">
            {selectedRouterId
              ? t("monitoring.emptyHistory")
              : t("monitoring.noRouters")}
          </div>
        ) : (
          <div className="mt-7 grid gap-8 xl:grid-cols-2">
            <ChartPanel
              title={t("monitoring.resourcesTitle")}
              description={`${history.sample_count} ${t("monitoring.samples")}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 11 }} minTickGap={24} />
                  <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      background: "#020617",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: 6,
                    }}
                  />
                  <Line type="monotone" dataKey="cpu_usage_percent" name="CPU" stroke="#34d399" strokeWidth={2} dot={false} connectNulls />
                  <Line type="monotone" dataKey="memory_usage_percent" name={t("routers.memory")} stroke="#fbbf24" strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>

            <ChartPanel
              title={t("monitoring.connectivityTitle")}
              description={t("monitoring.connectivityDescription")}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 11 }} minTickGap={24} />
                  <YAxis yAxisId="percent" domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 11 }} unit="%" />
                  <YAxis yAxisId="peers" orientation="right" allowDecimals={false} stroke="#64748b" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: "#020617",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: 6,
                    }}
                  />
                  <Line yAxisId="percent" type="stepAfter" dataKey="availability_percent" name={t("monitoring.availability")} stroke="#38bdf8" strokeWidth={2} dot={false} />
                  <Line yAxisId="peers" type="stepAfter" dataKey="wireguard_active_peer_count" name={t("monitoring.activePeers")} stroke="#c084fc" strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>
          </div>
        )}
      </section>

      <section className="mt-10 border-t border-white/[0.08] pt-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Network className="size-4 text-sky-300" />
              <h2 className="font-semibold text-white">WireGuard</h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {t("monitoring.wireguardDescription")}
            </p>
          </div>
          {wireguard?.available && (
            <span className="shrink-0 text-sm font-semibold text-slate-300">
              {wireguard.active_peer_count}/{wireguard.peer_count} {t("monitoring.active")}
            </span>
          )}
        </div>

        {!wireguard?.available ? (
          <p className="mt-5 border-y border-white/[0.06] py-6 text-sm text-slate-500">
            {t("monitoring.wireguardUnavailable")}
          </p>
        ) : wireguard.peers.length === 0 ? (
          <p className="mt-5 border-y border-white/[0.06] py-6 text-sm text-slate-500">
            {t("monitoring.noPeers")}
          </p>
        ) : (
          <>
            <div className="mt-5 divide-y divide-white/[0.05] border-y border-white/[0.06] sm:hidden">
              {wireguard.peers.map((peer, index) => (
                <article key={`${peer.display_name}-${index}`} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-200">
                        {peer.display_name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {peer.interface_name ?? "-"} {" | "}
                        {formatHandshake(peer.last_handshake_seconds, t)}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold ${
                      peer.disabled
                        ? "text-slate-500"
                        : peer.active
                          ? "text-emerald-300"
                          : "text-amber-300"
                    }`}>
                      {peer.disabled
                        ? t("monitoring.disabled")
                        : peer.active
                          ? t("monitoring.active")
                          : t("monitoring.inactive")}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-slate-600">RX</dt>
                      <dd className="mt-1 text-slate-300">
                        {formatBytes(peer.rx_bytes, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-600">TX</dt>
                      <dd className="mt-1 text-slate-300">
                        {formatBytes(peer.tx_bytes, locale)}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>

            <div className="mt-5 hidden overflow-x-auto border-y border-white/[0.06] sm:block">
              <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-3 font-medium">{t("monitoring.peer")}</th>
                  <th className="px-3 py-3 font-medium">{t("monitoring.interface")}</th>
                  <th className="px-3 py-3 font-medium">{t("monitoring.handshake")}</th>
                  <th className="px-3 py-3 font-medium">RX</th>
                  <th className="px-3 py-3 font-medium">TX</th>
                  <th className="px-3 py-3 font-medium">{t("monitoring.state")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {wireguard.peers.map((peer, index) => (
                  <tr key={`${peer.display_name}-${index}`} className="text-slate-300">
                    <td className="px-3 py-3 font-medium text-slate-200">{peer.display_name}</td>
                    <td className="px-3 py-3">{peer.interface_name ?? "-"}</td>
                    <td className="px-3 py-3">{formatHandshake(peer.last_handshake_seconds, t)}</td>
                    <td className="px-3 py-3">{formatBytes(peer.rx_bytes, locale)}</td>
                    <td className="px-3 py-3">{formatBytes(peer.tx_bytes, locale)}</td>
                    <td className={`px-3 py-3 font-medium ${
                      peer.disabled
                        ? "text-slate-500"
                        : peer.active
                          ? "text-emerald-300"
                          : "text-amber-300"
                    }`}>
                      {peer.disabled
                        ? t("monitoring.disabled")
                        : peer.active
                          ? t("monitoring.active")
                          : t("monitoring.inactive")}
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <div className="mt-10 grid gap-8 xl:grid-cols-2">
        <section className="border-t border-white/[0.08] pt-5">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
            <div>
              <h2 className="font-semibold text-white">{t("monitoring.workerTitle")}</h2>
              <p className="mt-1 text-sm text-slate-500">{t("monitoring.workerDescription")}</p>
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
              <div key={labelKey} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="text-xs text-slate-500">{t(labelKey)}</dt>
                <dd className="break-all text-sm text-slate-300 sm:text-right">
                  {index < 2 ? formatDateTime(value, locale) : value ?? "-"}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t border-white/[0.08] pt-5">
          <h2 className="font-semibold text-white">{t("monitoring.activityTitle")}</h2>
          <p className="mt-1 text-sm text-slate-500">{t("monitoring.activityDescription")}</p>
          <dl className="mt-6 divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {[
              ["monitoring.lastCycleStarted", monitoringStatus?.last_started_at],
              ["monitoring.lastCycleFinished", monitoringStatus?.last_finished_at],
            ].map(([labelKey, value]) => (
              <div key={labelKey} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
                <dt className="text-xs text-slate-500">{t(labelKey)}</dt>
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
