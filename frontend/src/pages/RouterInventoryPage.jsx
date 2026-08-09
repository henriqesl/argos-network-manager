import {
  ChevronRight,
  LoaderCircle,
  Plus,
  Router,
  Search,
} from "lucide-react";

import { RouterStatusBadge } from "../components/RouterStatusBadge";
import { useI18n } from "../i18n/useI18n";
import {
  formatDateTime,
  formatPercentage,
  formatUptime,
  getCpuUsage,
  getMemoryUsage,
  getRouterStatus,
} from "../utils/routerPresentation";


function localize(language, portuguese, english) {
  return language === "en" ? english : portuguese;
}


function LoadingInventory() {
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


function EmptyInventory({
  canManageRouters,
  hasFilters,
  onAddRouter,
}) {
  const { language } = useI18n();

  return (
    <div className="grid min-h-80 place-items-center p-8 text-center">
      <div className="max-w-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03]">
          {hasFilters
            ? <Search className="size-6 text-slate-500" />
            : <Router className="size-6 text-slate-500" />}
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
              "Ajuste a busca ou os filtros aplicados.",
              "Adjust the search or applied filters.",
            )
            : localize(
              language,
              canManageRouters
                ? "Adicione o primeiro MikroTik para iniciar o monitoramento."
                : "Nenhum roteador está disponível para consulta.",
              canManageRouters
                ? "Add the first MikroTik to start monitoring."
                : "No routers are available for viewing.",
            )}
        </p>

        {!hasFilters && canManageRouters && (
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


export function RouterInventoryPage({
  canManageRouters,
  isLoading,
  onAddRouter,
  onSelectRouter,
  routers,
  search,
  setSearch,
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

  const hasFilters =
    search.trim().length > 0
    || statusFilter !== "all"
    || showInactive;

  return (
    <section className="overflow-hidden rounded-lg border border-white/[0.07] bg-slate-900/40">
      <div className="border-b border-white/[0.06] p-5">
        <h2 className="font-semibold text-white">
          {t("routers.title")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("routers.description")}
        </p>

        <div
          className={[
            "mt-4 grid gap-3 sm:grid-cols-2 xl:items-center",
            canManageRouters
              ? "xl:grid-cols-[minmax(16rem,1fr)_11rem_auto_auto]"
              : "xl:grid-cols-[minmax(16rem,1fr)_11rem_auto]",
          ].join(" ")}
        >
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

          <label>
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

          {canManageRouters && (
            <button
              type="button"
              onClick={onAddRouter}
              className="flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
            >
              <Plus className="size-4" />
              {t("routers.add")}
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <LoadingInventory />
      ) : routers.length === 0 ? (
        <EmptyInventory
          canManageRouters={canManageRouters}
          hasFilters={hasFilters}
          onAddRouter={onAddRouter}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead className="border-b border-white/[0.06] bg-slate-950/30">
              <tr className="text-xs uppercase text-slate-500">
                {[
                  "name",
                  "status",
                  "model",
                  "cpu",
                  "memory",
                  "uptime",
                  "lastCheck",
                ].map((column) => (
                  <th key={column} className="px-5 py-3 font-medium">
                    {t(`routers.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.05]">
              {routers.map((routerItem) => {
                const status = getRouterStatus(routerItem);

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
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectRouter(routerItem.id);
                      }
                    }}
                    className="cursor-pointer transition hover:bg-white/[0.04] focus:bg-white/[0.04] focus:outline-none"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03]">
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
                      <RouterStatusBadge status={status} />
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
                      {formatPercentage(getCpuUsage(routerItem))}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatPercentage(getMemoryUsage(routerItem))}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-300">
                      {formatUptime(routerItem.uptime_seconds)}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-400">
                      {formatDateTime(
                        routerItem.last_checked_at,
                        locale,
                        localize(language, "Nunca", "Never"),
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
