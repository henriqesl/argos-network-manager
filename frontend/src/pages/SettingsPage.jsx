import { BellRing, Database } from "lucide-react";

import { API_BASE_URL } from "../api/client";
import { REFRESH_INTERVAL_OPTIONS } from "../hooks/useRefreshPreference";
import { useI18n } from "../i18n/useI18n";
import { UserManagementPanel } from "../components/UserManagementPanel";


export function SettingsPage({
  currentUser,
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

      <section className="border-t border-white/[0.08] pt-5 xl:col-span-2">
        <div className="flex items-start gap-3">
          <BellRing className="mt-0.5 size-5 text-amber-300" />
          <div>
            <h2 className="font-semibold text-white">
              {t("settings.webhookTitle")}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {t("settings.webhookDescription")}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid gap-px overflow-hidden rounded-lg border border-white/[0.06] bg-white/[0.06] sm:grid-cols-3">
          {[
            [
              "settings.webhookState",
              monitoringStatus?.alert_webhook_enabled
                ? t("settings.enabled")
                : t("settings.disabled"),
            ],
            [
              "settings.pendingDeliveries",
              monitoringStatus?.alert_notifications_pending ?? 0,
            ],
            [
              "settings.deadDeliveries",
              monitoringStatus?.alert_notifications_dead ?? 0,
            ],
          ].map(([labelKey, value]) => (
            <div key={labelKey} className="bg-slate-950/80 p-4">
              <dt className="text-xs text-slate-500">{t(labelKey)}</dt>
              <dd className="mt-2 text-lg font-semibold text-slate-200">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {currentUser.role === "administrator" && (
        <UserManagementPanel currentUser={currentUser} />
      )}
    </div>
  );
}
