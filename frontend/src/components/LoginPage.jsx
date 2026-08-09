import {
  CircleAlert,
  Eye,
  EyeOff,
  Languages,
  LoaderCircle,
  LogIn,
  RotateCcw,
} from "lucide-react";
import { useState } from "react";

import { useI18n } from "../i18n/useI18n";


export function LoginPage({
  initializationError,
  onLogin,
  onRetry,
}) {
  const {
    language,
    setLanguage,
    t,
  } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      await onLogin({
        username: username.trim(),
        password,
      });
      setPassword("");
    } catch (requestError) {
      if (requestError?.status === 401) {
        setError(t("auth.invalidCredentials"));
      } else if (requestError?.status === 429) {
        setError(t("auth.locked"));
      } else {
        setError(
          requestError?.message
          ?? t("auth.unavailable"),
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080c14] px-5 py-6 sm:px-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/argos-mark.svg"
            alt=""
            className="size-11"
          />
          <div>
            <p className="text-base font-semibold text-white">
              ARGOS
            </p>
            <p className="text-xs text-slate-500">
              MikroTik Fleet Manager
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-slate-950 p-1">
          <Languages className="ml-1 size-4 text-slate-500" />
          {["pt-BR", "en"].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={language === value}
              onClick={() => {
                setLanguage(value);
              }}
              className={[
                "rounded-md px-2 py-1 text-xs font-semibold transition",
                language === value
                  ? "bg-emerald-400/10 text-emerald-300"
                  : "text-slate-500 hover:text-slate-300",
              ].join(" ")}
            >
              {value === "en" ? "ENG" : "PT-BR"}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-7rem)] max-w-6xl place-items-center py-10">
        <section className="w-full max-w-md rounded-lg border border-white/[0.08] bg-slate-900/50 p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="border-b border-white/[0.07] pb-5">
            <p className="text-xs font-medium uppercase text-emerald-400">
              {t("auth.eyebrow")}
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-white">
              {t("auth.title")}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {t("auth.subtitle")}
            </p>
          </div>

          {(error || initializationError) && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-3 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-300" />
              <p className="text-sm leading-5 text-red-200">
                {error || initializationError}
              </p>
            </div>
          )}

          {initializationError && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/10 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
            >
              <RotateCcw className="size-4" />
              {t("auth.retry")}
            </button>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="login-username"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                {t("auth.username")}
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                minLength={3}
                maxLength={64}
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setError(null);
                }}
                className="h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 text-sm text-white outline-none transition focus:border-emerald-400/50"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                {t("auth.password")}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  minLength={12}
                  maxLength={128}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError(null);
                  }}
                  className="h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 pr-11 text-sm text-white outline-none transition focus:border-emerald-400/50"
                />
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? t("auth.hidePassword")
                      : t("auth.showPassword")
                  }
                  title={
                    showPassword
                      ? t("auth.hidePassword")
                      : t("auth.showPassword")
                  }
                  onClick={() => {
                    setShowPassword((current) => !current);
                  }}
                  className="absolute right-1 top-1 flex size-9 items-center justify-center text-slate-500 transition hover:text-white"
                >
                  {showPassword
                    ? <EyeOff className="size-4" />
                    : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-60"
            >
              {isSubmitting
                ? <LoaderCircle className="size-4 animate-spin" />
                : <LogIn className="size-4" />}
              {isSubmitting
                ? t("auth.signingIn")
                : t("auth.signIn")}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
