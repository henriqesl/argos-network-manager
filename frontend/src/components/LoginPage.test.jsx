import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { I18nProvider } from "../i18n/I18nProvider";
import { LoginPage } from "./LoginPage";


function renderLogin(onLogin) {
  return render(
    <I18nProvider>
      <LoginPage
        initializationError={null}
        onLogin={onLogin}
        onRetry={vi.fn()}
      />
    </I18nProvider>,
  );
}


describe("LoginPage", () => {
  it("submits normalized credentials without storing them locally", async () => {
    const onLogin = vi.fn().mockResolvedValue(undefined);
    renderLogin(onLogin);

    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "  admin  " },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "correct horse battery staple" },
    });
    fireEvent.click(screen.getByRole("button", {
      name: "Entrar",
    }));

    await waitFor(() => {
      expect(onLogin).toHaveBeenCalledWith({
        username: "admin",
        password: "correct horse battery staple",
      });
    });
    expect(localStorage.getItem("argos-token")).toBeNull();
  });

  it("shows a generic message for rejected credentials", async () => {
    const onLogin = vi.fn().mockRejectedValue({ status: 401 });
    renderLogin(onLogin);

    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "incorrect-password" },
    });
    fireEvent.click(screen.getByRole("button", {
      name: "Entrar",
    }));

    expect(await screen.findByRole("alert"))
      .toHaveTextContent("Usuário ou senha inválidos.");
  });
});
