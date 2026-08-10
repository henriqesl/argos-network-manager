import {
  Activity,
  BellRing,
  CircleAlert,
  Gauge,
  Languages,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  RefreshCw,
  Router,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";

import { MobileNavigation } from "./components/MobileNavigation";
import { LoginPage } from "./components/LoginPage";
import { RouterDetailDrawer } from "./components/RouterDetailDrawer";
import { RouterRegistrationModal } from "./components/RouterRegistrationModal";
import { useFleetDashboard } from "./hooks/useFleetDashboard";
import { useRefreshPreference } from "./hooks/useRefreshPreference";
import { useWorkspaceNavigation } from "./hooks/useWorkspaceNavigation";
import { useI18n } from "./i18n/useI18n";
import { DashboardPage } from "./pages/DashboardPage";
import { AuditPage } from "./pages/AuditPage";
import { AlertsPage } from "./pages/AlertsPage";
import { RouterInventoryPage } from "./pages/RouterInventoryPage";
import { SettingsPage } from "./pages/SettingsPage";
import { getRouterStatus } from "./utils/routerPresentation";
import { useAuth } from "./auth/useAuth";


const MonitoringPage = lazy(() => (
  import("./pages/MonitoringPage").then((module) => ({
    default: module.MonitoringPage,
  }))
));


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
    id: "alerts",
    labelKey: "navigation.alerts",
    icon: BellRing,
  },
  {
    id: "audit",
    labelKey: "navigation.audit",
    icon: ScrollText,
    administratorOnly: true,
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
  alerts: {
    eyebrowKey: "pages.alerts.eyebrow",
    titleKey: "pages.alerts.title",
  },
  audit: {
    eyebrowKey: "pages.audit.eyebrow",
    titleKey: "pages.audit.title",
  },
  settings: {
    eyebrowKey: "pages.settings.eyebrow",
    titleKey: "pages.settings.title",
  },
};


function localize(language, portuguese, english) {
  return language === "en"
    ? english
    : portuguese;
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
  canViewAudit,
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
        {navigationItems.filter((item) => (
          !item.administratorOnly || canViewAudit
        )).map((item) => {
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
  onEnterTvMode,
  onOpenMonitoring,
  onOpenNavigation,
  onLogout,
  user,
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
            "Ativar modo TV",
            "Enter TV mode",
          )}
          title={localize(
            language,
            "Ativar modo TV",
            "Enter TV mode",
          )}
          onClick={onEnterTvMode}
          className="hidden size-10 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-emerald-400/30 hover:text-emerald-300 lg:flex"
        >
          <Maximize2 className="size-4" />
        </button>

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

        <div className="hidden min-w-0 border-l border-white/10 pl-3 md:block">
          <p className="max-w-40 truncate text-sm font-medium text-slate-200">
            {user.display_name}
          </p>
          <p className="text-xs text-slate-500">
            {t(`roles.${user.role}`)}
          </p>
        </div>

        <button
          type="button"
          aria-label={t("auth.logout")}
          title={t("auth.logout")}
          onClick={onLogout}
          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-red-400/20 hover:text-red-300"
        >
          <LogOut className="size-4" />
        </button>

      </div>
    </header>
  );
}


function TvHeader({ onExitTvMode, user }) {
  const {
    language,
    locale,
    t,
  } = useI18n();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1_000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="grid min-h-24 grid-cols-[1fr_auto_1fr] items-center border-b border-white/[0.07] px-8">
      <Brand />

      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
          {t("dashboard.eyebrow")}
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-white">
          {t("dashboard.title")}
        </h1>
      </div>

      <div className="flex items-center justify-end gap-5">
        <div className="text-right">
          <p className="text-2xl font-semibold tabular-nums text-white">
            {now.toLocaleTimeString(locale, {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {now.toLocaleDateString(locale, {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
            {" · "}
            {user.display_name}
          </p>
        </div>

        <button
          type="button"
          aria-label={localize(
            language,
            "Sair do modo TV",
            "Exit TV mode",
          )}
          title={localize(
            language,
            "Sair do modo TV",
            "Exit TV mode",
          )}
          onClick={onExitTvMode}
          className="flex size-11 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-white/20 hover:text-white"
        >
          <Minimize2 className="size-5" />
        </button>
      </div>
    </header>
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
  isTvMode = false,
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

        {!isTvMode && (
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
        )}
      </div>
    </div>
  );
}


function OperationsWorkspace({ user, onLogout }) {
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
  const [isTvMode, setIsTvMode] =
    useState(() => (
      window.localStorage.getItem("argos-tv-mode") === "true"
    ));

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

  const canPoll = [
    "operator",
    "administrator",
  ].includes(user.role);
  const canManageRouters =
    user.role === "administrator";

  useEffect(() => {
    if (activeSection === "audit" && !canManageRouters) {
      navigate("dashboard");
    }
  }, [activeSection, canManageRouters, navigate]);

  useEffect(() => {
    if (!isTvMode) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsTvMode(false);
      }
    }

    function handleFullscreenChange() {
      if (!document.fullscreenElement) {
        setIsTvMode(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange,
    );

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange,
      );
    };
  }, [isTvMode]);

  useEffect(() => {
    if (isTvMode) {
      window.localStorage.setItem("argos-tv-mode", "true");
    } else {
      window.localStorage.removeItem("argos-tv-mode");
    }
  }, [isTvMode]);

  function enterTvMode() {
    navigate("dashboard");
    setIsTvMode(true);

    document.documentElement.requestFullscreen?.().catch(() => {
      // The dashboard layout still works when browser fullscreen is blocked.
    });
  }

  function exitTvMode() {
    setIsTvMode(false);

    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  const statisticCards = [
    {
      label: t("statistics.total"),
      value: statistics.total,
      description:
        t("statistics.totalDescription"),
      icon: Server,
      tone: "neutral",
    },
    {
      label: t("statistics.online"),
      value: statistics.online,
      description:
        t("statistics.onlineDescription"),
      icon: Wifi,
      tone: "positive",
    },
    {
      label: t("statistics.offline"),
      value: statistics.offline,
      description:
        t("statistics.offlineDescription"),
      icon: WifiOff,
      tone: "critical",
    },
    {
      label: t("statistics.cpuAlerts"),
      value: statistics.cpuAlerts,
      description:
        t("statistics.cpuAlertsDescription"),
      icon: CircleAlert,
      tone: "warning",
    },
  ];

  return (
    <div className="min-h-screen lg:flex">
      {!isTvMode && (
        <Sidebar
          activeSection={activeSection}
          canViewAudit={canManageRouters}
          onNavigate={navigate}
        />
      )}

      <div className="min-w-0 flex-1">
        {isTvMode ? (
          <TvHeader
            onExitTvMode={exitTvMode}
            user={user}
          />
        ) : (
          <Header
            activeSection={activeSection}
            onEnterTvMode={enterTvMode}
            onOpenMonitoring={() => {
              navigate("monitoring");
            }}
            onOpenNavigation={() => {
              setIsMobileNavigationOpen(true);
            }}
            onLogout={onLogout}
            user={user}
          />
        )}

        <main className={isTvMode
          ? "px-8 py-6"
          : "px-5 py-6 md:px-8 md:py-8"}
        >
          <div className={isTvMode
            ? "mx-auto max-w-[1800px]"
            : "mx-auto max-w-[1600px]"}
          >
            <WorkerBanner
              isRefreshing={isRefreshing}
              isTvMode={isTvMode}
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
                isTvMode={isTvMode}
                statisticCards={statisticCards}
                statistics={statistics}
              />
            )}

            {activeSection === "routers" && (
              <RouterInventoryPage
                canManageRouters={canManageRouters}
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
              <Suspense
                fallback={(
                  <div className="grid min-h-64 place-items-center">
                    <LoaderCircle className="size-6 animate-spin text-emerald-400" />
                  </div>
                )}
              >
                <MonitoringPage
                  canPoll={canPoll}
                  monitoringStatus={monitoringStatus}
                  routers={routers}
                  onRefresh={() => {
                    return refresh({ silent: true });
                  }}
                />
              </Suspense>
            )}

            {activeSection === "alerts" && (
              <AlertsPage canAcknowledge={canPoll} />
            )}

            {activeSection === "audit" && canManageRouters && (
              <AuditPage />
            )}

            {activeSection === "settings" && (
              <SettingsPage
                currentUser={user}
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
        canViewAudit={canManageRouters}
        isOpen={isMobileNavigationOpen}
        onNavigate={navigate}
        onClose={() => {
          setIsMobileNavigationOpen(false);
        }}
      />

      {canManageRouters && (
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
      )}

      <RouterDetailDrawer
        canManageRouters={canManageRouters}
        canPoll={canPoll}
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


function SessionLoadingPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#080c14] px-5">
      <div className="text-center">
        <img
          src="/argos-mark.svg"
          alt=""
          className="mx-auto size-14"
        />
        <p className="mt-4 text-lg font-semibold text-white">
          ARGOS
        </p>
        <LoaderCircle className="mx-auto mt-4 size-5 animate-spin text-emerald-400" />
      </div>
    </div>
  );
}


function App() {
  const {
    initializationError,
    isInitializing,
    login,
    logout,
    restoreSession,
    user,
  } = useAuth();

  if (isInitializing) {
    return <SessionLoadingPage />;
  }

  if (!user) {
    return (
      <LoginPage
        initializationError={initializationError}
        onLogin={login}
        onRetry={restoreSession}
      />
    );
  }

  return (
    <OperationsWorkspace
      user={user}
      onLogout={logout}
    />
  );
}


export default App;
