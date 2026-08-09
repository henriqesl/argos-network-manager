import {
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useI18n } from "../i18n/useI18n";
import { userService } from "../services/userService";

const EMPTY_USER_FORM = {
  username: "",
  displayName: "",
  password: "",
  role: "viewer",
};


function PasswordField({ value, onChange }) {
  const { t } = useI18n();
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor="account-password"
        className="mb-2 block text-sm font-medium text-slate-300"
      >
        {t("users.password")}
      </label>
      <div className="relative">
        <input
          id="account-password"
          type={isVisible ? "text" : "password"}
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          value={value}
          onChange={onChange}
          className="h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-3 pr-11 text-sm text-white outline-none transition focus:border-emerald-400/50"
        />
        <button
          type="button"
          aria-label={
            isVisible
              ? t("auth.hidePassword")
              : t("auth.showPassword")
          }
          title={
            isVisible
              ? t("auth.hidePassword")
              : t("auth.showPassword")
          }
          onClick={() => {
            setIsVisible((current) => !current);
          }}
          className="absolute right-1 top-1 flex size-9 items-center justify-center text-slate-500 transition hover:text-white"
        >
          {isVisible
            ? <EyeOff className="size-4" />
            : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  );
}


function AccountModal({
  mode,
  onClose,
  onCreate,
  onResetPassword,
  targetUser,
}) {
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY_USER_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      if (mode === "create") {
        await onCreate({
          username: form.username.trim(),
          display_name: form.displayName.trim(),
          password: form.password,
          role: form.role,
        });
      } else {
        await onResetPassword(
          targetUser.id,
          form.password,
        );
      }
      onClose();
    } catch (requestError) {
      setError(
        requestError?.message
        ?? t("users.actionError"),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="w-full max-w-md rounded-lg border border-white/10 bg-slate-900 shadow-2xl shadow-black/60"
      >
        <header className="flex items-start justify-between border-b border-white/[0.07] px-5 py-4">
          <div>
            <h3
              id="account-modal-title"
              className="font-semibold text-white"
            >
              {mode === "create"
                ? t("users.createTitle")
                : t("users.resetTitle")}
            </h3>
            {targetUser && (
              <p className="mt-1 text-sm text-slate-500">
                {targetUser.display_name}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={t("users.close")}
            title={t("users.close")}
            onClick={onClose}
            className="flex size-9 items-center justify-center text-slate-500 transition hover:text-white"
          >
            <X className="size-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {mode === "create" && (
            <>
              <div>
                <label
                  htmlFor="account-display-name"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  {t("users.displayName")}
                </label>
                <input
                  id="account-display-name"
                  type="text"
                  minLength={2}
                  maxLength={100}
                  required
                  value={form.displayName}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      displayName: event.target.value,
                    }));
                  }}
                  className="h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-white outline-none transition focus:border-emerald-400/50"
                />
              </div>

              <div>
                <label
                  htmlFor="account-username"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  {t("users.username")}
                </label>
                <input
                  id="account-username"
                  type="text"
                  autoComplete="username"
                  minLength={3}
                  maxLength={64}
                  required
                  value={form.username}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      username: event.target.value,
                    }));
                  }}
                  className="h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-white outline-none transition focus:border-emerald-400/50"
                />
              </div>

              <div>
                <label
                  htmlFor="account-role"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  {t("users.role")}
                </label>
                <select
                  id="account-role"
                  value={form.role}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      role: event.target.value,
                    }));
                  }}
                  className="h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-sm text-white outline-none transition focus:border-emerald-400/50"
                >
                  {["viewer", "operator", "administrator"].map(
                    (role) => (
                      <option key={role} value={role}>
                        {t(`roles.${role}`)}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </>
          )}

          <PasswordField
            value={form.password}
            onChange={(event) => {
              setForm((current) => ({
                ...current,
                password: event.target.value,
              }));
            }}
          />

          {error && (
            <div role="alert" className="flex items-start gap-2 text-sm text-red-300">
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-10 rounded-lg border border-white/10 px-4 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
            >
              {t("users.cancel")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-60"
            >
              {isSubmitting && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              {mode === "create"
                ? t("users.create")
                : t("users.reset")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}


export function UserManagementPanel({ currentUser }) {
  const { t } = useI18n();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeActionId, setActiveActionId] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      setUsers(await userService.list());
    } catch (requestError) {
      setError(requestError?.message ?? t("users.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function updateUser(userId, updates) {
    setActiveActionId(userId);
    setError(null);

    try {
      const updated = await userService.update(userId, updates);
      setUsers((current) => current.map((user) => (
        user.id === userId ? updated : user
      )));
      return updated;
    } catch (requestError) {
      setError(requestError?.message ?? t("users.actionError"));
      throw requestError;
    } finally {
      setActiveActionId(null);
    }
  }

  return (
    <section className="border-t border-white/[0.08] pt-5 xl:col-span-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Users className="mt-0.5 size-5 text-emerald-400" />
          <div>
            <h2 className="font-semibold text-white">
              {t("users.title")}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {t("users.description")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setModal({ mode: "create" });
          }}
          className="flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
        >
          <UserPlus className="size-4" />
          {t("users.add")}
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="grid min-h-32 place-items-center">
          <LoaderCircle className="size-5 animate-spin text-emerald-400" />
        </div>
      ) : (
        <div className="mt-5 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {users.map((user) => {
            const isCurrentUser = user.id === currentUser.id;
            const isBusy = activeActionId === user.id;

            return (
              <div
                key={user.id}
                className="grid gap-4 py-4 lg:grid-cols-[minmax(12rem,1fr)_12rem_8rem_2.5rem] lg:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-200">
                    {user.display_name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    @{user.username}
                    {isCurrentUser ? ` · ${t("users.current")}` : ""}
                  </p>
                </div>

                <label>
                  <span className="sr-only">{t("users.role")}</span>
                  <select
                    value={user.role}
                    disabled={isCurrentUser || isBusy}
                    onChange={(event) => {
                      updateUser(user.id, {
                        role: event.target.value,
                      }).catch(() => {});
                    }}
                    className="h-9 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-xs text-slate-300 outline-none disabled:opacity-50"
                  >
                    {["viewer", "operator", "administrator"].map(
                      (role) => (
                        <option key={role} value={role}>
                          {t(`roles.${role}`)}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-sm text-slate-400">
                  <input
                    type="checkbox"
                    checked={user.is_active}
                    disabled={isCurrentUser || isBusy}
                    onChange={(event) => {
                      updateUser(user.id, {
                        is_active: event.target.checked,
                      }).catch(() => {});
                    }}
                    className="size-4 accent-emerald-400"
                  />
                  {t("users.active")}
                </label>

                <button
                  type="button"
                  disabled={isCurrentUser || isBusy}
                  aria-label={t("users.resetPassword")}
                  title={t("users.resetPassword")}
                  onClick={() => {
                    setModal({
                      mode: "reset",
                      user,
                    });
                  }}
                  className="flex size-9 items-center justify-center rounded-lg border border-white/10 text-slate-500 transition hover:border-white/20 hover:text-white disabled:opacity-40"
                >
                  {isBusy
                    ? <LoaderCircle className="size-4 animate-spin" />
                    : <KeyRound className="size-4" />}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <AccountModal
          mode={modal.mode}
          targetUser={modal.user}
          onClose={() => {
            setModal(null);
          }}
          onCreate={async (userData) => {
            const created = await userService.create(userData);
            setUsers((current) => [...current, created].sort(
              (left, right) => left.username.localeCompare(right.username),
            ));
          }}
          onResetPassword={(userId, password) => {
            return updateUser(userId, { password });
          }}
        />
      )}
    </section>
  );
}
