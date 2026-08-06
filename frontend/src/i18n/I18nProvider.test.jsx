import {
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { I18nProvider } from "./I18nProvider";
import { useI18n } from "./useI18n";


function LanguageProbe() {
  const {
    language,
    locale,
    setLanguage,
    t,
  } = useI18n();

  return (
    <div>
      <span data-testid="language">{language}</span>
      <span data-testid="locale">{locale}</span>
      <span data-testid="navigation-label">
        {t("navigation.routers")}
      </span>
      <span data-testid="poller-status">
        {t("poller.running")}
      </span>

      <button
        type="button"
        onClick={() => {
          setLanguage("en");
        }}
      >
        Use English
      </button>
    </div>
  );
}


describe("I18nProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to PT-BR and persists an English selection", () => {
    const view = render(
      <I18nProvider>
        <LanguageProbe />
      </I18nProvider>,
    );

    expect(screen.getByTestId("language"))
      .toHaveTextContent("pt-BR");
    expect(screen.getByTestId("locale"))
      .toHaveTextContent("pt-BR");
    expect(screen.getByTestId("navigation-label"))
      .toHaveTextContent("Roteadores");
    expect(screen.getByTestId("poller-status"))
      .toHaveTextContent("em execução");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Use English",
      }),
    );

    expect(screen.getByTestId("language"))
      .toHaveTextContent("en");
    expect(screen.getByTestId("locale"))
      .toHaveTextContent("en-US");
    expect(screen.getByTestId("navigation-label"))
      .toHaveTextContent("Routers");
    expect(screen.getByTestId("poller-status"))
      .toHaveTextContent("running");
    expect(localStorage.getItem("argos-language"))
      .toBe("en");

    view.unmount();

    render(
      <I18nProvider>
        <LanguageProbe />
      </I18nProvider>,
    );

    expect(screen.getByTestId("language"))
      .toHaveTextContent("en");
  });

  it("falls back to PT-BR for an unsupported stored language", () => {
    localStorage.setItem("argos-language", "unsupported");

    render(
      <I18nProvider>
        <LanguageProbe />
      </I18nProvider>,
    );

    expect(screen.getByTestId("language"))
      .toHaveTextContent("pt-BR");
  });
});
