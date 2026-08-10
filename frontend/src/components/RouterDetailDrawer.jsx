import {
  AlertTriangle,
  Box,
  CalendarClock,
  Cpu,
  HardDrive,
  LoaderCircle,
  Network,
  Pencil,
  RefreshCw,
  Router,
  Save,
  ShieldCheck,
  TimerReset,
  Trash2,
  Wifi,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useI18n } from "../i18n/useI18n";
import { monitoringService } from "../services/monitoringService";
import { routerService } from "../services/routerService";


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

const POLLING_REFRESH_INTERVAL_MS = 2_000;
const POLLING_TRACKING_TIMEOUT_MS = 30_000;
const POLLING_STATUS_REQUEST_TIMEOUT_MS = 5_000;


function localize(
  language,
  portuguese,
  english,
) {
  return language === "en"
    ? english
    : portuguese;
}


function getRouterStatus(router) {
  return String(
    router?.status
      ?? router?.current_status
      ?? "unknown",
  ).toLowerCase();
}


function getPercentage(router, ...fields) {
  for (const field of fields) {
    const numericValue = Number(
      router?.[field],
    );

    if (Number.isFinite(numericValue)) {
      return numericValue;
    }
  }

  return null;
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
    return `${days}d ${hours}h ${minutes}m`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}


function formatDateTime(
  value,
  locale,
  emptyLabel,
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
      timeStyle: "medium",
    },
  ).format(date);
}


function formatBytes(value, locale) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "-";
  }
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)),
    units.length - 1,
  );
  return `${new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  }).format(bytes / (1024 ** index))} ${units[index]}`;
}


function formatHandshake(value, language) {
  if (value === null || value === undefined) {
    return localize(language, "Nunca", "Never");
  }
  if (value < 60) {
    return `${value}s`;
  }
  if (value < 3600) {
    return `${Math.floor(value / 60)}m`;
  }
  return `${Math.floor(value / 3600)}h ${Math.floor((value % 3600) / 60)}m`;
}


function wait(milliseconds) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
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


function MetricCard({
  icon: Icon,
  label,
  value,
}) {
  return (
    <article className="rounded-xl border border-white/[0.07] bg-slate-950/40 p-4">
      <div className="flex items-center gap-2 text-slate-500">
        <Icon className="size-4" />

        <span className="text-xs font-medium uppercase tracking-wider">
          {label}
        </span>
      </div>

      <p className="mt-3 text-xl font-semibold text-white">
        {value}
      </p>
    </article>
  );
}


function DetailField({
  label,
  value,
  icon: Icon,
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-slate-500">
        <Icon className="size-4" />
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-600">
          {label}
        </p>

        <p className="mt-1 break-words text-sm text-slate-300">
          {value ?? "—"}
        </p>
      </div>
    </div>
  );
}


export function RouterDetailDrawer({
  canManageRouters,
  canPoll,
  isOpen,
  routerId,
  onClose,
  onChanged,
}) {
  const {
    language,
    locale,
  } = useI18n();

  const [routerData, setRouterData] =
    useState(null);

  const [wireguardTelemetry, setWireguardTelemetry] =
    useState(null);

  const [isLoading, setIsLoading] =
    useState(false);

  const [error, setError] =
    useState(null);

  const [isEditing, setIsEditing] =
    useState(false);

  const [editForm, setEditForm] =
    useState({
      name: "",
    });

  const [fieldError, setFieldError] =
    useState(null);

  const [actionError, setActionError] =
    useState(null);

  const [isSaving, setIsSaving] =
    useState(false);

  const [isPolling, setIsPolling] =
    useState(false);

  const [pollingFeedback, setPollingFeedback] =
    useState(null);

  const pollingAttemptRef = useRef(0);

  const [isDeactivating, setIsDeactivating] =
    useState(false);

  const [
    showDeactivateConfirmation,
    setShowDeactivateConfirmation,
  ] = useState(false);


  const loadRouter = useCallback(async () => {
    if (
      routerId === null
      || routerId === undefined
    ) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const [router, telemetry] = await Promise.all([
        routerService.getById(routerId),
        monitoringService.getRouterWireGuard(routerId)
          .catch(() => null),
      ]);

      setRouterData(router);
      setWireguardTelemetry(telemetry);

      setEditForm({
        name: router.name ?? "",
      });
    } catch (requestError) {
      setError(
        requestError?.message
        ?? localize(
          language,
          "Não foi possível carregar os detalhes do roteador.",
          "Unable to load router details.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [language, routerId]);


  useEffect(() => {
    if (!isOpen) {
      return;
    }

    pollingAttemptRef.current += 1;
    setRouterData(null);
    setWireguardTelemetry(null);
    setIsEditing(false);
    setFieldError(null);
    setActionError(null);
    setIsPolling(false);
    setPollingFeedback(null);
    setShowDeactivateConfirmation(false);

    loadRouter();
  }, [isOpen, loadRouter]);


  useEffect(() => {
    return () => {
      pollingAttemptRef.current += 1;
    };
  }, [isOpen, routerId]);


  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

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


  function startEditing() {
    setEditForm({
      name: routerData?.name ?? "",
    });

    setFieldError(null);
    setActionError(null);
    setIsEditing(true);
  }


  function cancelEditing() {
    setEditForm({
      name: routerData?.name ?? "",
    });

    setFieldError(null);
    setActionError(null);
    setIsEditing(false);
  }


  async function handleSave(event) {
    event.preventDefault();

    const normalizedName =
      editForm.name.trim();

    if (!normalizedName) {
      setFieldError(
        localize(
          language,
          "O nome do roteador é obrigatório.",
          "Router name is required.",
        ),
      );

      return;
    }

    setIsSaving(true);
    setFieldError(null);
    setActionError(null);

    try {
      const updatedRouter =
        await routerService.update(
          routerId,
          {
            name: normalizedName,
          },
        );

      setRouterData(updatedRouter);

      setEditForm({
        name: updatedRouter.name ?? "",
      });

      setIsEditing(false);

      onChanged?.(updatedRouter);
    } catch (requestError) {
      setActionError(
        requestError?.message
        ?? localize(
          language,
          "Não foi possível atualizar o roteador.",
          "Unable to update the router.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  }


  async function handlePolling() {
    const pollingAttempt =
      pollingAttemptRef.current + 1;

    pollingAttemptRef.current = pollingAttempt;

    const previousFinishedAt =
      routerData?.last_poll_finished_at ?? null;

    setIsPolling(true);
    setPollingFeedback("requesting");
    setActionError(null);

    try {
      await monitoringService
        .triggerRouterPolling(routerId);

      if (
        pollingAttemptRef.current
        !== pollingAttempt
      ) {
        return;
      }

      setPollingFeedback("queued");

      const trackingDeadline =
        Date.now() + POLLING_TRACKING_TIMEOUT_MS;

      while (Date.now() < trackingDeadline) {
        await wait(POLLING_REFRESH_INTERVAL_MS);

        if (
          pollingAttemptRef.current
          !== pollingAttempt
        ) {
          return;
        }

        const remainingTrackingTime =
          trackingDeadline - Date.now();

        if (remainingTrackingTime <= 0) {
          break;
        }

        try {
          const refreshedRouter =
            await routerService.getById(
              routerId,
              {
                timeoutMs: Math.min(
                  POLLING_STATUS_REQUEST_TIMEOUT_MS,
                  remainingTrackingTime,
                ),
              },
            );

          if (
            pollingAttemptRef.current
            !== pollingAttempt
          ) {
            return;
          }

          const refreshedFinishedAt =
            refreshedRouter.last_poll_finished_at
            ?? null;

          if (
            refreshedFinishedAt
            && refreshedFinishedAt
              !== previousFinishedAt
          ) {
            setRouterData(refreshedRouter);
            setEditForm({
              name: refreshedRouter.name ?? "",
            });
            setPollingFeedback("completed");
            onChanged?.(refreshedRouter);
            return;
          }
        } catch {
          // Keep tracking until the bounded deadline.
        }
      }

      setPollingFeedback("timeout");
    } catch (requestError) {
      setPollingFeedback(null);
      setActionError(
        requestError?.message
        ?? localize(
          language,
          "Não foi possível solicitar a coleta do roteador.",
          "Unable to request router polling.",
        ),
      );
    } finally {
      if (
        pollingAttemptRef.current
        === pollingAttempt
      ) {
        setIsPolling(false);
      }
    }
  }


  async function handleDeactivate() {
    setIsDeactivating(true);
    setActionError(null);

    try {
      await routerService.deactivate(
        routerId,
      );

      onChanged?.();
      onClose();
    } catch (requestError) {
      setActionError(
        requestError?.message
        ?? localize(
          language,
          "Não foi possível desativar o roteador.",
          "Unable to deactivate the router.",
        ),
      );

      setShowDeactivateConfirmation(false);
    } finally {
      setIsDeactivating(false);
    }
  }


  const status =
    getRouterStatus(routerData);

  const cpuUsage =
    getPercentage(
      routerData,
      "cpu_usage_percent",
      "cpu_usage",
    );

  const memoryUsage =
    getPercentage(
      routerData,
      "memory_usage_percent",
      "memory_usage",
    );

  const lastSuccessfulContact =
    routerData?.last_successful_contact_at
    ?? routerData?.last_seen_at
    ?? routerData?.last_online_at
    ?? null;

  const neverLabel = localize(
    language,
    "Nunca",
    "Never",
  );


  return (
    <div
      role="presentation"
      onMouseDown={handleBackdropClick}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="router-detail-title"
        className="flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-slate-900 shadow-2xl shadow-black/60"
      >
        <header className="flex items-start justify-between border-b border-white/[0.07] px-5 py-5 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/10">
              <Router className="size-5 text-emerald-400" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="router-detail-title"
                  className="truncate font-semibold text-white"
                >
                  {routerData?.name
                    ?? localize(
                      language,
                      "Detalhes do roteador",
                      "Router details",
                    )}
                </h2>

                {routerData && (
                  <StatusBadge status={status} />
                )}
              </div>

              <p className="mt-1 text-sm text-slate-500">
                {routerData?.management_ip
                  ?? localize(
                    language,
                    "Carregando informações do dispositivo...",
                    "Loading device information...",
                  )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {canManageRouters && routerData && !isEditing && (
              <button
                type="button"
                aria-label={localize(
                  language,
                  "Editar roteador",
                  "Edit router",
                )}
                onClick={startEditing}
                className="flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-white"
              >
                <Pencil className="size-4" />
              </button>
            )}

            <button
              type="button"
              aria-label={localize(
                language,
                "Fechar detalhes do roteador",
                "Close router details",
              )}
              onClick={onClose}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-white"
            >
              <X className="size-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          {isLoading && !routerData ? (
            <div className="grid min-h-full place-items-center p-8">
              <div className="text-center">
                <LoaderCircle className="mx-auto size-8 animate-spin text-emerald-400" />

                <p className="mt-3 text-sm text-slate-500">
                  {localize(
                    language,
                    "Carregando detalhes do roteador...",
                    "Loading router details...",
                  )}
                </p>
              </div>
            </div>
          ) : error && !routerData ? (
            <div className="grid min-h-full place-items-center p-8">
              <div className="max-w-sm text-center">
                <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-red-400/20 bg-red-400/10">
                  <AlertTriangle className="size-6 text-red-300" />
                </div>

                <h3 className="mt-5 font-semibold text-white">
                  {localize(
                    language,
                    "Não foi possível carregar o roteador",
                    "Unable to load router",
                  )}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={loadRouter}
                  className="mx-auto mt-5 flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
                >
                  <RefreshCw className="size-4" />

                  {localize(
                    language,
                    "Tentar novamente",
                    "Try again",
                  )}
                </button>
              </div>
            </div>
          ) : routerData ? (
            <div className="space-y-6 p-5 sm:p-6">
              {actionError && (
                <div className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-300" />

                    <div>
                      <p className="text-sm font-medium text-red-200">
                        {localize(
                          language,
                          "Falha na ação",
                          "Action failed",
                        )}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-red-300/80">
                        {actionError}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {pollingFeedback
                && pollingFeedback !== "requesting"
                && (
                  <div
                    aria-live="polite"
                    className={[
                      "rounded-xl border px-4 py-3",
                      pollingFeedback === "completed"
                        ? "border-emerald-400/20 bg-emerald-400/10"
                        : pollingFeedback === "timeout"
                          ? "border-amber-400/20 bg-amber-400/10"
                          : "border-sky-400/20 bg-sky-400/10",
                    ].join(" ")}
                  >
                    <div className="flex items-center gap-3">
                      {pollingFeedback === "queued" ? (
                        <LoaderCircle className="size-4 shrink-0 animate-spin text-sky-300" />
                      ) : pollingFeedback === "completed" ? (
                        <ShieldCheck className="size-4 shrink-0 text-emerald-300" />
                      ) : (
                        <AlertTriangle className="size-4 shrink-0 text-amber-300" />
                      )}

                      <p className="text-sm text-slate-200">
                        {pollingFeedback === "queued"
                          ? localize(
                            language,
                            "Coleta solicitada. Aguardando o poller...",
                            "Poll requested. Waiting for the poller...",
                          )
                          : pollingFeedback === "completed"
                            ? localize(
                              language,
                              "Coleta concluída e métricas atualizadas.",
                              "Poll completed and metrics updated.",
                            )
                            : localize(
                              language,
                              "A coleta continua agendada, mas a conclusão não foi confirmada a tempo.",
                              "The poll remains queued, but completion was not confirmed in time.",
                            )}
                      </p>
                    </div>
                  </div>
                )}

              {routerData.last_error && (
                <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />

                    <div>
                      <p className="text-sm font-medium text-amber-200">
                        {localize(
                          language,
                          "Erro atual de monitoramento",
                          "Current monitoring error",
                        )}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-amber-300/75">
                        {routerData.last_error}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {canManageRouters && isEditing && (
                <section>
                  <h3 className="mb-3 text-sm font-semibold text-white">
                    {localize(
                      language,
                      "Editar roteador",
                      "Edit router",
                    )}
                  </h3>

                  <form
                    onSubmit={handleSave}
                    className="space-y-4 rounded-xl border border-white/[0.07] bg-slate-950/35 p-4"
                  >
                    <div>
                      <label
                        htmlFor="edit-router-name"
                        className="mb-2 block text-sm font-medium text-slate-300"
                      >
                        {localize(
                          language,
                          "Nome do roteador",
                          "Router name",
                        )}
                      </label>

                      <input
                        id="edit-router-name"
                        type="text"
                        value={editForm.name}
                        onChange={(event) => {
                          setEditForm({
                            name: event.target.value,
                          });

                          setFieldError(null);
                        }}
                        className={[
                          "h-11 w-full rounded-xl border bg-slate-950/70 px-3",
                          "text-sm text-white outline-none transition",
                          fieldError
                            ? "border-red-400/40 focus:border-red-400"
                            : "border-white/10 focus:border-emerald-400/50",
                        ].join(" ")}
                      />

                      {fieldError && (
                        <p className="mt-1.5 text-xs text-red-300">
                          {fieldError}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={cancelEditing}
                        className="h-10 rounded-xl border border-white/10 px-4 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                      >
                        {localize(
                          language,
                          "Cancelar",
                          "Cancel",
                        )}
                      </button>

                      <button
                        type="submit"
                        disabled={isSaving}
                        className="flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSaving ? (
                          <>
                            <LoaderCircle className="size-4 animate-spin" />

                            {localize(
                              language,
                              "Salvando...",
                              "Saving...",
                            )}
                          </>
                        ) : (
                          <>
                            <Save className="size-4" />

                            {localize(
                              language,
                              "Salvar alterações",
                              "Save changes",
                            )}
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section>
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    {localize(
                      language,
                      "Métricas operacionais",
                      "Operational metrics",
                    )}
                  </h3>

                  <div className="flex items-center gap-2">
                    {canPoll && (
                      <button
                        type="button"
                        disabled={isPolling}
                        onClick={handlePolling}
                        className="flex items-center gap-2 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isPolling ? (
                          <LoaderCircle className="size-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="size-3.5" />
                        )}

                        {isPolling
                          ? localize(
                            language,
                            pollingFeedback === "queued"
                              ? "Aguardando coleta..."
                              : "Solicitando...",
                            pollingFeedback === "queued"
                              ? "Waiting for poll..."
                              : "Requesting...",
                          )
                          : localize(
                            language,
                            "Coletar agora",
                            "Poll now",
                          )}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={loadRouter}
                      className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <RefreshCw
                        className={[
                          "size-3.5",
                          isLoading
                            ? "animate-spin"
                            : "",
                        ].join(" ")}
                      />

                      {localize(
                        language,
                        "Atualizar",
                        "Refresh",
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <MetricCard
                    icon={Cpu}
                    label="CPU"
                    value={formatPercentage(
                      cpuUsage,
                    )}
                  />

                  <MetricCard
                    icon={HardDrive}
                    label={localize(
                      language,
                      "Memória",
                      "Memory",
                    )}
                    value={formatPercentage(
                      memoryUsage,
                    )}
                  />

                  <MetricCard
                    icon={TimerReset}
                    label={localize(
                      language,
                      "Tempo ativo",
                      "Uptime",
                    )}
                    value={formatUptime(
                      routerData.uptime_seconds,
                    )}
                  />
                </div>
              </section>

              <section>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Wifi className="size-4 text-sky-300" />
                    WireGuard
                  </h3>
                  {wireguardTelemetry?.available && (
                    <span className="text-xs font-medium text-slate-400">
                      {wireguardTelemetry.active_peer_count}/
                      {wireguardTelemetry.peer_count} {localize(
                        language,
                        "ativos",
                        "active",
                      )}
                    </span>
                  )}
                </div>

                {!wireguardTelemetry?.available ? (
                  <p className="border-y border-white/[0.06] py-4 text-xs leading-5 text-slate-500">
                    {localize(
                      language,
                      "Telemetria ainda não coletada ou indisponível para o usuário da API.",
                      "Telemetry not collected yet or unavailable to the API user.",
                    )}
                  </p>
                ) : wireguardTelemetry.peers.length === 0 ? (
                  <p className="border-y border-white/[0.06] py-4 text-xs text-slate-500">
                    {localize(
                      language,
                      "Nenhum peer configurado.",
                      "No peers configured.",
                    )}
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                    {wireguardTelemetry.peers.map((peer, index) => (
                      <div
                        key={`${peer.display_name}-${index}`}
                        className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-200">
                            {peer.display_name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {peer.interface_name ?? "-"} {" | "}
                            RX {formatBytes(peer.rx_bytes, locale)} {" | "}
                            TX {formatBytes(peer.tx_bytes, locale)}
                          </p>
                        </div>
                        <div className="sm:text-right">
                          <p className={`text-xs font-semibold ${
                            peer.disabled
                              ? "text-slate-500"
                              : peer.active
                                ? "text-emerald-300"
                                : "text-amber-300"
                          }`}>
                            {peer.disabled
                              ? localize(language, "Desativado", "Disabled")
                              : peer.active
                                ? localize(language, "Ativo", "Active")
                                : localize(language, "Inativo", "Inactive")}
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            {formatHandshake(
                              peer.last_handshake_seconds,
                              language,
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h3 className="mb-3 text-sm font-semibold text-white">
                  {localize(
                    language,
                    "Informações do dispositivo",
                    "Device information",
                  )}
                </h3>

                <div className="grid gap-3 sm:grid-cols-2">
                  <DetailField
                    icon={Box}
                    label={localize(
                      language,
                      "Modelo",
                      "Model",
                    )}
                    value={routerData.model}
                  />

                  <DetailField
                    icon={ShieldCheck}
                    label={localize(
                      language,
                      "Identidade",
                      "Identity",
                    )}
                    value={routerData.identity}
                  />

                  <DetailField
                    icon={Router}
                    label="RouterOS"
                    value={
                      routerData.routeros_version
                    }
                  />

                  <DetailField
                    icon={CalendarClock}
                    label={localize(
                      language,
                      "Validade do certificado",
                      "Certificate expiration",
                    )}
                    value={formatDateTime(
                      routerData.certificate_expires_at,
                      locale,
                      localize(language, "Aguardando coleta", "Waiting for polling"),
                    )}
                  />

                  <DetailField
                    icon={Network}
                    label={localize(
                      language,
                      "Porta da API",
                      "API port",
                    )}
                    value={routerData.api_port}
                  />
                </div>
              </section>

              <section>
                <h3 className="mb-3 text-sm font-semibold text-white">
                  {localize(
                    language,
                    "Rede de gerenciamento",
                    "Management network",
                  )}
                </h3>

                <DetailField
                  icon={Network}
                  label={localize(
                    language,
                    "IP de gerenciamento",
                    "Management IP",
                  )}
                  value={routerData.management_ip}
                />
              </section>

              <section>
                <h3 className="mb-3 text-sm font-semibold text-white">
                  {localize(
                    language,
                    "Histórico de monitoramento",
                    "Monitoring history",
                  )}
                </h3>

                <div className="space-y-3">
                  <DetailField
                    icon={CalendarClock}
                    label={localize(
                      language,
                      "Última verificação",
                      "Last checked",
                    )}
                    value={formatDateTime(
                      routerData.last_checked_at,
                      locale,
                      neverLabel,
                    )}
                  />

                  <DetailField
                    icon={ShieldCheck}
                    label={localize(
                      language,
                      "Último contato bem-sucedido",
                      "Last successful contact",
                    )}
                    value={formatDateTime(
                      lastSuccessfulContact,
                      locale,
                      neverLabel,
                    )}
                  />
                </div>
              </section>

              {canManageRouters && (
                <section className="rounded-xl border border-red-400/15 bg-red-400/[0.04] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-400/10 text-red-300">
                    <Trash2 className="size-4" />
                  </div>

                  <div className="flex-1">
                    <h3 className="text-sm font-semibold text-red-200">
                      {localize(
                        language,
                        "Desativar roteador",
                        "Deactivate router",
                      )}
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {localize(
                        language,
                        "O roteador será removido do monitoramento ativo, mas seu registro será preservado no banco de dados.",
                        "The router will be removed from active monitoring, but its database record will be preserved.",
                      )}
                    </p>

                    {showDeactivateConfirmation ? (
                      <div className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 p-3">
                        <p className="text-sm text-red-200">
                          {localize(
                            language,
                            "Confirma a desativação de",
                            "Confirm deactivation of",
                          )}{" "}

                          <strong>
                            {routerData.name}
                          </strong>
                          ?
                        </p>

                        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                          <button
                            type="button"
                            disabled={isDeactivating}
                            onClick={() => {
                              setShowDeactivateConfirmation(
                                false,
                              );
                            }}
                            className="h-9 rounded-lg border border-white/10 px-3 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                          >
                            {localize(
                              language,
                              "Cancelar",
                              "Cancel",
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isDeactivating}
                            onClick={handleDeactivate}
                            className="flex h-9 items-center justify-center gap-2 rounded-lg bg-red-400 px-3 text-xs font-semibold text-slate-950 transition hover:bg-red-300 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isDeactivating ? (
                              <>
                                <LoaderCircle className="size-3.5 animate-spin" />

                                {localize(
                                  language,
                                  "Desativando...",
                                  "Deactivating...",
                                )}
                              </>
                            ) : (
                              <>
                                <Trash2 className="size-3.5" />

                                {localize(
                                  language,
                                  "Confirmar",
                                  "Confirm",
                                )}
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);

                          setShowDeactivateConfirmation(
                            true,
                          );
                        }}
                        className="mt-4 flex h-9 items-center justify-center gap-2 rounded-lg border border-red-400/30 px-3 text-xs font-semibold text-red-300 transition hover:bg-red-400/10"
                      >
                        <Trash2 className="size-3.5" />

                        {localize(
                          language,
                          "Desativar roteador",
                          "Deactivate router",
                        )}
                      </button>
                    )}
                  </div>
                </div>
                </section>
              )}
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
