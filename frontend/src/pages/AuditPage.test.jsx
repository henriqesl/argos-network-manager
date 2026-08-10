import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { I18nProvider } from "../i18n/I18nProvider";

const auditMocks = vi.hoisted(() => ({
  list: vi.fn(),
}));

vi.mock("../services/auditService", () => ({
  auditService: auditMocks,
}));

import { AuditPage } from "./AuditPage";


function renderPage() {
  return render(
    <I18nProvider>
      <AuditPage />
    </I18nProvider>,
  );
}


describe("AuditPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auditMocks.list.mockResolvedValue({
      items: [
        {
          id: 12,
          event_type: "login_failed",
          outcome: "failure",
          actor_user_id: null,
          actor_username: "unknown",
          actor_role: null,
          source_ip: "127.0.0.1",
          target_type: "user",
          target_id: null,
          target_label: "unknown",
          details: { reason: "unknown_username" },
          created_at: "2026-08-09T00:00:00Z",
        },
      ],
      total: 1,
      offset: 0,
      limit: 25,
    });
  });

  it("renders localized immutable event details", async () => {
    renderPage();

    expect(await screen.findByText("Falha de login"))
      .toBeInTheDocument();
    expect(screen.getByText("@unknown")).toBeInTheDocument();
    expect(screen.getByText("Motivo: Usuário desconhecido"))
      .toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /excluir/i }))
      .not.toBeInTheDocument();
  });

  it("resets pagination and sends selected filters", async () => {
    renderPage();
    await screen.findByText("Falha de login");

    fireEvent.change(screen.getByLabelText("Evento"), {
      target: { value: "router_updated" },
    });

    await waitFor(() => {
      expect(auditMocks.list).toHaveBeenLastCalledWith({
        offset: 0,
        limit: 25,
        event_type: "router_updated",
        outcome: "",
        target_type: "",
      });
    });
  });
});
