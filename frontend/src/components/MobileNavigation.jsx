import {
  Activity,
  BellRing,
  Languages,
  LayoutDashboard,
  Router,
  ScrollText,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect } from "react";

import { useI18n } from "../i18n/useI18n";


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


export function MobileNavigation({
  activeSection,
  canViewAudit,
  isOpen,
  onNavigate,
  onClose,
}) {
  const { language, setLanguage, t } = useI18n();

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    <div
      role="presentation"
      onMouseDown={handleBackdropClick}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm lg:hidden"
    >
      <aside className="flex h-full w-72 max-w-[85vw] flex-col border-r border-white/10 bg-slate-950 px-4 py-5 shadow-2xl shadow-black/60">
        <header className="flex items-center justify-between px-2">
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
                {t("navigation.productSubtitle")}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label={t("navigation.close")}
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-white"
          >
            <X className="size-5" />
          </button>
        </header>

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
                  onClose();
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
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto mb-3 flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900/60 p-1">
          <Languages className="ml-2 size-4 text-slate-500" />
          {["pt-BR", "en"].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={language === value}
              onClick={() => setLanguage(value)}
              className={[
                "flex-1 rounded-md px-2 py-1.5 text-xs font-semibold transition",
                language === value
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "text-slate-500 hover:text-slate-300",
              ].join(" ")}
            >
              {value === "en" ? "ENG" : "PT-BR"}
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-emerald-400/10 bg-emerald-400/5 p-4">
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="size-4" />

            <span className="text-xs font-semibold uppercase tracking-wider">
              {t("navigation.secureNetwork")}
            </span>
          </div>

          <p className="mt-2 text-xs leading-5 text-slate-500">
            {t("navigation.secureNetworkDescription")}
          </p>
        </div>
      </aside>
    </div>
  );
}
