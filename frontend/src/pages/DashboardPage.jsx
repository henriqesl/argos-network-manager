import {
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

import { RouterStatusBadge } from "../components/RouterStatusBadge";
import { useI18n } from "../i18n/useI18n";
import {
  formatPercentage,
  getCpuUsage,
  getRouterStatus,
} from "../utils/routerPresentation";


function localize(language, portuguese, english) {
  return language === "en" ? english : portuguese;
}


function StatisticCard({
  description,
  icon: Icon,
  isTvMode,
  label,
  tone,
  value,
}) {
  const toneStyle = {
    neutral: {
      border: "border-t-cyan-300/60",
      icon: "bg-cyan-300/10 text-cyan-200",
      value: "text-cyan-50",
    },
    positive: {
      border: "border-t-emerald-400/70",
      icon: "bg-emerald-400/10 text-emerald-300",
      value: "text-emerald-100",
    },
    critical: {
      border: "border-t-red-400/70",
      icon: "bg-red-400/10 text-red-300",
      value: "text-red-100",
    },
    warning: {
      border: "border-t-amber-300/70",
      icon: "bg-amber-300/10 text-amber-200",
      value: "text-amber-50",
    },
  }[tone];

  return (
    <article
      className={[
        "rounded-lg border border-t-2 border-white/[0.07]",
        "bg-slate-900/50 p-4 shadow-2xl shadow-black/10 sm:p-5",
        toneStyle.border,
        isTvMode ? "2xl:px-6 2xl:py-5" : "",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p
            className={[
              "mt-3 font-semibold tabular-nums",
              isTvMode ? "text-5xl" : "text-3xl",
              toneStyle.value,
            ].join(" ")}
          >
            {value}
          </p>
        </div>
        <div
          className={[
            "flex shrink-0 items-center justify-center rounded-lg",
            "border border-white/[0.07]",
            isTvMode ? "size-12" : "size-10",
            toneStyle.icon,
          ].join(" ")}
        >
          <Icon className={isTvMode ? "size-6" : "size-5"} />
        </div>
      </div>
      <p className={[
        "mt-4 text-slate-500",
        isTvMode ? "text-sm" : "text-xs",
      ].join(" ")}
      >
        {description}
      </p>
    </article>
  );
}


export function DashboardPage({
  isLoading,
  isTvMode = false,
  onNavigate,
  onSelectRouter,
  routers,
  statisticCards,
  statistics,
}) {
  const { language, t } = useI18n();
  const attentionRouters = routers
    .filter((routerItem) => {
      const status = getRouterStatus(routerItem);
      const cpuUsage = getCpuUsage(routerItem);

      return (
        status === "offline"
        || status === "error"
        || (cpuUsage !== null && cpuUsage >= 80)
      );
    })
    .slice(0, 5);

  const unknown = Math.max(
    statistics.total
      - statistics.online
      - statistics.offline,
    0,
  );
  const availabilityPercentage = statistics.total > 0
    ? Math.round(
      (statistics.online / statistics.total) * 100,
    )
    : 0;
  const healthState = statistics.total === 0
    ? "noDevices"
    : statistics.offline > 0 || unknown > 0
      ? "degraded"
      : "operational";
  const healthStateStyle = healthState === "operational"
    ? "text-emerald-300"
    : healthState === "degraded"
      ? "text-amber-300"
      : "text-slate-400";
  const healthDotStyle = healthState === "operational"
    ? "bg-emerald-400"
    : healthState === "degraded"
      ? "bg-amber-300"
      : "bg-slate-500";

  return (
    <>
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {statisticCards.map((statistic) => (
          <StatisticCard
            key={statistic.label}
            {...statistic}
            isTvMode={isTvMode}
          />
        ))}
      </section>

      <div
        className={[
          "mt-8 grid gap-8 xl:grid-cols-[0.9fr_1.1fr]",
          isTvMode
            ? "xl:min-h-[calc(100vh-25rem)]"
            : "xl:min-h-[360px]",
        ].join(" ")}
      >
        <section className="flex flex-col border-t border-white/[0.08] pt-5">
          <h2 className="font-semibold text-white">
            {t("dashboard.healthTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("dashboard.healthDescription")}
          </p>

          <div className="mt-6 flex items-end justify-between border-b border-white/[0.06] pb-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                {t("dashboard.availability")}
              </p>
              <p className={[
                "mt-2 font-semibold tabular-nums text-white",
                isTvMode ? "text-6xl" : "text-5xl",
              ].join(" ")}
              >
                {availabilityPercentage}%
              </p>
            </div>

            <div className="pb-1 text-right">
              <div className={`flex items-center justify-end gap-2 ${healthStateStyle}`}>
                <span className={`size-2 rounded-full ${healthDotStyle}`} />
                <span className="text-sm font-medium">
                  {t(`dashboard.${healthState}`)}
                </span>
              </div>
              <p className="mt-2 text-sm tabular-nums text-slate-500">
                {statistics.online} / {statistics.total}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            {[
              ["status.online", statistics.online, "bg-emerald-400"],
              ["status.offline", statistics.offline, "bg-red-400"],
              ["status.unknown", unknown, "bg-slate-500"],
            ].map(([labelKey, value, color]) => {
              const percentage = statistics.total > 0
                ? Math.round((value / statistics.total) * 100)
                : 0;

              return (
                <div key={labelKey}>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="text-slate-400">
                      {t(labelKey)}
                    </span>
                    <span className="font-medium text-slate-200">
                      {value} / {statistics.total}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full ${color}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col border-t border-white/[0.08] pt-5">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
            <div>
              <h2 className="font-semibold text-white">
                {t("dashboard.attentionTitle")}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {t("dashboard.attentionDescription")}
              </p>
            </div>
            {!isTvMode && (
              <button
                type="button"
                onClick={() => {
                  onNavigate("routers");
                }}
                className="shrink-0 text-sm font-medium text-emerald-400 transition hover:text-emerald-300"
              >
                {t("dashboard.viewRouters")}
              </button>
            )}
          </div>

          <div className="mt-5 flex flex-1 flex-col divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {isLoading ? (
              <div className="flex min-h-32 flex-1 items-center justify-center">
                <LoaderCircle className="size-6 animate-spin text-emerald-400" />
              </div>
            ) : attentionRouters.length === 0 ? (
              <div className="flex min-h-40 flex-1 flex-col items-center justify-center px-6 text-center">
                <div className="flex size-12 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10">
                  <ShieldCheck className="size-6 text-emerald-300" />
                </div>
                <p className="mt-4 font-medium text-slate-200">
                  {statistics.total > 0
                    ? t("dashboard.allClear")
                    : t("dashboard.noDevices")}
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  {t("dashboard.noAttention")}
                </p>
              </div>
            ) : (
              attentionRouters.map((routerItem) => (
                <button
                  key={routerItem.id}
                  type="button"
                  onClick={() => {
                    onSelectRouter(routerItem.id);
                  }}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left transition hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-200">
                      {routerItem.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {routerItem.management_ip}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden text-xs text-slate-500 sm:block">
                      {getCpuUsage(routerItem) !== null
                        ? `CPU ${formatPercentage(getCpuUsage(routerItem))}`
                        : localize(language, "Sem métricas", "No metrics")}
                    </span>
                    <RouterStatusBadge
                      status={getRouterStatus(routerItem)}
                    />
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </>
  );
}
