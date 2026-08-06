import {
  Activity,
  ChevronRight,
  CircleAlert,
  Gauge,
  Languages,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Plus,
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

import { MobileNavigation } from "./components/MobileNavigation";
import { RouterDetailDrawer } from "./components/RouterDetailDrawer";
import { RouterRegistrationModal } from "./components/RouterRegistrationModal";
import { useFleetDashboard } from "./hooks/useFleetDashboard";
import { useRefreshPreference } from "./hooks/useRefreshPreference";
import { useWorkspaceNavigation } from "./hooks/useWorkspaceNavigation";
import { useI18n } from "./i18n/useI18n";
import { MonitoringPage } from "./pages/MonitoringPage";
import { SettingsPage } from "./pages/SettingsPage";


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
  disabled: {
    badge:
      "border-slate-500/20 bg-slate-500/10 text-slate-400",
    dot: "bg-slate-500",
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
  hasFilters,
  onAddRouter,
}) {
  const { language } = useI18n();

  return (
    <div className="grid min-h-80 place-items-center p-8 text-center">
      <div className="max-w-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.03]">
          {hasFilters ? (
            <Search className="size-6 text-slate-500" />
          ) : (
            <Router className="size-6 text-slate-500" />
          )}
        </div>

        <h3 className="mt-5 font-semibold text-slate-200">
          {hasFilters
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
          {hasFilters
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

        {!hasFilters && (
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
  setShowInactive,
  setStatusFilter,
  showInactive,
  statusFilter,
}) {
  const {
    language,
    locale,
    t,
  } = useI18n();

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-slate-900/40">
      <div className="border-b border-white/[0.06] p-5">
        <div>
          <h2 className="font-semibold text-white">
            {t("routers.title")}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {t("routers.description")}
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(16rem,1fr)_11rem_auto_auto] xl:items-center">
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder={t("routers.search")}
              className="h-10 w-full rounded-lg border border-white/10 bg-slate-950/70 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/40"
            />
          </label>

          <label className="relative">
            <span className="sr-only">
              {t("routers.filterStatus")}
            </span>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
              }}
              className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-slate-300 outline-none transition focus:border-emerald-400/40"
            >
              <option value="all">
                {t("routers.allStatuses")}
              </option>
              {[
                "online",
                "offline",
                "error",
                "unknown",
              ].map((status) => (
                <option key={status} value={status}>
                  {t(`status.${status}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex h-10 items-center gap-2 whitespace-nowrap text-sm text-slate-400">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) => {
                setShowInactive(event.target.checked);
              }}
              className="size-4 accent-emerald-400"
            />
            {t("routers.showInactive")}
          </label>

          <button
            type="button"
            onClick={onAddRouter}
            className="flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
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
          hasFilters={
            search.trim().length > 0
            || statusFilter !== "all"
            || showInactive
          }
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
  const [statusFilter, setStatusFilter] =
    useState("all");
  const [showInactive, setShowInactive] =
    useState(false);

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

    return routers.filter((routerItem) => {
      if (
        !showInactive
        && routerItem.is_active === false
      ) {
        return false;
      }

      const routerStatus = getRouterStatus(routerItem);

      if (
        statusFilter !== "all"
        && routerStatus !== statusFilter
      ) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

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
  }, [
    routers,
    search,
    showInactive,
    statusFilter,
  ]);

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
                setShowInactive={setShowInactive}
                setStatusFilter={setStatusFilter}
                showInactive={showInactive}
                statusFilter={statusFilter}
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
