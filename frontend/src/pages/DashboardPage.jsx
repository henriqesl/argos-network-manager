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
  label,
  value,
}) {
  return (
    <article className="rounded-lg border border-white/[0.07] bg-slate-900/50 p-4 shadow-2xl shadow-black/10 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {value}
          </p>
        </div>
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-slate-300">
          <Icon className="size-5" />
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        {description}
      </p>
    </article>
  );
}


export function DashboardPage({
  isLoading,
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

  return (
    <>
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {statisticCards.map((statistic) => (
          <StatisticCard
            key={statistic.label}
            {...statistic}
          />
        ))}
      </section>

      <div className="mt-8 grid gap-8 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="border-t border-white/[0.08] pt-5">
          <h2 className="font-semibold text-white">
            {t("dashboard.healthTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("dashboard.healthDescription")}
          </p>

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

        <section className="border-t border-white/[0.08] pt-5">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
            <div>
              <h2 className="font-semibold text-white">
                {t("dashboard.attentionTitle")}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {t("dashboard.attentionDescription")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onNavigate("routers");
              }}
              className="shrink-0 text-sm font-medium text-emerald-400 transition hover:text-emerald-300"
            >
              {t("dashboard.viewRouters")}
            </button>
          </div>

          <div className="mt-5 divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {isLoading ? (
              <div className="flex min-h-32 items-center justify-center">
                <LoaderCircle className="size-6 animate-spin text-emerald-400" />
              </div>
            ) : attentionRouters.length === 0 ? (
              <div className="flex min-h-32 items-center gap-3 text-sm text-slate-500">
                <ShieldCheck className="size-5 text-emerald-400" />
                {t("dashboard.noAttention")}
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
