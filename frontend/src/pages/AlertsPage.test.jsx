import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/I18nProvider";
import { alertService } from "../services/alertService";
import { AlertsPage } from "./AlertsPage";


vi.mock("../services/alertService", () => ({
  alertService: {
    list: vi.fn(),
    acknowledge: vi.fn(),
  },
}));

const activeAlert = {
  id: 8,
  router_id: 3,
  router_name: "Core Router",
  alert_type: "cpu_high",
  severity: "warning",
  status: "open",
  observed_value: 94,
  threshold_value: 85,
  observed_text: null,
  threshold_text: null,
  first_triggered_at: "2026-08-09T12:00:00Z",
  last_triggered_at: "2026-08-09T12:01:00Z",
  acknowledged_at: null,
  acknowledged_by_user_id: null,
  resolved_at: null,
};


function renderPage(canAcknowledge = true) {
  return render(
    <I18nProvider>
      <AlertsPage canAcknowledge={canAcknowledge} />
    </I18nProvider>,
  );
}


describe("alerts page", () => {
  beforeEach(() => {
    alertService.list.mockReset().mockResolvedValue({
      items: [activeAlert], total: 1, offset: 0, limit: 200,
    });
    alertService.acknowledge.mockReset().mockResolvedValue({
      ...activeAlert, status: "acknowledged",
    });
  });

  it("shows active polling alerts and acknowledges one", async () => {
    renderPage();

    expect(await screen.findByText("Uso elevado de CPU"))
      .toBeInTheDocument();
    expect(screen.getByText("Core Router")).toBeInTheDocument();
    expect(screen.getByText(/Observado: 94%/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reconhecer" }));
    await waitFor(() => {
      expect(alertService.acknowledge).toHaveBeenCalledWith(8);
    });
  });

  it("keeps acknowledgement unavailable to viewers", async () => {
    renderPage(false);
    expect(await screen.findByText("Uso elevado de CPU"))
      .toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reconhecer" }))
      .not.toBeInTheDocument();
  });

  it("shows the current and minimum RouterOS versions", async () => {
    alertService.list.mockResolvedValue({
      items: [{
        ...activeAlert,
        id: 9,
        alert_type: "routeros_outdated",
        observed_value: null,
        threshold_value: null,
        observed_text: "7.19.6 (stable)",
        threshold_text: "7.20",
      }],
      total: 1,
      offset: 0,
      limit: 200,
    });
    renderPage(false);

    expect(await screen.findByText("Versão RouterOS desatualizada"))
      .toBeInTheDocument();
    expect(screen.getByText(/Observado: 7\.19\.6.*Limite: 7\.20/))
      .toBeInTheDocument();
  });
});
