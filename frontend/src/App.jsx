import {
  Activity,
  ChevronRight,
  CircleAlert,
  Clock3,
  Database,
  Gauge,
  Languages,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Plus,
  Radio,
  RefreshCw,
  Router,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useMemo, useState } from "react";

import { API_BASE_URL } from "./api/client";
import { MobileNavigation } from "./components/MobileNavigation";
import { RouterDetailDrawer } from "./components/RouterDetailDrawer";
import { RouterRegistrationModal } from "./components/RouterRegistrationModal";
import { useFleetDashboard } from "./hooks/useFleetDashboard";
import {
  REFRESH_INTERVAL_OPTIONS,
  useRefreshPreference,
} from "./hooks/useRefreshPreference";
import { useWorkspaceNavigation } from "./hooks/useWorkspaceNavigation";
import { useI18n } from "./i18n/useI18n";
import { monitoringService } from "./services/monitoringService";


const navigationItems = [
  {
    id: "dashboard",
    labelKey: "navigation.dashboard",
    icon: LayoutDashboard,
  },
  {
    id: "routers",
    labelKey: "navigation.routers",
    icon: Router,
  },
  {
    id: "monitoring",
    labelKey: "navigation.monitoring",
    icon: Activity,
  },
  {
    id: "settings",
    labelKey: "navigation.settings",
    icon: Settings,
  },
];


const pageMetadata = {
  dashboard: {
    eyebrowKey: "dashboard.eyebrow",
    titleKey: "dashboard.title",
  },
  routers: {
    eyebrowKey: "pages.routers.eyebrow",
    titleKey: "pages.routers.title",
  },
  monitoring: {
    eyebrowKey: "pages.monitoring.eyebrow",
    titleKey: "pages.monitoring.title",
  },
  settings: {
    eyebrowKey: "pages.settings.eyebrow",
    titleKey: "pages.settings.title",
  },
};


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
};


function localize(language, portuguese, english) {
  return language === "en"
    ? english
    : portuguese;
}


function getRouterStatus(router) {
  return String(
    router.status
      ?? router.current_status
      ?? "unknown",
  ).toLowerCase();
}


function getCpuUsage(router) {
  const value =
    router.cpu_usage_percent
    ?? router.cpu_usage
    ?? null;

  const numericValue = Number(value);

  return Number.isFinite(numericValue)
    ? numericValue
    : null;
}


function getMemoryUsage(router) {
  const value =
    router.memory_usage_percent
    ?? router.memory_usage
    ?? null;

  const numericValue = Number(value);

  return Number.isFinite(numericValue)
    ? numericValue
    : null;
}


function formatPercentage(value) {
  return value === null
    ? "—"
    : `${Math.round(value)}%`;
}


function formatUptime(seconds) {
  const numericSeconds = Number(seconds);

  if (
    !Number.isFinite(numericSeconds)
    || numericSeconds < 0
  ) {
    return "—";
  }

  const days = Math.floor(
    numericSeconds / 86_400,
  );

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


function formatDateTime(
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

  return new Intl.DateTimeFormat(
    locale,
    {
      dateStyle: "short",
      timeStyle: "short",
    },
  ).format(date);
}


function Brand() {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/argos-mark.svg"
        alt=""
        className="size-10"
      />

      <div>
        <p className="text-sm font-semibold tracking-[0.22em] text-white">
          ARGOS
        </p>

        <p className="text-xs text-slate-500">
          MikroTik Fleet Manager
        </p>
      </div>
    </div>
  );
}


function Sidebar({
  activeSection,
  onNavigate,
}) {
  const {
    language,
    t,
  } = useI18n();

  return (
    <aside className="hidden min-h-screen w-64 shrink-0 border-r border-white/5 bg-slate-950/70 px-4 py-5 backdrop-blur-xl lg:flex lg:flex-col">
      <div className="px-2">
        <Brand />
      </div>

      <nav className="mt-10 space-y-1">
        {navigationItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.labelKey}
              type="button"
              aria-current={
                activeSection === item.id
                  ? "page"
                  : undefined
              }
              onClick={() => {
                onNavigate(item.id);
              }}
              className={[
                "flex w-full items-center gap-3 rounded-xl px-3 py-2.5",
                "text-sm font-medium transition",
                activeSection === item.id
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
              ].join(" ")}
            >
              <Icon className="size-4" />

              <span>
                {t(item.labelKey)}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto rounded-2xl border border-emerald-400/10 bg-emerald-400/5 p-4">
        <div className="flex items-center gap-2 text-emerald-300">
          <ShieldCheck className="size-4" />

          <span className="text-xs font-semibold uppercase tracking-wider">
            {localize(
              language,
              "Rede segura",
              "Secure network",
            )}
          </span>
        </div>

        <p className="mt-2 text-xs leading-5 text-slate-500">
          {localize(
            language,
            "A comunicação com os roteadores é restrita à rede de gerenciamento WireGuard configurada.",
            "Router communication is restricted to the configured WireGuard management network.",
          )}
        </p>
      </div>
    </aside>
  );
}


function Header({
  activeSection,
  onOpenMonitoring,
  onOpenNavigation,
}) {
  const {
    language,
    setLanguage,
    t,
  } = useI18n();

  const metadata =
    pageMetadata[activeSection]
    ?? pageMetadata.dashboard;

  return (
    <header className="flex min-h-20 items-center justify-between border-b border-white/5 px-4 sm:px-5 md:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={localize(
            language,
            "Abrir navegação",
            "Open navigation",
          )}
          onClick={onOpenNavigation}
          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-white/20 hover:text-white lg:hidden"
        >
          <Menu className="size-5" />
        </button>

        <div>
          <p className="hidden text-xs font-medium uppercase tracking-[0.18em] text-emerald-400 sm:block">
            {t(metadata.eyebrowKey)}
          </p>

          <h1 className="text-lg font-semibold text-white sm:mt-1 sm:text-xl">
            {t(metadata.titleKey)}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden items-center gap-1 rounded-lg border border-white/10 bg-slate-950/60 p-1 sm:flex">
          <Languages className="ml-1 hidden size-4 text-slate-500 sm:block" />

          <button
            type="button"
            aria-pressed={language === "pt-BR"}
            onClick={() => {
              setLanguage("pt-BR");
            }}
            className={[
              "rounded-md px-2 py-1 text-xs font-semibold transition",
              language === "pt-BR"
                ? "bg-emerald-400/10 text-emerald-300"
                : "text-slate-500 hover:text-slate-300",
            ].join(" ")}
          >
            PT-BR
          </button>

          <button
            type="button"
            aria-pressed={language === "en"}
            onClick={() => {
              setLanguage("en");
            }}
            className={[
              "rounded-md px-2 py-1 text-xs font-semibold transition",
              language === "en"
                ? "bg-emerald-400/10 text-emerald-300"
                : "text-slate-500 hover:text-slate-300",
            ].join(" ")}
          >
            ENG
          </button>
        </div>

        <button
          type="button"
          aria-label={localize(
            language,
            "Abrir monitoramento",
            "Open monitoring",
          )}
          title={localize(
            language,
            "Abrir monitoramento",
            "Open monitoring",
          )}
          onClick={onOpenMonitoring}
          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-white/20 hover:text-white"
        >
          <Activity className="size-4" />
        </button>

      </div>
    </header>
  );
}


function StatisticCard({
  label,
  value,
  description,
  icon: Icon,
}) {
  return (
    <article className="rounded-lg border border-white/[0.07] bg-slate-900/50 p-4 shadow-2xl shadow-black/10 sm:p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-400">
            {label}
          </p>

          <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
            {value}
          </p>
        </div>

        <div className="flex size-10 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-300">
          <Icon className="size-5" />
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        {description}
      </p>
    </article>
  );
}


function StatusBadge({ status }) {
  const { t } = useI18n();

  const normalizedStatus =
    statusStyles[status]
      ? status
      : "unknown";

  const style =
    statusStyles[normalizedStatus];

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


function LoadingTable() {
  const { language } = useI18n();

  return (
    <div className="grid min-h-80 place-items-center p-8">
      <div className="text-center">
        <LoaderCircle className="mx-auto size-7 animate-spin text-emerald-400" />

        <p className="mt-3 text-sm text-slate-500">
          {localize(
            language,
            "Carregando frota de roteadores...",
            "Loading router fleet...",
          )}
        </p>
      </div>
    </div>
  );
}


function EmptyRouterTable({
  hasSearch,
  onAddRouter,
}) {
  const { language } = useI18n();

  return (
    <div className="grid min-h-80 place-items-center p-8 text-center">
      <div className="max-w-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.03]">
          {hasSearch ? (
            <Search className="size-6 text-slate-500" />
          ) : (
            <Router className="size-6 text-slate-500" />
          )}
        </div>

        <h3 className="mt-5 font-semibold text-slate-200">
          {hasSearch
            ? localize(
              language,
              "Nenhum roteador encontrado",
              "No matching routers",
            )
            : localize(
              language,
              "Nenhum roteador cadastrado",
              "No routers registered",
            )}
        </h3>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          {hasSearch
            ? localize(
              language,
              "Tente pesquisar por outro nome, endereço IP, modelo ou identidade.",
              "Try searching by another name, IP address, model or identity.",
            )
            : localize(
              language,
              "Adicione seu primeiro roteador MikroTik para começar a monitorar conectividade, CPU, memória e tempo de atividade.",
              "Add your first MikroTik router to begin monitoring connectivity, CPU, memory and uptime.",
            )}
        </p>

        {!hasSearch && (
          <button
            type="button"
            onClick={onAddRouter}
            className="mx-auto mt-5 flex items-center gap-1 text-sm font-medium text-emerald-400 transition hover:text-emerald-300"
          >
            {localize(
              language,
              "Cadastrar roteador",
              "Register a router",
            )}

            <ChevronRight className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}


function RouterTable({
  routers,
  isLoading,
  search,
  setSearch,
  onAddRouter,
  onSelectRouter,
}) {
  const {
    language,
    locale,
    t,
  } = useI18n();

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-slate-900/40">
      <div className="flex flex-col gap-4 border-b border-white/[0.06] p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-semibold text-white">
            {t("routers.title")}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {t("routers.description")}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder={t("routers.search")}
              className="h-10 w-full rounded-xl border border-white/10 bg-slate-950/70 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/40 sm:w-64"
            />
          </label>

          <button
            type="button"
            onClick={onAddRouter}
            className="flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
          >
            <Plus className="size-4" />

            {t("routers.add")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <LoadingTable />
      ) : routers.length === 0 ? (
        <EmptyRouterTable
          hasSearch={search.trim().length > 0}
          onAddRouter={onAddRouter}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead className="border-b border-white/[0.06] bg-slate-950/30">
              <tr className="text-xs uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 font-medium">
                  {t("routers.name")}
                </th>

                <th className="px-5 py-3 font-medium">
                  {t("routers.status")}
                </th>

                <th className="px-5 py-3 font-medium">
                  {t("routers.model")}
                </th>

                <th className="px-5 py-3 font-medium">
                  {t("routers.cpu")}
                </th>

                <th className="px-5 py-3 font-medium">
                  {t("routers.memory")}
                </th>

                <th className="px-5 py-3 font-medium">
                  {t("routers.uptime")}
                </th>

                <th className="px-5 py-3 font-medium">
                  {t("routers.lastCheck")}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.05]">
              {routers.map((routerItem) => {
                const status =
                  getRouterStatus(routerItem);

                const cpuUsage =
                  getCpuUsage(routerItem);

                const memoryUsage =
                  getMemoryUsage(routerItem);

                return (
                  <tr
                    key={routerItem.id}
                    role="button"
                    tabIndex={0}
                    aria-label={localize(
                      language,
                      `Abrir detalhes de ${routerItem.name}`,
                      `Open details for ${routerItem.name}`,
                    )}
                    onClick={() => {
                      onSelectRouter(routerItem.id);
                    }}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter"
                        || event.key === " "
                      ) {
                        event.preventDefault();

                        onSelectRouter(
                          routerItem.id,
                        );
                      }
                    }}
                    className="cursor-pointer transition hover:bg-white/[0.04] focus:bg-white/[0.04] focus:outline-none"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03]">
                          <Router className="size-4 text-slate-400" />
                        </div>

                        <div>
                          <p className="text-sm font-medium text-slate-200">
                            {routerItem.name}
                          </p>

                          <p className="mt-0.5 text-xs text-slate-500">
                            {routerItem.management_ip}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={status} />
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-sm text-slate-300">
                        {routerItem.model ?? "—"}
                      </p>

                      <p className="mt-0.5 text-xs text-slate-600">
                        {routerItem.routeros_version
                          ?? routerItem.identity
                          ?? localize(
                            language,
                            "Sem dados do dispositivo",
                            "No device data",
                          )}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatPercentage(cpuUsage)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatPercentage(memoryUsage)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatUptime(
                        routerItem.uptime_seconds,
                      )}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-400">
                      {formatDateTime(
                        routerItem.last_checked_at,
                        locale,
                        localize(
                          language,
                          "Nunca",
                          "Never",
                        ),
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}


function ErrorBanner({ error }) {
  const { language } = useI18n();

  if (!error) {
    return null;
  }

  return (
    <div className="mb-6 flex items-start gap-3 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-300" />

      <div>
        <p className="text-sm font-medium text-red-200">
          {localize(
            language,
            "Não foi possível atualizar todos os dados",
            "Unable to update all data",
          )}
        </p>

        <p className="mt-1 text-xs leading-5 text-red-300/70">
          {error}
        </p>
      </div>
    </div>
  );
}


function WorkerBanner({
  isRefreshing,
  lastUpdatedAt,
  monitoringStatus,
  onRefresh,
}) {
  const {
    language,
    locale,
    t,
  } = useI18n();

  const pollingMode =
    monitoringStatus?.polling_mode === "standalone"
      ? t("poller.standalone")
      : t("poller.unknown");

  const workerStatus =
    monitoringStatus?.worker_status ?? "unknown";

  const workerStatusStyle = {
    running:
      "border-emerald-400/10 bg-emerald-400/5 text-emerald-200",
    stale:
      "border-amber-400/15 bg-amber-400/5 text-amber-200",
    stopped:
      "border-red-400/15 bg-red-400/5 text-red-200",
    disabled:
      "border-slate-400/15 bg-slate-400/5 text-slate-300",
    unknown:
      "border-slate-400/15 bg-slate-400/5 text-slate-300",
  }[workerStatus] ?? (
    "border-slate-400/15 bg-slate-400/5 text-slate-300"
  );

  return (
    <div
      className={[
        "mb-6 flex flex-col gap-3 rounded-lg border px-4 py-3",
        "sm:flex-row sm:items-center sm:justify-between",
        workerStatusStyle,
      ].join(" ")}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
        <Gauge className="size-4 shrink-0" />

        <span className="min-w-0 break-words">
          {t("poller.label")}: {" "}

          <strong>
            {pollingMode}
            {" · "}
            {t(`poller.${workerStatus}`)}

            {workerStatus === "running" && (
              <>
                {" · "}
                {monitoringStatus?.cycle_in_progress
                  ? t("dashboard.collecting")
                  : t("dashboard.idle")}
              </>
            )}
          </strong>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-slate-500">
          {lastUpdatedAt
            ? `${localize(
              language,
              "Atualizado às",
              "Updated at",
            )} ${lastUpdatedAt.toLocaleTimeString(locale)}`
            : t("dashboard.waiting")}
        </span>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={onRefresh}
          title={t("dashboard.refresh")}
          className="flex size-8 items-center justify-center rounded-lg border border-white/10 text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
        >
          <RefreshCw
            className={[
              "size-3.5",
              isRefreshing ? "animate-spin" : "",
            ].join(" ")}
          />
        </button>
      </div>
    </div>
  );
}


function DashboardPage({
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
              {
                label: t("status.online"),
                value: statistics.online,
                color: "bg-emerald-400",
              },
              {
                label: t("status.offline"),
                value: statistics.offline,
                color: "bg-red-400",
              },
              {
                label: t("status.unknown"),
                value: unknown,
                color: "bg-slate-500",
              },
            ].map((item) => {
              const percentage = statistics.total > 0
                ? Math.round(
                  (item.value / statistics.total) * 100,
                )
                : 0;

              return (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="text-slate-400">
                      {item.label}
                    </span>
                    <span className="font-medium text-slate-200">
                      {item.value} / {statistics.total}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full ${item.color}`}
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
                    <StatusBadge status={getRouterStatus(routerItem)} />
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


function MonitoringPage({
  monitoringStatus,
  onRefresh,
}) {
  const {
    language,
    locale,
    t,
  } = useI18n();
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
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">
                  {metric.label}
                </span>
                <Icon className="size-4 text-slate-500" />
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
            {localize(language, "Atividade recente", "Recent activity")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {localize(
              language,
              "Timestamps consolidados da frota.",
              "Consolidated timestamps for the fleet.",
            )}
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


function SettingsPage({
  monitoringStatus,
  refreshIntervalSeconds,
  setRefreshIntervalSeconds,
}) {
  const {
    language,
    setLanguage,
    t,
  } = useI18n();

  return (
    <div className="grid gap-8 xl:grid-cols-2">
      <section className="border-t border-white/[0.08] pt-5">
        <h2 className="font-semibold text-white">
          {t("settings.languageTitle")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("settings.languageDescription")}
        </p>

        <div className="mt-5 inline-flex rounded-lg border border-white/10 bg-slate-950/60 p-1">
          {[
            ["pt-BR", "PT-BR"],
            ["en", "English"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={language === value}
              onClick={() => {
                setLanguage(value);
              }}
              className={[
                "rounded-md px-4 py-2 text-sm font-medium transition",
                language === value
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "text-slate-500 hover:text-slate-300",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="border-t border-white/[0.08] pt-5">
        <h2 className="font-semibold text-white">
          {t("settings.refreshTitle")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("settings.refreshDescription")}
        </p>

        <label className="mt-5 block max-w-xs">
          <span className="sr-only">
            {t("settings.refreshTitle")}
          </span>
          <select
            value={refreshIntervalSeconds}
            onChange={(event) => {
              setRefreshIntervalSeconds(event.target.value);
            }}
            className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-200 outline-none transition focus:border-emerald-400/40"
          >
            {REFRESH_INTERVAL_OPTIONS.map((seconds) => (
              <option key={seconds} value={seconds}>
                {t("settings.everySeconds").replace(
                  "{seconds}",
                  seconds,
                )}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="border-t border-white/[0.08] pt-5 xl:col-span-2">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 size-5 text-emerald-400" />
          <div>
            <h2 className="font-semibold text-white">
              {t("settings.connectionTitle")}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {t("settings.connectionDescription")}
            </p>
          </div>
        </div>

        <dl className="mt-6 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="text-xs text-slate-500">
              {t("settings.apiAddress")}
            </dt>
            <dd className="break-all text-sm text-slate-300 sm:text-right">
              {API_BASE_URL}
            </dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="text-xs text-slate-500">
              {t("settings.pollingMode")}
            </dt>
            <dd className="text-sm text-slate-300 sm:text-right">
              {monitoringStatus?.polling_mode === "standalone"
                ? t("poller.standalone")
                : t("poller.unknown")}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-slate-600">
          {t("settings.localNotice")}
        </p>
      </section>
    </div>
  );
}


function App() {
  const { t } = useI18n();
  const {
    activeSection,
    navigate,
  } = useWorkspaceNavigation();
  const {
    refreshIntervalSeconds,
    setRefreshIntervalSeconds,
  } = useRefreshPreference();

  const [search, setSearch] = useState("");

  const [
    isMobileNavigationOpen,
    setIsMobileNavigationOpen,
  ] = useState(false);

  const [
    isRegistrationOpen,
    setIsRegistrationOpen,
  ] = useState(false);

  const [
    selectedRouterId,
    setSelectedRouterId,
  ] = useState(null);

  const {
    routers,
    monitoringStatus,
    statistics,
    isLoading,
    isRefreshing,
    error,
    lastUpdatedAt,
    refresh,
  } = useFleetDashboard({
    refreshIntervalSeconds,
  });

  const filteredRouters = useMemo(() => {
    const normalizedSearch =
      search.trim().toLowerCase();

    if (!normalizedSearch) {
      return routers;
    }

    return routers.filter((routerItem) => {
      const searchableValues = [
        routerItem.name,
        routerItem.management_ip,
        routerItem.model,
        routerItem.identity,
      ];

      return searchableValues.some(
        (value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(normalizedSearch),
      );
    });
  }, [routers, search]);

  const statisticCards = [
    {
      label: t("statistics.total"),
      value: statistics.total,
      description:
        t("statistics.totalDescription"),
      icon: Server,
    },
    {
      label: t("statistics.online"),
      value: statistics.online,
      description:
        t("statistics.onlineDescription"),
      icon: Wifi,
    },
    {
      label: t("statistics.offline"),
      value: statistics.offline,
      description:
        t("statistics.offlineDescription"),
      icon: WifiOff,
    },
    {
      label: t("statistics.cpuAlerts"),
      value: statistics.cpuAlerts,
      description:
        t("statistics.cpuAlertsDescription"),
      icon: CircleAlert,
    },
  ];

  return (
    <div className="min-h-screen lg:flex">
      <Sidebar
        activeSection={activeSection}
        onNavigate={navigate}
      />

      <div className="min-w-0 flex-1">
        <Header
          activeSection={activeSection}
          onOpenMonitoring={() => {
            navigate("monitoring");
          }}
          onOpenNavigation={() => {
            setIsMobileNavigationOpen(true);
          }}
        />

        <main className="px-5 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-7xl">
            <WorkerBanner
              isRefreshing={isRefreshing}
              lastUpdatedAt={lastUpdatedAt}
              monitoringStatus={monitoringStatus}
              onRefresh={() => {
                refresh({ silent: true });
              }}
            />

            <ErrorBanner error={error} />

            {activeSection === "dashboard" && (
              <DashboardPage
                isLoading={isLoading}
                onNavigate={navigate}
                onSelectRouter={(routerId) => {
                  setSelectedRouterId(routerId);
                }}
                routers={routers}
                statisticCards={statisticCards}
                statistics={statistics}
              />
            )}

            {activeSection === "routers" && (
              <RouterTable
                routers={filteredRouters}
                isLoading={isLoading}
                search={search}
                setSearch={setSearch}
                onAddRouter={() => {
                  setIsRegistrationOpen(true);
                }}
                onSelectRouter={(routerId) => {
                  setSelectedRouterId(routerId);
                }}
              />
            )}

            {activeSection === "monitoring" && (
              <MonitoringPage
                monitoringStatus={monitoringStatus}
                onRefresh={() => {
                  return refresh({ silent: true });
                }}
              />
            )}

            {activeSection === "settings" && (
              <SettingsPage
                monitoringStatus={monitoringStatus}
                refreshIntervalSeconds={refreshIntervalSeconds}
                setRefreshIntervalSeconds={setRefreshIntervalSeconds}
              />
            )}
          </div>
        </main>
      </div>

      <MobileNavigation
        activeSection={activeSection}
        isOpen={isMobileNavigationOpen}
        onNavigate={navigate}
        onClose={() => {
          setIsMobileNavigationOpen(false);
        }}
      />

      <RouterRegistrationModal
        isOpen={isRegistrationOpen}
        onClose={() => {
          setIsRegistrationOpen(false);
        }}
        onCreated={() => {
          refresh({
            silent: true,
          });
        }}
      />

      <RouterDetailDrawer
        isOpen={selectedRouterId !== null}
        routerId={selectedRouterId}
        onClose={() => {
          setSelectedRouterId(null);
        }}
        onChanged={() => {
          refresh({
            silent: true,
          });
        }}
      />
    </div>
  );
}


export default App;
